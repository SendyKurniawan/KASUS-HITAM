/* ============================================================
   GAME — state building, actions, accusations, votes, chatter
   ============================================================ */

function buildGameState(playersList){
  const n = playersList.length;
  const pObjs = playersList.map(p => ({
    id: p.id, name: p.name, isBot: !!p.isBot,
    role: 'investigator', hand: { clue: [], means: [] }, badge: true
  }));

  /* HOST IS ALWAYS THE FORENSIC SCIENTIST */
  const allIds = pObjs.map(p => p.id);
  const hostId = room && room.hostId;
  const hostIsPlayer = hostId && allIds.some(id => String(id) === String(hostId));

  let order;
  if (hostIsPlayer) {
    const others = allIds.filter(id => String(id) !== String(hostId));
    order = [hostId, ...shuffle(others)];
  } else {
    order = shuffle(allIds);
  }

  let k = 0;
  const fsId = order[k++];
  const murdererId = order[k++];
  let accompliceId = null, witnessId = null;
  if (n >= 6) accompliceId = order[k++];
  if (n >= 6) witnessId = order[k++];

  if (DEBUG_FORCE_ACCOMPLICE) {
    const meInRoom = pObjs.find(p => String(p.id) === String(me.id));
    if (meInRoom && meInRoom.id !== fsId && meInRoom.id !== murdererId) {
      if (accompliceId && accompliceId !== me.id) {
        const oldAcc = pObjs.find(p => p.id === accompliceId);
        if (oldAcc) oldAcc.role = 'investigator';
      }
      accompliceId = me.id;
    }
  }

  pObjs.forEach(p => {
    if (p.id === fsId) p.role = 'fs';
    else if (p.id === murdererId) p.role = 'murderer';
    else if (p.id === accompliceId) p.role = 'accomplice';
    else if (p.id === witnessId) p.role = 'witness';
  });
  const clueDeck = shuffle(CLUES);
  const meansDeck = shuffle(MEANS);
  let ci = 0, mi = 0;
  pObjs.forEach(p => {
    if (p.id === fsId) { p.hand.clue = []; p.hand.means = []; return; }
    p.hand.clue = clueDeck.slice(ci * 4, ci * 4 + 4); ci++;
    p.hand.means = meansDeck.slice(mi * 4, mi * 4 + 4); mi++;
  });

  /* Location of Crime gets one of the 5 themed sets at random */
  const chosenLocationSet = pickOne(LOCATION_SETS);
  const startTiles = TILES.filter(t => t.fixed).map(t => {
    if (t.id === 'location') {
      return { ...t, options: chosenLocationSet.slice(), bullet: null };
    }
    return { ...t, bullet: null };
  });

  const pool = TILES.filter(t => !t.fixed).map(t => t.id);
  const witnessPair = (accompliceId !== null && witnessId !== null)
    ? shuffle([murdererId, accompliceId]) : null;

  const roundDuration = computeRoundDuration(n);

  return {
    phase: 'setup', players: pObjs,
    fsId, murdererId, accompliceId, witnessId, witnessPair,
    solution: null, tiles: startTiles, round: 1, maxRound: MAX_ROUNDS,
    usedTileIds: startTiles.map(t => t.id), tilePool: pool,
    pendingChoices: null, pendingTile: null,
    vote: null, voteAttempts: 0, voteHistory: [],
    accuseSession: null,
    chatter: null, murdererChat: null, result: null,
    roundDuration,
    roundEndsAt: null
  };
}

async function startGame(){
  if (!room || room.hostId !== me.id) return;
  const playersList = toArr(room.players).map(p => ({ id: p.id, name: p.name, isBot: !!p.isBot }));
  if (playersList.length < 4) { alert('Need at least 4 players.'); return; }
  clearStartTransition();
  resetBlackTransition();
  previousPhase = null;
  gamePaused = false;
  murdererChatDraft = '';
  accuseDraft = null;
  resetEndCinematic();
  if (typeof resetDebugBotNotified === 'function') resetDebugBotNotified();
  const gs = buildGameState(playersList);
  await db.ref('games/' + me.roomId + '/game').set(gs);
}

async function startNewGame(){
  if (!room || room.hostId !== me.id) return;
  const playersList = toArr(room.players).map(p => ({ id: p.id, name: p.name, isBot: !!p.isBot }));
  if (playersList.length < 4) { alert('Need at least 4 players still connected.'); return; }
  clearStartTransition();
  resetBlackTransition();
  previousPhase = null;
  gamePaused = false;
  const gs = buildGameState(playersList);
  solutionDraft = { clue: null, means: null };
  accuseDraft = null;
  resetEndCinematic();
  showRoleModal = false;
  chatDraft = ''; murdererChatDraft = '';
  voteModalDismissed = false; lastVoteKey = null; voteAnimPlayed = false;
  currentSwipePage = 0;
  currentSetupSwipePage = 0;
  if (typeof resetDebugBotNotified === 'function') resetDebugBotNotified();
  await db.ref('games/' + me.roomId + '/game').set(gs);
}

async function submitSolution(clue, means){
  if (!S) return;
  await db.ref('games/' + me.roomId + '/game').update({
    solution: { clue, means }, phase: 'investigate'
  });
}

async function placeBullet(tileIndex, optionIndex){
  if (!S) return;
  const tiles = toArr(S.tiles).map((t, i) => {
    if (i === tileIndex) return { ...t, bullet: (t.bullet === optionIndex) ? null : optionIndex };
    return t;
  });
  await db.ref('games/' + me.roomId + '/game/tiles').set(tiles);
}

function drawCandidates(n){
  if (!S) return [];
  const tiles = toArr(S.tiles);
  const used = new Set(toArr(S.usedTileIds));
  let pool = TILES.filter(t => !t.fixed && !used.has(t.id));
  if (pool.length < n) {
    used.clear();
    tiles.forEach(t => used.add(t.id));
    TILES.filter(t => t.fixed).forEach(t => used.add(t.id));
    pool = TILES.filter(t => !t.fixed && !used.has(t.id));
  }
  if (!pool.length) return [];
  return shuffle(pool).slice(0, Math.min(n, pool.length)).map(t => ({ ...t, bullet: null }));
}

async function chooseCandidate(candidateId){
  if (!S || !S.pendingChoices) return;
  const choices = toArr(S.pendingChoices);
  const picked = choices.find(c => String(c.id) === String(candidateId));
  if (!picked) return;
  const tiles = toArr(S.tiles);
  const boardFull = tiles.length >= MAX_TILES;
  if (boardFull) {
    await db.ref('games/' + me.roomId + '/game').update({ pendingChoices: null, pendingTile: picked });
  } else {
    await db.ref('games/' + me.roomId + '/game').update({
      pendingChoices: null, pendingTile: null, tiles: [...tiles, picked]
    });
  }
}

async function replaceWithPending(tileIndex){
  if (!S || !S.pendingTile) return;
  const tiles = toArr(S.tiles).slice();
  tiles[tileIndex] = { ...S.pendingTile, bullet: null };
  await db.ref('games/' + me.roomId + '/game').update({ tiles, pendingTile: null });
}

async function discardPending(){
  if (!S || !S.pendingTile) return;
  await db.ref('games/' + me.roomId + '/game').update({ pendingTile: null });
}

async function advanceRound(){
  if (!S || !room) return;
  if (room.hostId !== me.id) return;
  const round = S.round || 1;
  if (round >= MAX_ROUNDS) return;

  const tiles = toArr(S.tiles);
  const useChoices = tiles.length >= CHOICE_THRESHOLD;
  const n = useChoices ? CHOICE_COUNT : 1;
  const candidates = drawCandidates(n);
  const newRound = round + 1;
  const used = new Set(toArr(S.usedTileIds));
  candidates.forEach(c => used.add(c.id));
  const newUsed = Array.from(used);

  const roundSeconds = newRound >= MAX_ROUNDS
    ? FINAL_ROUND_BADGE_WINDOW
    : (S.roundDuration || 300);
  const newEndsAt = Date.now() + roundSeconds * 1000;

  if (!candidates.length) {
    await db.ref('games/' + me.roomId + '/game').update({
      round: newRound, pendingChoices: null, pendingTile: null,
      vote: null, voteAttempts: 0, voteHistory: [],
      roundEndsAt: newEndsAt
    });
    await pushChatter(`🔬 Round ${newRound} begins.`);
    return;
  }
  const boardFull = tiles.length >= MAX_TILES;
  if (candidates.length === 1 && !boardFull) {
    await db.ref('games/' + me.roomId + '/game').update({
      round: newRound, tiles: [...tiles, candidates[0]], usedTileIds: newUsed,
      pendingChoices: null, pendingTile: null,
      vote: null, voteAttempts: 0, voteHistory: [],
      roundEndsAt: newEndsAt
    });
    await pushChatter(`🔬 Round ${newRound} begins — a new Scene tile is revealed: ${candidates[0].name}.`);
  } else if (candidates.length === 1 && boardFull) {
    await db.ref('games/' + me.roomId + '/game').update({
      round: newRound, pendingChoices: null, pendingTile: candidates[0],
      usedTileIds: newUsed, vote: null, voteAttempts: 0, voteHistory: [],
      roundEndsAt: newEndsAt
    });
    await pushChatter(`🔬 Round ${newRound} begins — a new Scene tile was drawn: ${candidates[0].name}.`);
  } else {
    await db.ref('games/' + me.roomId + '/game').update({
      round: newRound, pendingChoices: candidates, pendingTile: null,
      usedTileIds: newUsed, vote: null, voteAttempts: 0, voteHistory: [],
      roundEndsAt: newEndsAt
    });
    await pushChatter(`🔬 Round ${newRound} begins — the FS will choose 1 of ${candidates.length} new Scene tiles.`);
  }
}

/* ============================================================
   ROUND TIMER — host-side auto-advance when the clock expires.
   Before advancing, any unfinished FS action is auto-resolved.
   FINAL ROUND (round 10): a single 60-second window. When the
   clock hits 0 the case closes — Murderer Escapes.
   ============================================================ */
async function autoAdvanceRoundDueToTimeout(){
  if (!S || !room) return;
  if (room.hostId !== me.id) return;
  if (S.phase !== 'investigate') return;
  if (S.vote) return;
  if (S.accuseSession) return;

  const endsAt = S.roundEndsAt;
  if (!endsAt || Date.now() < endsAt) return;

  const round = S.round || 1;

  /* --- 1. FS never picked a SOC from the offered choices --- */
  if (S.pendingChoices) {
    const choices = toArr(S.pendingChoices);
    if (choices.length) {
      const picked = pickOne(choices);
      await pushChatter(`⏱️ Time's up — the FS auto-picked ${picked.name}.`);
      await chooseCandidate(picked.id);
      return;
    }
  }

  /* --- 2. FS never resolved a pending tile --- */
  if (S.pendingTile) {
    const pt = S.pendingTile;
    const tiles = toArr(S.tiles);
    let idx = -1;
    for (let i = 0; i < tiles.length; i++) {
      if (!tiles[i].fixed) { idx = i; break; }
    }
    if (idx >= 0 && Math.random() < 0.5) {
      await pushChatter(`⏱️ Time's up — the FS auto-swapped in ${pt.name}.`);
      await replaceWithPending(idx);
    } else {
      await pushChatter(`⏱️ Time's up — the FS auto-discarded the new tile.`);
      await discardPending();
    }
    return;
  }

  /* --- 3. FS never finished placing bullets --- */
  const tiles = toArr(S.tiles);
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i].bullet === null || tiles[i].bullet === undefined) {
      const oi = randInt(tiles[i].options.length);
      await placeBullet(i, oi);
      return;
    }
  }

  /* --- 4. Round 10 → game over; else advance --- */
  if (round >= MAX_ROUNDS) {
    await pushChatter(`⏱️ Final round expired — The Murderer Escapes!`);
    await db.ref('games/' + me.roomId + '/game').update({
      phase: 'result',
      result: {
        winner: 'murderer',
        title: 'The Murderer Escapes!',
        reason: `The final 60-second window closed without a correct accusation.`
      }
    });
    return;
  }

  await pushChatter(`⏱️ Round ${round} timer expired — advancing to Round ${round + 1}.`);
  await advanceRound();
}

async function startVote(){
  if (!S || !room) return;
  if (S.vote) return;
  if (S.accuseSession) return;
  if (S.pendingTile || S.pendingChoices) return;
  const unplaced = toArr(S.tiles).filter(t => t.bullet === null || t.bullet === undefined).length;
  if (unplaced > 0) return;
  if ((S.round || 1) >= MAX_ROUNDS) return;
  const attempts = (S.voteAttempts || 0) + 1;
  await db.ref('games/' + me.roomId + '/game').update({
    voteAttempts: attempts,
    vote: {
      initiator: me.id, initiatorName: me.name || 'Anonymous',
      yes: {}, no: {},
      startedAt: firebase.database.ServerValue.TIMESTAMP,
      attempt: attempts
    }
  });
  const by = me.name || 'A player';
  if (attempts === 1) {
    await pushChatter(`🗳️ ${by} called a vote to advance to Round ${(S.round || 1) + 1}…`);
  } else {
    await pushChatter(`🗳️ ${by} called the vote again (attempt ${attempts}).`);
  }
}

async function maybeResolveVote(){
  if (resolvingVote) return;
  if (!S || !S.vote) return;
  if (!room || room.hostId !== me.id) return;
  const requiredIds = toArr(S.players).map(p => String(p.id)).filter(id => id !== String(S.fsId));
  const yesIds = voteKeys(S.vote.yes).map(String);
  const noIds = voteKeys(S.vote.no).map(String);
  const voted = new Set([...yesIds, ...noIds]);
  const allNonFSVoted = requiredIds.every(id => voted.has(id));
  if (!allNonFSVoted) return;
  resolvingVote = true;
  try {
    const total = requiredIds.length;
    const yesCount = yesIds.length;
    const ratio = total > 0 ? yesCount / total : 0;
    let outcome = null, reason = '';
    if (ratio >= VOTE_AUTO_THRESHOLD) {
      outcome = 'advance'; reason = `${yesCount}/${total} agreed (≥60%)`;
    } else if (ratio >= VOTE_WHEEL_THRESHOLD) {
      await pushChatter(`🎡 Vote is ${yesCount}/${total} — spinning the wheel…`);
      await sleep(1600);
      const wheelAdvance = Math.random() < 0.5;
      if (wheelAdvance) {
        await pushChatter(`🎡 The wheel landed on ✅ ADVANCE!`);
        await sleep(700);
        outcome = 'advance'; reason = `wheel spin: advance`;
      } else {
        await pushChatter(`🎡 The wheel landed on ❌ REJECT!`);
        await sleep(700);
        outcome = 'reject'; reason = `wheel spin: reject`;
      }
    } else {
      outcome = 'reject'; reason = `${yesCount}/${total} agreed (<50%)`;
    }
    if (outcome === 'reject') {
      const history = toArr(S.voteHistory || []).slice(-30);
      history.push({ round: S.round, attempt: S.voteAttempts || 1, no: noIds, yes: yesIds, outcome: 'reject' });
      await db.ref('games/' + me.roomId + '/game').update({ vote: null, voteHistory: history });
      await pushChatter(`❌ Round advance rejected (${reason}). Anyone can call another vote.`);
      render();
    } else {
      await pushChatter(`✅ Advancing to Round ${(S.round || 1) + 1} (${reason}).`);
      await advanceRound();
      render();
    }
  } catch (e) { console.error('Vote resolution error:', e); }
  finally { resolvingVote = false; }
}

async function submitAccusation(accuserId, targetId, clue, means){
  if (!S) return;
  const target = byId(targetId);
  const accuser = byId(accuserId);
  if (!target || !accuser) return;
  const correct = (target.id === S.murdererId)
               && (clue === S.solution.clue)
               && (means === S.solution.means);
  if (correct) {
    if (S.witnessId) {
      await pushChatter(`✅ ${accuser.name} named the murderer! The Witness gets one final guess…`);
      await db.ref('games/' + me.roomId + '/game').update({ phase: 'witnessGuess' });
      return;
    }
    await pushChatter(`🏆 CASE CLOSED — ${accuser.name} named the murderer, the evidence and the weapon. Investigators win!`);
    await db.ref('games/' + me.roomId + '/game').update({
      phase: 'result',
      result: { winner: 'investigators', title: 'Investigators Win!',
        reason: `${accuser.name} named the murderer, the evidence and the weapon.` }
    });
    return;
  }

  /* false accusation */
  const players = toArr(S.players).map(p => p.id === accuserId ? { ...p, badge: false } : p);
  const stillHasBadge = players.some(p => p.badge && p.id !== S.fsId);
  if (!stillHasBadge) {
    await pushChatter(`💀 Every badge was burned on false accusations — The Murderer Escapes!`);
    await db.ref('games/' + me.roomId + '/game').update({
      players, phase: 'result',
      result: { winner: 'murderer', title: 'The Murderer Escapes!',
        reason: 'Every badge was burned on a false accusation.' }
    });
    return;
  }
  await pushChatter(`❌ ${accuser.name}'s accusation was wrong — their badge is spent.`);
  await db.ref('games/' + me.roomId + '/game').update({ players });
}

async function submitWitnessGuess(guessId){
  if (!S) return;
  const correct = (guessId === S.witnessId);
  const guesser = byId(S.murdererId);
  if (correct) {
    await pushChatter(`👁️ ${guesser ? guesser.name : 'The Murderer'} identified the Witness — The Murderer Escapes!`);
    await db.ref('games/' + me.roomId + '/game').update({
      phase: 'result',
      result: { winner: 'murderer', title: 'The Murderer Escapes!',
        reason: 'The Murderer correctly identified the Witness — the case collapses.' }
    });
  } else {
    await pushChatter(`🏆 ${guesser ? guesser.name : 'The Murderer'} guessed wrong — Investigators win!`);
    await db.ref('games/' + me.roomId + '/game').update({
      phase: 'result',
      result: { winner: 'investigators', title: 'Investigators Win!',
        reason: 'The Murderer guessed wrong. The Witness is safe.' }
    });
  }
}

/* ============================================================
   CHATTER (public Table Talk)
   ============================================================ */
async function pushChatter(text, opts){
  if (!db || !me.roomId) return;
  try {
    const payload = {
      text: String(text).slice(0, 200), t: Date.now(),
      kind: (opts && opts.kind) || 'system',
      by: (opts && opts.by) || (me.name || 'Anonymous'),
      byId: (opts && opts.byId) || me.id
    };
    const ref = db.ref('games/' + me.roomId + '/game/chatter');
    await ref.push(payload);
    const snap = await ref.once('value');
    const obj = snap.val() || {};
    const keys = Object.keys(obj);
    if (keys.length > CHATTER_STORE_LIMIT) {
      const toDelete = keys.slice(0, keys.length - CHATTER_STORE_LIMIT);
      const updates = {};
      toDelete.forEach(k => { updates[k] = null; });
      await ref.update(updates);
    }
  } catch (e) { console.error('chatter error:', e); }
}

/* ============================================================
   MURDERER CHAT (private)
   ============================================================ */
async function pushMurdererChat(text, opts){
  if (!db || !me.roomId) return;
  try {
    const meP = byId(me.id);
    const role = meP ? meP.role : null;
    if (role !== 'murderer' && role !== 'accomplice') return;
    const payload = {
      text: String(text).slice(0, 200), t: Date.now(),
      kind: (opts && opts.kind) || 'player',
      by: (opts && opts.by) || (me.name || 'Anonymous'),
      byId: (opts && opts.byId) || me.id
    };
    const ref = db.ref('games/' + me.roomId + '/game/murdererChat');
    await ref.push(payload);
    const snap = await ref.once('value');
    const obj = snap.val() || {};
    const keys = Object.keys(obj);
    if (keys.length > CHATTER_STORE_LIMIT) {
      const toDelete = keys.slice(0, keys.length - CHATTER_STORE_LIMIT);
      const updates = {};
      toDelete.forEach(k => { updates[k] = null; });
      await ref.update(updates);
    }
  } catch (e) { console.error('murdererChat error:', e); }
}