/* ============================================================
   FIREBASE — init, rooms, presence, transitions, vote timer
   ============================================================ */

try {
  if (!firebaseConfig.apiKey || firebaseConfig.apiKey === 'YOUR_API_KEY') {
    fbError = 'Firebase config not filled in. Open index.html and replace the firebaseConfig values.';
  } else {
    firebase.initializeApp(firebaseConfig);
    db = firebase.database();
  }
} catch (e) {
  fbError = 'Firebase init error: ' + e.message;
  console.error(e);
}

/* ============================================================
   PRESENCE / RECONNECTION
   Each human player has { disconnected: bool, lastSeen: number }
   on their players/{id} node. Firebase's onDisconnect() arms a
   server-side write that flips `disconnected: true` the moment
   the socket dies — even if the browser crashed. Clients sweep
   stale players after the grace period.
   ============================================================ */

let _presenceRef     = null;
let _onDisconnectRef = null;
let _cleanupTimer    = null;
let _connListener    = null;

function generateRoomCode(){
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c = '';
  for (let i = 0; i < 4; i++) c += chars[Math.floor(Math.random() * chars.length)];
  return c;
}

function startPresenceTracking(roomId, playerId){
  if (!db) return;
  stopPresenceTracking();
  _presenceRef = db.ref('games/' + roomId + '/players/' + playerId);

  /* arm the disconnect handler — fires the moment the socket dies */
  _onDisconnectRef = _presenceRef.onDisconnect();
  _onDisconnectRef.update({
    disconnected: true,
    lastSeen: firebase.database.ServerValue.TIMESTAMP
  });

  /* mark ourselves as present right now */
  _presenceRef.update({
    disconnected: false,
    lastSeen: firebase.database.ServerValue.TIMESTAMP
  }).catch(()=>{});
}

function stopPresenceTracking(){
  if (_onDisconnectRef){
    try { _onDisconnectRef.cancel(); } catch(e){}
    _onDisconnectRef = null;
  }
  _presenceRef = null;
}

/* Re-arm presence whenever the socket comes back online.
   This covers mobile waking from background, wifi flapping, etc. */
function watchConnectionState(){
  if (!db || _connListener) return;
  _connListener = db.ref('.info/connected').on('value', snap => {
    const connected = snap.val();
    if (connected && me.roomId){
      startPresenceTracking(me.roomId, me.id);
    }
  });
}

function startCleanupLoop(){
  if (_cleanupTimer) return;
  _cleanupTimer = setInterval(() => {
    cleanupDisconnectedPlayers().catch(()=>{});
  }, CLEANUP_INTERVAL_MS);
}

function stopCleanupLoop(){
  if (_cleanupTimer){
    clearInterval(_cleanupTimer);
    _cleanupTimer = null;
  }
}

/* Sweep players whose grace period has expired. Runs on every
   connected client, but is a no-op unless someone is actually
   over the grace window. */
async function cleanupDisconnectedPlayers(){
  if (!db || !me.roomId || !room) return;

  const players = toArr(room.players);
  const now     = Date.now();
  const graceMs = DISCONNECT_GRACE_SECONDS * 1000;

  const stale = players.filter(p =>
    !p.isBot &&
    p.disconnected === true &&
    typeof p.lastSeen === 'number' &&
    (now - p.lastSeen) > graceMs &&
    String(p.id) !== String(me.id)
  );
  if (stale.length === 0) return;

  const staleIds   = stale.map(p => String(p.id));
  const remaining  = players.filter(p => !staleIds.includes(String(p.id)));

  const updates = {};
  staleIds.forEach(id => { updates['players/' + id] = null; });

  /* ---- host migration if the host was swept ---- */
  if (staleIds.includes(String(room.hostId))){
    const humanRemaining = remaining.filter(p => !p.isBot);
    const newHost = humanRemaining[0] || remaining[0];
    if (newHost) updates.hostId = newHost.id;
  }

  /* ---- role transfer if a role-holder was swept ---- */
  if (S){
    const roleUpdates = {};

    if (staleIds.includes(String(S.murdererId))){
      const repl = remaining.find(p => !p.isBot && String(p.id) !== String(S.fsId));
      if (repl){
        roleUpdates.murdererId = repl.id;
        roleUpdates.solution   = null;
        roleUpdates.phase      = 'setup';
        roleUpdates.tiles      = toArr(S.tiles).map(t => ({ ...t, bullet: null }));
        roleUpdates.pendingChoices = null;
        roleUpdates.pendingTile    = null;
        roleUpdates.vote           = null;
        roleUpdates.voteAttempts   = 0;
        roleUpdates.voteHistory    = [];
        updates.players = remaining.map(p =>
          String(p.id) === String(repl.id) ? { ...p, role: 'murderer' } : p
        );
      }
    }
    if (staleIds.includes(String(S.fsId))){
      const excludeId = roleUpdates.murdererId || S.murdererId;
      const repl = remaining.find(p =>
        !p.isBot &&
        String(p.id) !== String(excludeId)
      );
      if (repl){
        roleUpdates.fsId = repl.id;
        const base = updates.players || remaining;
        updates.players = base.map(p =>
          String(p.id) === String(repl.id) ? { ...p, role: 'fs', hand: { clue: [], means: [] } } : p
        );
      }
    }
    if (S.accompliceId && staleIds.includes(String(S.accompliceId))){
      roleUpdates.accompliceId = null;
      roleUpdates.witnessPair  = null;
    }
    if (S.witnessId && staleIds.includes(String(S.witnessId))){
      roleUpdates.witnessId = null;
    }

    Object.entries(roleUpdates).forEach(([k, v]) => {
      updates['game/' + k] = v;
    });
  }

  try {
    await db.ref('games/' + me.roomId).update(updates);
  } catch (e){
    console.error('cleanup write failed', e);
  }
}

/* ============================================================
   ROOM MANAGEMENT
   ============================================================ */

async function createRoom(){
  if (!db) { alert(fbError || 'Firebase not ready'); return; }
  if (!me.name.trim()) { alert('Enter your name first'); return; }
  let code;
  for (let i = 0; i < 8; i++) {
    code = generateRoomCode();
    const snap = await db.ref('games/' + code).once('value');
    if (!snap.exists()) break;
    code = null;
  }
  if (!code) { alert('Could not generate a room code. Try again.'); return; }
  me.roomId = code; saveIdentity();
  try {
    await db.ref('games/' + code).set({
      hostId: me.id,
      createdAt: firebase.database.ServerValue.TIMESTAMP,
      players: {
        [me.id]: {
          id: me.id,
          name: me.name,
          joinedAt: firebase.database.ServerValue.TIMESTAMP,
          disconnected: false,
          lastSeen: firebase.database.ServerValue.TIMESTAMP
        }
      }
    });
  } catch (e) { alert('Failed to create room: ' + e.message); me.roomId = null; return; }
  watchConnectionState();
  startPresenceTracking(code, me.id);
  attachRoomListener(code);
}

async function joinRoom(code){
  if (!db) { alert(fbError || 'Firebase not ready'); return; }
  if (!me.name.trim()) { alert('Enter your name first'); return; }
  if (!code || code.length !== 4) { alert('Enter a 4-character room code'); return; }
  code = code.toUpperCase();
  const snap = await db.ref('games/' + code).once('value');
  if (!snap.exists()) { alert('Room not found'); return; }
  const data = snap.val();
  if (data.game) { alert('That game has already started.'); return; }
  me.roomId = code; saveIdentity();
  try {
    await db.ref('games/' + code + '/players/' + me.id).set({
      id: me.id,
      name: me.name,
      joinedAt: firebase.database.ServerValue.TIMESTAMP,
      disconnected: false,
      lastSeen: firebase.database.ServerValue.TIMESTAMP
    });
  } catch (e) { alert('Failed to join: ' + e.message); me.roomId = null; return; }
  watchConnectionState();
  startPresenceTracking(code, me.id);
  attachRoomListener(code);
}

async function leaveRoom(){
  stopBotLoop();
  stopVoteAutoAccept();
  stopCleanupLoop();
  stopPresenceTracking();
  clearStartTransition();
  resetBlackTransition();
  gamePaused = false;
  homeIntroPlayed   = false;
  lobbyIntroPlayed  = false;
  setupIntroPlayed  = false;
  gameIntroPlayed   = false;
  menuPanel = null;

  if (roomRef && roomListener) { try { roomRef.off('value', roomListener); } catch(e){} }
  if (db && me.roomId && room) {
    try {
      if (room.hostId === me.id) { await db.ref('games/' + me.roomId).remove(); }
      else { await db.ref('games/' + me.roomId + '/players/' + me.id).remove(); }
    } catch(e){}
  }

  roomRef = null; roomListener = null; room = null; S = null; me.roomId = null;
  showRoleModal = false; accuseDraft = null;
  solutionDraft = { clue: null, means: null };
  lastGameKey = null; chatDraft = ''; murdererChatDraft = '';
  voteModalDismissed = false; lastVoteKey = null; voteAnimPlayed = false;
  currentSwipePage = 0;
  currentSetupSwipePage = 0;
  previousPhase = null;
  saveIdentity(); render();
}

function attachRoomListener(roomId){
  if (roomRef && roomListener) { try { roomRef.off('value', roomListener); } catch(e){} }
  roomRef = db.ref('games/' + roomId);
  roomListener = roomRef.on('value', snap => {
    /* guard against late snapshots from a room we've already left */
    if (me.roomId !== roomId) return;

    const data = snap.val();

    /* Room was deleted (host left or everyone else is gone) */
    if (!data) {
      stopPresenceTracking();
      stopCleanupLoop();
      roomRef = null; roomListener = null; room = null; S = null; me.roomId = null;
      saveIdentity();
      render();
      return;
    }

    /* Were we removed by another client's cleanup sweep? */
    const stillInRoom = data.players && data.players[me.id];
    if (!stillInRoom) {
      stopPresenceTracking();
      stopCleanupLoop();
      roomRef = null; roomListener = null; room = null; S = null; me.roomId = null;
      saveIdentity();
      alert('You were removed from the game (connection lost too long).');
      render();
      return;
    }

    room = data;
    S = data.game || null;

    const gk = S ? (S.phase + ':' + (S.solution ? 'S' : '-') + ':' + S.round
                   + ':' + (S.pendingTile ? 'P' : '-')
                   + ':' + (S.pendingChoices ? 'C' + toArr(S.pendingChoices).length : '-')
                  ) : 'no-game';
    if (gk !== lastGameKey) {
      if (S && S.phase === 'setup') solutionDraft = { clue: null, means: null };
      if (S && S.phase === 'result') { accuseDraft = null; showRoleModal = false; }
      lastGameKey = gk;
    }

    const voteKey = S && S.vote ? ('v' + (S.vote.attempt || 1)) : null;
    if (voteKey && voteKey !== lastVoteKey) {
      lastVoteKey = voteKey; voteModalDismissed = false; voteAnimPlayed = false;
      startVoteAutoAccept(S.vote);
    }
    if (!voteKey) {
      lastVoteKey = null; voteModalDismissed = false; voteAnimPlayed = false;
      stopVoteAutoAccept();
    }

    const currentPhase = S ? S.phase : null;
    if (previousPhase === 'setup' && currentPhase === 'investigate') {
      gamePaused = true;
      beginStartTransition();
    }
    previousPhase = currentPhase;

    if (room && room.hostId === me.id && S) {
      const hasBots = toArr(room.players).some(p => p.isBot);
      if (hasBots && ['setup','investigate','witnessGuess'].includes(S.phase)
          && !gamePaused) {
        startBotLoop();
      } else { stopBotLoop(); }
      if (S.vote) { maybeResolveVote(); }
    } else { stopBotLoop(); }

    /* Every client runs the presence sweep so the game survives
       even if the host is the one who vanished. */
    startCleanupLoop();

    render();
  }, err => {
    console.error('DB listener error:', err);
    alert('Connection error: ' + err.message);
  });
}

function resetBlackTransition(){
  blackTransitionLocked = false;
  if (blackTransition) blackTransition.classList.remove('visible');
}
async function fadeToBlack(){
  if (!blackTransition) return;
  blackTransition.classList.add('visible');
  blackTransitionLocked = true;
  await sleep(BLACK_FADE_MS + 30);
}
async function fadeFromBlack(){
  if (!blackTransition) return;
  blackTransition.classList.remove('visible');
  blackTransitionLocked = false;
  setTimeout(() => {
    if (blackTransition) blackTransition.classList.remove('visible');
    blackTransitionLocked = false;
  }, 900);
}

function clearStartTransition(){
  if (startTransition.timer) {
    clearInterval(startTransition.timer);
    startTransition.timer = null;
  }
  startTransition.active = false;
  startTransition.countdown = START_TRANSITION_SECONDS;
  startTransitionRendered = false;
}

function beginStartTransition(){
  if (startTransition.timer) clearInterval(startTransition.timer);
  resetBlackTransition();
  startTransition = { active: true, countdown: START_TRANSITION_SECONDS, timer: null };
  startTransitionRendered = false;
  gamePaused = true;
  if (modalRoot) modalRoot.innerHTML = '';
  render();

  startTransition.timer = setInterval(() => {
    startTransition.countdown--;
    const el = document.getElementById('start-countdown');
    if (el) el.textContent = startTransition.countdown > 0 ? startTransition.countdown : '🎬';
    const el2 = document.getElementById('start-countdown-inline');
    if (el2) el2.textContent = Math.max(0, startTransition.countdown);

    if (startTransition.countdown <= 0) {
      clearInterval(startTransition.timer);
      startTransition.timer = null;
      finalizeStartTransition();
    }
  }, 1000);
}

async function finalizeStartTransition(){
  await fadeToBlack();
  startTransition.active = false;
  gamePaused = false;
  render();
  await fadeFromBlack();

  if (room && room.hostId === me.id && S) {
    const hasBots = toArr(room.players).some(p => p.isBot);
    if (hasBots && ['setup','investigate','witnessGuess'].includes(S.phase)) {
      startBotLoop();
    }
  }
}

/* ============================================================
   VOTE AUTO-ACCEPT (20-second timeout)
   ============================================================ */

function startVoteAutoAccept(vote){
  stopVoteAutoAccept();
  const startedAt = (vote && vote.startedAt) || Date.now();
  const elapsed = Math.floor((Date.now() - startedAt) / 1000);
  voteAutoAcceptSecondsLeft = Math.max(0, VOTE_AUTO_ACCEPT_SECONDS - elapsed);
  updateVoteCountdownDisplays();

  voteAutoAcceptTimer = setInterval(() => {
    voteAutoAcceptSecondsLeft--;
    updateVoteCountdownDisplays();
    if (voteAutoAcceptSecondsLeft <= 0) {
      stopVoteAutoAccept();
      if (room && room.hostId === me.id) autoAcceptRemainingVotes();
    }
  }, 1000);
}

function stopVoteAutoAccept(){
  if (voteAutoAcceptTimer) {
    clearInterval(voteAutoAcceptTimer);
    voteAutoAcceptTimer = null;
  }
}

function updateVoteCountdownDisplays(){
  const s = Math.max(0, voteAutoAcceptSecondsLeft);
  document.querySelectorAll('.vote-countdown-num').forEach(el => {
    el.textContent = s;
  });
}

async function autoAcceptRemainingVotes(){
  if (!S || !S.vote) return;
  if (!room || room.hostId !== me.id) return;

  const requiredIds = toArr(S.players)
    .map(p => String(p.id))
    .filter(id => id !== String(S.fsId));
  const yesIds = new Set(voteKeys(S.vote.yes).map(String));
  const noIds  = new Set(voteKeys(S.vote.no).map(String));
  const missing = requiredIds.filter(id => !yesIds.has(id) && !noIds.has(id));
  if (!missing.length) return;

  const updates = {};
  missing.forEach(id => { updates[`vote/yes/${id}`] = true; });
  await db.ref('games/' + me.roomId + '/game').update(updates);
  await pushChatter(`⏱️ Time expired — auto-accepted for ${missing.length} player${missing.length > 1 ? 's' : ''}.`);
}