/* ============================================================
   BOTS — AI player decision-making
   ============================================================ */

/* module-level state — survives Firebase refreshes of S */
let _debugBotMurdererNotified = false;
let _debugHeldMurdererId = null;   /* which murderer the hold applies to */

function resetDebugBotNotified(){
  _debugBotMurdererNotified = false;
  _debugHeldMurdererId = null;
}

function startBotLoop(){ if (botTimer) return; botTimer = setInterval(runBotTick, 1200); }
function stopBotLoop(){ if (botTimer) { clearInterval(botTimer); botTimer = null; } }

function botPickTileOption(tile, solution){
  if (!solution) return randInt(tile.options.length);
  const means = solution.means;
  const findOpt = name => tile.options.indexOf(name);
  if (tile.id === 'cause') {
    const c = MEANS_TO_CAUSE[means];
    if (c) { const i = findOpt(c); if (i >= 0) return i; }
  }
  if (tile.id === 'sounds') {
    if (means === 'Pistol') { const i = findOpt('Gunshot'); if (i >= 0) return i; }
    if (['Rope','Wire','Pillow','Plastic Bag','Bare Hands'].includes(means)) {
      const i = findOpt('Silence'); if (i >= 0) return i;
    }
    if (['Sword','Kitchen Knife','Dagger','Machete','Cleaver'].includes(means)) {
      const i = findOpt('Scream'); if (i >= 0) return i;
    }
    if (['Hammer','Baseball Bat','Heavy Wrench','Sledgehammer'].includes(means)) {
      const i = findOpt('Glass Breaking'); if (i >= 0) return i;
    }
  }
  if (tile.id === 'blood') {
    if (means === 'Pistol') { const i = findOpt('Spray Pattern'); if (i >= 0) return i; }
    if (['Sword','Kitchen Knife','Dagger','Machete','Cleaver','Axe'].includes(means)) {
      const i = findOpt('Pool of Blood'); if (i >= 0) return i;
    }
    if (['Poison','Sleeping Pills','Anesthetic'].includes(means)) {
      const i = findOpt('None'); if (i >= 0) return i;
    }
    if (['Rope','Wire','Pillow','Bare Hands','Plastic Bag'].includes(means)) {
      const i = findOpt('None'); if (i >= 0) return i;
    }
  }
  if (tile.id === 'weaponfound') {
    if (['Poison','Sleeping Pills','Anesthetic'].includes(means)) {
      const i = findOpt('Not Found'); if (i >= 0) return i;
    }
    if (['Pistol','Sword','Chainsaw','Machete'].includes(means)) {
      const i = findOpt('Hidden Nearby'); if (i >= 0) return i;
    }
  }
  if (tile.id === 'corpse') {
    if (means === 'Pistol') { const i = findOpt('Still Warm'); if (i >= 0) return i; }
    if (means === 'Poison') { const i = findOpt('Cold'); if (i >= 0) return i; }
    if (['Chainsaw','Machete','Cleaver'].includes(means)) {
      const i = findOpt('Dismembered'); if (i >= 0) return i;
    }
  }
  if (tile.id === 'scene') {
    if (['Sword','Kitchen Knife','Dagger','Machete','Cleaver','Axe'].includes(means)) {
      const i = findOpt('Blood Everywhere'); if (i >= 0) return i;
    }
    if (['Poison','Sleeping Pills','Anesthetic'].includes(means)) {
      const i = findOpt('Pristine'); if (i >= 0) return i;
    }
    if (['Bare Hands','Rope','Pillow'].includes(means)) {
      const i = findOpt('Signs of Struggle'); if (i >= 0) return i;
    }
  }
  if (tile.id === 'behavior') {
    const i = findOpt('Calm'); if (i >= 0 && Math.random() < 0.6) return i;
  }
  return randInt(tile.options.length);
}

function getLikelySuspects(gameState, botId){
  const players = toArr(gameState.players);
  const fsId = gameState.fsId;
  const eligible = players.filter(p => p.id !== fsId && p.id !== botId);
  const tiles = toArr(gameState.tiles);
  const causeTile = tiles.find(t => t.id === 'cause');
  let causeOfDeath = null;
  if (causeTile && causeTile.bullet !== null && causeTile.bullet !== undefined) {
    causeOfDeath = causeTile.options[causeTile.bullet];
  }
  if (!causeOfDeath) return [];
  const matchingMeansNames = Object.entries(MEANS_TO_CAUSE)
    .filter(([m, c]) => c === causeOfDeath).map(([m]) => m);
  if (matchingMeansNames.length === 0) return [];
  const likely = [];
  for (const sus of eligible) {
    const matched = toArr(sus.hand.means).filter(m => matchingMeansNames.includes(m));
    if (matched.length > 0) {
      likely.push({ suspect: sus, matchedMeans: matched, matchCount: matched.length });
    }
  }
  return likely.sort((a, b) => b.matchCount - a.matchCount);
}

function botAccuse(gameState, botId){
  const eligibleSuspects = toArr(gameState.players).filter(p => p.id !== gameState.fsId && p.id !== botId);
  if (eligibleSuspects.length === 0) return null;
  const likely = getLikelySuspects(gameState, botId);
  let chosen;
  if (likely.length > 0 && Math.random() < 0.75) {
    const p = pickOne(likely);
    chosen = { target: p.suspect, means: pickOne(p.matchedMeans) };
  } else {
    const history = toArr(gameState.voteHistory || []);
    const rejectCounts = {};
    history.forEach(h => {
      toArr(h.no).forEach(id => { rejectCounts[String(id)] = (rejectCounts[String(id)] || 0) + 1; });
    });
    const suspectPool = eligibleSuspects.slice();
    let target;
    const topRejecter = Object.entries(rejectCounts).sort((a,b) => b[1] - a[1])[0];
    if (topRejecter && Math.random() < 0.55) {
      const susp = suspectPool.find(p => String(p.id) === topRejecter[0]);
      target = susp || pickOne(suspectPool);
    } else { target = pickOne(suspectPool); }
    chosen = { target, means: pickOne(toArr(target.hand.means)) };
  }
  if (!chosen.target || !chosen.means) return null;
  const clue = pickOne(toArr(chosen.target.hand.clue));
  if (!clue) return null;
  return { accuserId: botId, targetId: chosen.target.id, clue, means: chosen.means };
}

function botPickSolution(murderer){
  const clue = pickOne(toArr(murderer.hand.clue));
  const means = pickOne(toArr(murderer.hand.means));
  return { clue, means };
}

function botWitnessGuess(gameState){
  const candidates = toArr(gameState.players).filter(p => p.id !== gameState.murdererId && p.id !== gameState.fsId);
  if (candidates.length === 0) return null;
  return pickOne(candidates).id;
}

function measureFSAccuracy(gameState){
  if (!gameState.solution) return 0;
  const tiles = toArr(gameState.tiles);
  const causeTile = tiles.find(t => t.id === 'cause');
  if (!causeTile || causeTile.bullet === null || causeTile.bullet === undefined) return 0;
  const placed = causeTile.options[causeTile.bullet];
  const expected = MEANS_TO_CAUSE[gameState.solution.means];
  if (!expected) return 0;
  return placed === expected ? 1 : 0;
}

function botEvaluate(gameState, bot){
  const role = bot.role;
  const round = gameState.round || 1;
  const attempts = gameState.voteAttempts || 0;
  const tiles = toArr(gameState.tiles);
  const placed = tiles.filter(t => t.bullet !== null && t.bullet !== undefined).length;
  const total = tiles.length;
  const sceneCompleteness = total > 0 ? placed / total : 0;
  const history = toArr(gameState.voteHistory || []).filter(h => h.round === round);
  const rejectCounts = {};
  history.forEach(h => {
    toArr(h.no).forEach(id => {
      const key = String(id);
      rejectCounts[key] = (rejectCounts[key] || 0) + 1;
    });
  });
  if (role === 'fs' || bot.id === gameState.fsId) {
    return { state: 'satisfied', confidence: 0, sceneCompleteness, reason: 'fs-abstain' };
  }
  if (role === 'murderer' || role === 'accomplice') {
    if (attempts >= 2) return { state: 'satisfied', confidence: 0, sceneCompleteness, reason: 'forced-agree' };
    const fsAcc = measureFSAccuracy(gameState);
    const stallChance = Math.min(0.75, 0.20 + (round - 1) * 0.08 + fsAcc * 0.25);
    return { state: Math.random() < stallChance ? 'stall' : 'satisfied', confidence: 0, sceneCompleteness, reason: 'evil' };
  }
  if (!bot.badge) return { state: 'satisfied', confidence: 0, sceneCompleteness, reason: 'no-badge' };
  if (attempts >= 3) return { state: 'satisfied', confidence: 1, sceneCompleteness, reason: 'forced' };
  if (sceneCompleteness === 0) return { state: 'wait-for-clues', confidence: 0, sceneCompleteness, reason: 'empty-scene' };
  const fsAcc = measureFSAccuracy(gameState);
  const likely = getLikelySuspects(gameState, bot.id);
  let confidence = 0;
  confidence += fsAcc * 0.35;
  confidence += sceneCompleteness * 0.20;
  confidence += Math.min(0.15, (round - 1) * 0.03);
  if (attempts >= 1) confidence += 0.15;
  if (attempts >= 2) confidence += 0.35;
  if (likely.length === 0) { confidence -= 0.15; }
  else if (likely.length === 1) { confidence += 0.40 + Math.min(0.10, likely[0].matchCount * 0.03); }
  else if (likely.length === 2) { confidence += 0.18; }
  else { confidence += 0.08; }
  if (likely.length > 0) {
    const topSuspect = likely[0].suspect;
    const rej = rejectCounts[String(topSuspect.id)] || 0;
    if (rej >= 2) confidence += 0.30;
    else if (rej === 1) confidence += 0.10;
  } else {
    const topRej = Object.entries(rejectCounts)
      .filter(([id, c]) => c >= 2 && id !== String(bot.id) && id !== String(gameState.fsId))
      .sort((a, b) => b[1] - a[1])[0];
    if (topRej) {
      const suspectP = toArr(gameState.players).find(p => String(p.id) === topRej[0]);
      if (suspectP) {
        likely.push({ suspect: suspectP, matchedMeans: toArr(suspectP.hand.means), matchCount: 0 });
        confidence += 0.40;
      }
    }
  }
  confidence = Math.max(0, Math.min(1, confidence));
  if (attempts >= 2 && likely.length > 0) {
    return { state: 'accuse-now', confidence: Math.max(confidence, 0.6), sceneCompleteness, reason: 'forced-accuse' };
  }
  if (confidence >= 0.55 && likely.length > 0) {
    return { state: 'accuse-now', confidence, sceneCompleteness, reason: 'confident' };
  }
  if (sceneCompleteness < 1) return { state: 'wait-for-clues', confidence, sceneCompleteness, reason: 'need-info' };
  return { state: 'satisfied', confidence, sceneCompleteness, reason: 'uncertain' };
}

function chatterForVote(bot, ev){
  if (ev.state === 'stall') return `🤖 ${bot.name} thinks the scene deserves a closer look.`;
  if (ev.state === 'accuse-now') return `🤖 ${bot.name} wants to press their theory before moving on.`;
  if (ev.state === 'wait-for-clues') return `🤖 ${bot.name} isn't ready to leave this round yet.`;
  return `🤖 ${bot.name} hesitates…`;
}

async function botResolvePending(fsBot){
  if (S.pendingChoices) {
    const choices = toArr(S.pendingChoices);
    if (!choices.length) return;
    const useful = choices.filter(c => USEFUL_TILES.includes(c.id));
    const picked = useful.length > 0 ? pickOne(useful) : pickOne(choices);
    await pushChatter(`🤖 ${fsBot.name} reviews the ${choices.length} options and picks one.`);
    await chooseCandidate(picked.id);
    return;
  }
  const pt = S.pendingTile;
  if (!pt) return;
  const isUseful = USEFUL_TILES.includes(pt.id);
  if (!isUseful) {
    await pushChatter(`🤖 ${fsBot.name} discards the new tile — it doesn't fit the case.`);
    await discardPending();
    return;
  }
  if (Math.random() < 0.75) {
    const tiles = toArr(S.tiles);
    let idx = -1;
    for (let i = 0; i < tiles.length; i++) {
      if (!tiles[i].fixed) { idx = i; break; }
    }
    if (idx < 0) idx = 0;
    await pushChatter(`🤖 ${fsBot.name} swaps in the new tile.`);
    await replaceWithPending(idx);
    return;
  }
  await pushChatter(`🤖 ${fsBot.name} keeps the current board.`);
  await discardPending();
}

async function runBotTick(){
  if (gamePaused) return;
  if (botBusy) return;
  if (!room || room.hostId !== me.id) return;
  if (!S) return;
  botBusy = true;
  try {
    if ((S.pendingChoices || S.pendingTile) && S.phase === 'investigate') {
      const fs = byId(S.fsId);
      if (fs && fs.isBot) { await botResolvePending(fs); return; }
      return;
    }
    if (S.vote) {
      const yesIds = new Set(voteKeys(S.vote.yes).map(String));
      const noIds = new Set(voteKeys(S.vote.no).map(String));
      const botVoters = toArr(S.players).filter(p => p.isBot && String(p.id) !== String(S.fsId));
      for (const bot of botVoters) {
        const id = String(bot.id);
        if (yesIds.has(id) || noIds.has(id)) continue;
        const ev = botEvaluate(S, bot);
        const vote = (ev.state === 'satisfied') ? 'yes' : 'no';
        await db.ref(`games/${me.roomId}/game/vote/${vote}/${id}`).set(true);
        if (vote === 'no') { await pushChatter(chatterForVote(bot, ev)); }
        return;
      }
      return;
    }

    /* ----------------------------------------------------------
       SETUP PHASE — murderer picks a solution
       The debug hold only applies to the FIRST murderer of the
       game. If the murderer swaps (e.g. via the debug panel),
       the hold auto-releases and the new bot picks normally.
       ---------------------------------------------------------- */
    if (S.phase === 'setup' && !S.solution) {
      const murderer = byId(S.murdererId);
      if (!murderer) return;

      if (DEBUG_BOT_MURDERER_HOLDS_SOLUTION && murderer.isBot) {
        const mid = String(murderer.id);

        if (_debugHeldMurdererId === null) {
          /* first time we see any bot as murderer — apply the hold */
          _debugHeldMurdererId = mid;
          if (!_debugBotMurdererNotified) {
            _debugBotMurdererNotified = true;
            await pushChatter(`🧪 DEBUG — bot murderer ${murderer.name} is holding. Solution lock disabled.`);
          }
          return;
        }

        if (_debugHeldMurdererId === mid) {
          /* same murderer as before — keep holding silently */
          return;
        }

        /* murderer changed — release the hold and let this bot pick */
        console.log('[bot] murderer changed — releasing debug hold');
        _debugHeldMurdererId = null;
        /* fall through to normal pick logic */
      }

      if (murderer.isBot) {
        const sol = botPickSolution(murderer);
        if (sol.clue && sol.means) {
          await pushChatter(`🔪 ${murderer.name} has locked in the solution…`);
          await submitSolution(sol.clue, sol.means);
        }
      }
      return;
    }

    if (S.phase === 'investigate') {
      const fs = byId(S.fsId);
      if (fs && fs.isBot) {
        const tiles = toArr(S.tiles);
        for (let i = 0; i < tiles.length; i++) {
          if (tiles[i].bullet === null || tiles[i].bullet === undefined) {
            const oi = botPickTileOption(tiles[i], S.solution);
            await placeBullet(i, oi);
            return;
          }
        }
      }
    }
    if (S.phase === 'investigate') {
      const unplaced = toArr(S.tiles).filter(t => t.bullet === null || t.bullet === undefined).length;
      if (unplaced > 0) return;
      const botInvestigators = toArr(S.players).filter(p =>
        p.isBot && p.badge && p.id !== S.fsId && p.id !== S.murdererId && p.id !== S.accompliceId
      );
      if (botInvestigators.length > 0) {
        const attempts = S.voteAttempts || 0;
        if (attempts >= 2) {
          let best = null, bestEv = null;
          for (const bot of botInvestigators) {
            const ev = botEvaluate(S, bot);
            if (!bestEv || ev.confidence > bestEv.confidence) { best = bot; bestEv = ev; }
          }
          if (best) {
            const acc = botAccuse(S, best.id);
            if (acc) {
              const target = byId(acc.targetId);
              await pushChatter(`🔍 ${best.name} accuses ${target ? target.name : '?'}…`);
              await submitAccusation(acc.accuserId, acc.targetId, acc.clue, acc.means);
              return;
            }
          }
        }
        const perTickBase = attempts >= 1 ? 0.65 : 0.22;
        for (const bot of shuffle(botInvestigators)) {
          const ev = botEvaluate(S, bot);
          if (ev.state !== 'accuse-now') continue;
          if (Math.random() >= perTickBase) continue;
          const acc = botAccuse(S, bot.id);
          if (acc) {
            const target = byId(acc.targetId);
            await pushChatter(`🔍 ${bot.name} accuses ${target ? target.name : '?'}…`);
            await submitAccusation(acc.accuserId, acc.targetId, acc.clue, acc.means);
            return;
          }
        }
      }
    }
    if (S.phase === 'witnessGuess') {
      const murderer = byId(S.murdererId);
      if (murderer && murderer.isBot) {
        const guessId = botWitnessGuess(S);
        if (guessId) {
          await pushChatter(`👁️ ${murderer.name} makes a final guess…`);
          await submitWitnessGuess(guessId);
        }
      }
    }
  } catch (e) { console.error('Bot tick error:', e); }
  finally { botBusy = false; }
}