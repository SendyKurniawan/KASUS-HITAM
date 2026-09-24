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
});

document.addEventListener('keydown', e => {
  if (e.target.id === 'room-code' && e.key === 'Enter') {
    e.preventDefault();
    const code = (e.target.value || '').trim().toUpperCase();
    if (code.length === 4) joinRoom(code);
  }
});

document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;

  const pauseBlockedActions = new Set([
    'send-chat', 'send-murderer-chat',
    'place', 'pick-candidate', 'replace-with-pending', 'discard-pending',
    'start-vote', 'vote-yes', 'vote-no',
    'end-unsolved', 'open-accuse',
    'confirm-accuse'
  ]);
  if (gamePaused && pauseBlockedActions.has(act)) return;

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
    if (startTransition.active) return;
    if (blackTransitionLocked) return;
    return endUnsolved();
  }

  /* ---------- accusation ---------- */
  if (act === 'open-accuse') {
    const meP = byId(me.id);
    if (!S || !meP) return;
    if (S.vote) return;
    if (S.pendingTile || S.pendingChoices) return;
    if (meP.id === S.fsId) return;
    if (!meP.badge) return;
    if (startTransition.active) return;
    if (blackTransitionLocked) return;
    accuseDraft = { accuserId: me.id, targetId: null, clue: null, means: null };
    return updateModals();
  }
  if (act === 'close-accuse') { accuseDraft = null; return updateModals(); }
  if (act === 'close-accuse-backdrop') {
    if (e.target === el) { accuseDraft = null; updateModals(); }
    return;
  }
  if (act === 'acc-target') {
    accuseDraft.targetId = el.dataset.id;
    accuseDraft.clue = null;
    accuseDraft.means = null;
    return updateModals();
  }
  if (act === 'acc-clue')  { accuseDraft.clue  = el.dataset.v; return updateModals(); }
  if (act === 'acc-means') { accuseDraft.means = el.dataset.v; return updateModals(); }
  if (act === 'confirm-accuse') {
    const a = accuseDraft;
    if (a && a.accuserId && a.targetId && a.clue && a.means) {
      accuseDraft = null;
      updateModals();
      await submitAccusation(a.accuserId, a.targetId, a.clue, a.means);
    }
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