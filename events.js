/* ============================================================
   EVENTS — global input listeners + action dispatch
   ============================================================ */

async function addBot(){
  if (!room || room.hostId !== me.id) return;
  if (!db) return;
  const players = toArr(room.players);
  if (players.length >= 12) return;
  const used = new Set(players.map(p => p.name));
  let name = null;
  for (const n of shuffle(BOT_NAMES)) { if (!used.has(n)) { name = n; break; } }
  if (!name) name = 'Bot ' + (players.filter(p => p.isBot).length + 1);
  const botId = 'bot_' + Math.random().toString(36).slice(2, 10);
  await db.ref('games/' + me.roomId + '/players/' + botId).set({
    id: botId, name: name.slice(0, 14), isBot: true,
    joinedAt: firebase.database.ServerValue.TIMESTAMP
  });
}

async function removeBot(botId){
  if (!room || room.hostId !== me.id) return;
  await db.ref('games/' + me.roomId + '/players/' + botId).remove();
}

document.addEventListener('input', e => {
  if (e.target.id === 'my-name') { me.name = e.target.value; saveIdentity(); }
  if (e.target.id === 'room-code') { e.target.value = e.target.value.toUpperCase(); }
  if (e.target.id === 'chat-input') { chatDraft = e.target.value; }
  if (e.target.id === 'murderer-chat-input') { murdererChatDraft = e.target.value; }
  if (e.target.id === 'accuse-chat-input') { chatDraft = e.target.value; }
});

document.addEventListener('keydown', e => {
  if (e.target.id === 'room-code' && e.key === 'Enter') {
    e.preventDefault();
    const code = (e.target.value || '').trim().toUpperCase();
    if (code.length === 4) joinRoom(code);
  }
  if (e.target.id === 'accuse-chat-input' && e.key === 'Enter') {
    e.preventDefault();
    sendAccuseChatFromInput();
  }
});

document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;

  const pauseBlockedActions = new Set([
    'send-chat', 'send-murderer-chat', 'send-accuse-chat',
    'place', 'pick-candidate', 'replace-with-pending', 'discard-pending',
    'start-vote', 'vote-yes', 'vote-no',
    'end-unsolved', 'open-accuse',
    'close-accuse', 'close-accuse-backdrop',
    'acc-target', 'acc-clue', 'acc-means',
    'confirm-accuse', 'back-to-accuse', 'finalize-accuse',
    'accuse-review-backdrop'
  ]);
  if (gamePaused && pauseBlockedActions.has(act)) return;

  /* ---------- floating window minimize ---------- */
  if (act === 'chat-minimize') {
    chatWindow.minimized = !chatWindow.minimized;
    saveChatWindow();
    const win = document.getElementById('chat-window');
    if (win) win.classList.toggle('minimized', chatWindow.minimized);
    const btn = win && win.querySelector('.chat-window-btn');
    if (btn) {
      btn.textContent = chatWindow.minimized ? '□' : '−';
      btn.title = chatWindow.minimized ? 'Expand' : 'Minimize';
    }
    requestAnimationFrame(applyChatWindowPosition);
    return;
  }
  if (act === 'sol-minimize') {
    solWindow.minimized = !solWindow.minimized;
    saveSolWindow();
    const win = document.getElementById('sol-window');
    if (win) win.classList.toggle('minimized', solWindow.minimized);
    const btn = win && win.querySelector('.sol-window-btn');
    if (btn) {
      btn.textContent = solWindow.minimized ? '□' : '−';
      btn.title = solWindow.minimized ? 'Expand' : 'Minimize';
    }
    requestAnimationFrame(applySolWindowPosition);
    return;
  }
  /* ---------- debug panel toggle ---------- */
  if (act === 'debug-panel-toggle') {
    debugPanelExpanded = !debugPanelExpanded;
    if (typeof syncDebugPanel === 'function') syncDebugPanel();
    return;
  }
  /* ---------- main-menu panel open / close ---------- */
  if (act === 'menu-panel') {
    menuPanel = el.dataset.panel || null;
    return render();
  }
  if (act === 'menu-panel-close') {
    menuPanel = null;
    return render();
  }
  if (act === 'menu-panel-backdrop') {
    if (e.target === el) { menuPanel = null; render(); }
    return;
  }

  /* ---------- room entry / exit ---------- */
  if (act === 'create-room') return createRoom();
  if (act === 'join-room') {
    const code = (document.getElementById('room-code')?.value || '').trim().toUpperCase();
    return joinRoom(code);
  }
  if (act === 'leave-room-confirm') {
    if (confirm('Leave this room? You will lose your seat.')) {
      return leaveRoom();
    }
    return;
  }
  if (act === 'leave-room') return leaveRoom();
  if (act === 'copy-code') {
    try {
      await navigator.clipboard.writeText(me.roomId);
      el.textContent = '✓ Copied!';
      setTimeout(() => { el.textContent = '📋 Copy Code'; }, 1500);
    } catch (err) { prompt('Copy the code:', me.roomId); }
    return;
  }

  /* ---------- lobby ---------- */
  if (act === 'add-bot') return addBot();
  if (act === 'remove-bot') return removeBot(el.dataset.id);
  if (act === 'start-game') return startGame();

  /* ---------- chat ---------- */
  if (act === 'send-chat') return sendChatFromInput();
  if (act === 'send-murderer-chat') return sendMurdererChatFromInput();
  if (act === 'send-accuse-chat') return sendAccuseChatFromInput();

  /* ---------- swipes ---------- */
  if (act === 'swipe-to')       { const i = parseInt(el.dataset.i, 10) || 0; return swipeTo(i); }
  if (act === 'setup-swipe-to') { const i = parseInt(el.dataset.i, 10) || 0; return setupSwipeTo(i); }

  /* ---------- murderer solution pick ---------- */
  if (act === 'sol-clue')  { solutionDraft.clue  = el.dataset.v; return render(); }
  if (act === 'sol-means') { solutionDraft.means = el.dataset.v; return render(); }
  if (act === 'sol-confirm') {
    if (solutionDraft.clue && solutionDraft.means) {
      await submitSolution(solutionDraft.clue, solutionDraft.means);
    }
    return;
  }

  /* ---------- forensic scientist bullet placement ---------- */
  if (act === 'place') {
    const ti = +el.dataset.t, oi = +el.dataset.o;
    if (me.id !== S.fsId) return;
    if (S.vote) return;
    if (S.pendingTile || S.pendingChoices) return;
    if (startTransition.active) return;
    if (blackTransitionLocked) return;
    return placeBullet(ti, oi);
  }
  if (act === 'pick-candidate') {
    if (me.id !== S.fsId) return;
    if (S.vote) return;
    if (!S.pendingChoices) return;
    if (startTransition.active) return;
    if (blackTransitionLocked) return;
    return chooseCandidate(el.dataset.id);
  }
  if (act === 'replace-with-pending') {
    if (me.id !== S.fsId) return;
    if (S.vote) return;
    if (!S.pendingTile) return;
    if (startTransition.active) return;
    if (blackTransitionLocked) return;
    return replaceWithPending(+el.dataset.i);
  }
  if (act === 'discard-pending') {
    if (me.id !== S.fsId) return;
    if (S.vote) return;
    if (!S.pendingTile) return;
    if (startTransition.active) return;
    if (blackTransitionLocked) return;
    return discardPending();
  }

  /* ---------- voting ---------- */
  if (act === 'start-vote') {
    if (startTransition.active) return;
    if (blackTransitionLocked) return;
    return startVote();
  }
  if (act === 'vote-yes' || act === 'vote-no') {
    if (!S || !S.vote) return;
    if (String(me.id) === String(S.fsId)) return;
    if (startTransition.active) return;
    if (blackTransitionLocked) return;
    const v = act === 'vote-yes' ? 'yes' : 'no';
    const myId = String(me.id);
    const yesIds = voteKeys(S.vote.yes).map(String);
    const noIds  = voteKeys(S.vote.no).map(String);
    if (yesIds.includes(myId) || noIds.includes(myId)) return;
    await db.ref(`games/${me.roomId}/game/vote/${v}/${myId}`).set(true);
    return;
  }
  if (act === 'show-vote-modal')  { voteModalDismissed = false; return updateModals(); }
  if (act === 'close-vote-modal') { voteModalDismissed = true;  return updateModals(); }
  if (act === 'vote-backdrop') {
    if (e.target === el) { voteModalDismissed = true; updateModals(); }
    return;
  }

  /* ---------- end game ---------- */
  if (act === 'end-unsolved') {
    if (room.hostId !== me.id) return;
    if (S.vote) return;
    if (S.accuseSession) return;
    if (startTransition.active) return;
    if (blackTransitionLocked) return;
    return endUnsolved();
  }

  /* ---------- accusation ---------- */
  if (act === 'open-accuse') {
    const meP = byId(me.id);
    if (!S || !meP) return;
    if (S.accuseSession) return;
    if (S.vote) return;
    if (S.pendingTile || S.pendingChoices) return;
    if (meP.id === S.fsId) return;
    if (!meP.badge) return;
    if (startTransition.active) return;
    if (blackTransitionLocked) return;
    accuseDraft = { accuserId: me.id, targetId: null, clue: null, means: null };
    await db.ref('games/' + me.roomId + '/game/accuseSession').set({
      accuserId: me.id,
      startedAt: firebase.database.ServerValue.TIMESTAMP,
      reviewOpen: false
    });
    return;
  }

  if (act === 'close-accuse') {
    if (!S || !S.accuseSession) return;
    if (String(S.accuseSession.accuserId) !== String(me.id)) return;
    accuseDraft = null;
    await db.ref('games/' + me.roomId + '/game/accuseSession').remove();
    return;
  }
  if (act === 'close-accuse-backdrop') {
    if (e.target !== el) return;
    if (!S || !S.accuseSession) return;
    if (String(S.accuseSession.accuserId) !== String(me.id)) return;
    accuseDraft = null;
    await db.ref('games/' + me.roomId + '/game/accuseSession').remove();
    return;
  }

  if (act === 'acc-target') {
    if (!S || !S.accuseSession) return;
    if (String(S.accuseSession.accuserId) !== String(me.id)) return;
    if (!accuseDraft) return;
    accuseDraft.targetId = el.dataset.id;
    accuseDraft.clue     = null;
    accuseDraft.means    = null;
    return updateModals();
  }
  if (act === 'acc-clue') {
    if (!S || !S.accuseSession) return;
    if (String(S.accuseSession.accuserId) !== String(me.id)) return;
    if (!accuseDraft) return;
    accuseDraft.clue = el.dataset.v;
    return updateModals();
  }
  if (act === 'acc-means') {
    if (!S || !S.accuseSession) return;
    if (String(S.accuseSession.accuserId) !== String(me.id)) return;
    if (!accuseDraft) return;
    accuseDraft.means = el.dataset.v;
    return updateModals();
  }

  if (act === 'confirm-accuse') {
    if (!S || !S.accuseSession) return;
    if (String(S.accuseSession.accuserId) !== String(me.id)) return;
    const a = accuseDraft;
    if (!a || !a.targetId || !a.clue || !a.means) return;
    await db.ref('games/' + me.roomId + '/game/accuseSession').update({
      targetId:   a.targetId,
      clue:       a.clue,
      means:      a.means,
      reviewOpen: true
    });
    return;
  }

  if (act === 'back-to-accuse') {
    if (!S || !S.accuseSession) return;
    if (String(S.accuseSession.accuserId) !== String(me.id)) return;
    await db.ref('games/' + me.roomId + '/game/accuseSession').update({
      reviewOpen: false
    });
    return;
  }
  if (act === 'accuse-review-backdrop') {
    if (e.target !== el) return;
    if (!S || !S.accuseSession) return;
    if (String(S.accuseSession.accuserId) !== String(me.id)) return;
    await db.ref('games/' + me.roomId + '/game/accuseSession').update({
      reviewOpen: false
    });
    return;
  }

  if (act === 'finalize-accuse') {
    if (!S || !S.accuseSession) return;
    if (String(S.accuseSession.accuserId) !== String(me.id)) return;
    const sess = S.accuseSession;
    accuseDraft = null;
    await db.ref('games/' + me.roomId + '/game/accuseSession').remove();
    await submitAccusation(sess.accuserId, sess.targetId, sess.clue, sess.means);
    return;
  }

  /* ---------- role card ---------- */
  if (act === 'show-role')  { showRoleModal = true;  return updateModals(); }
  if (act === 'close-role') { showRoleModal = false; return updateModals(); }
  if (act === 'close-role-backdrop') {
    if (e.target === el) { showRoleModal = false; updateModals(); }
    return;
  }

  /* ---------- witness guess ---------- */
  if (act === 'witness-guess') {
    if (me.id !== S.murdererId) return;
    return submitWitnessGuess(el.dataset.id);
  }

  /* ---------- new game ---------- */
  if (act === 'new-game') return startNewGame();

  /* ---------- debug ---------- */
  if (act === 'debug-role') return debugSetMyRole(el.dataset.role);
  if (act === 'open-roles-modal')     return openDebugRolesModal();
  if (act === 'close-roles-modal')    return closeDebugRolesModal();
  if (act === 'debug-roles-backdrop') {
    if (e.target === el) closeDebugRolesModal();
    return;
  }
  if (act === 'debug-set-role') {
    return debugSetPlayerRole(el.dataset.id, el.dataset.role);
  }
});

/* ============================================================
   DRAGGABLE WINDOWS — chat + solution
   DESKTOP ONLY. On mobile the windows are docked to the bottom
   by CSS and the drag pointerdown handler bails out early.
   ============================================================ */
(function setupDraggableWindows(){
  const WINDOWS = [
    { elId: 'chat-window', handleId: 'chat-window-drag', btnClass: 'chat-window-btn',
      state: () => chatWindow, save: saveChatWindow, apply: applyChatWindowPosition },
    { elId: 'sol-window',  handleId: 'sol-window-drag',  btnClass: 'sol-window-btn',
      state: () => solWindow,  save: saveSolWindow,  apply: applySolWindowPosition  }
  ];

  let dragging = false;
  let active = null;
  let startX = 0, startY = 0, origX = 0, origY = 0;

  function findConfig(target){
    for (const cfg of WINDOWS){
      if (target.closest('#' + cfg.handleId)) return cfg;
    }
    return null;
  }

  document.addEventListener('pointerdown', (e) => {
    /* ---- MOBILE: no dragging. Docked to the bottom via CSS. ---- */
    if (isMobileLayout()) return;

    const cfg = findConfig(e.target);
    if (!cfg) return;
    if (e.target.closest('.' + cfg.btnClass)) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const win = document.getElementById(cfg.elId);
    if (!win) return;

    dragging = true;
    active = cfg;
    startX = e.clientX;
    startY = e.clientY;
    const rect = win.getBoundingClientRect();
    origX = rect.left;
    origY = rect.top;

    document.body.style.userSelect = 'none';
    document.body.style.webkitUserSelect = 'none';
    document.body.style.cursor = 'grabbing';

    const handle = e.target.closest('#' + cfg.handleId);
    try { handle.setPointerCapture(e.pointerId); } catch(err){}
    e.preventDefault();
  });

  document.addEventListener('pointermove', (e) => {
    if (!dragging || !active) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    const win = document.getElementById(active.elId);
    if (!win) return;

    const w = win.offsetWidth;
    const VISIBLE_X = 60;   // matches WINDOW_KEEP_VISIBLE_X in core.js
    const VISIBLE_Y = 36;   // matches WINDOW_KEEP_VISIBLE_Y in core.js

    const minX = VISIBLE_X - w;
    const maxX = window.innerWidth  - VISIBLE_X;
    const minY = 0;
    const maxY = window.innerHeight - VISIBLE_Y;

    const nx = Math.max(minX, Math.min(maxX, origX + dx));
    const ny = Math.max(minY, Math.min(maxY, origY + dy));

    win.style.left = nx + 'px';
    win.style.top  = ny + 'px';
  });

  function endDrag(){
    if (!dragging) return;
    dragging = false;
    document.body.style.userSelect = '';
    document.body.style.webkitUserSelect = '';
    document.body.style.cursor = '';

    if (active){
      const win = document.getElementById(active.elId);
      const st  = active.state();
      if (win){
        st.x = win.offsetLeft;
        st.y = win.offsetTop;
        active.save();
      }
    }
    active = null;
  }

  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', endDrag);
})();