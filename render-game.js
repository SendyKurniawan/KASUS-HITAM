/* ============================================================
   RENDER — in-game screens (setup, investigate, guess, result) + swipe
   ============================================================ */

const regionCache = {};

function setRegion(id, html) {
  const el = document.getElementById(id);
  if (!el) return;
  if (regionCache[id] === html) return;
  regionCache[id] = html;
  el.innerHTML = html;
}

function clearRegionCache() {
  Object.keys(regionCache).forEach(k => delete regionCache[k]);
}

function attachSwipeListener() {
  const container = document.getElementById('swipe-container');
  if (!container) return;
  if (container.dataset.listenerAttached) return;
  let scrollTimeout;
  container.addEventListener('scroll', () => {
    clearTimeout(scrollTimeout);
    scrollTimeout = setTimeout(() => {
      const cw = container.clientWidth || 1;
      const page = Math.round(container.scrollLeft / cw);
      if (page !== currentSwipePage && (page === 0 || page === 1)) {
        currentSwipePage = page;
        updateSwipeTabs();
      }
    }, 60);
  });
  container.dataset.listenerAttached = '1';
}

function setupSwipeTo(index) {
  currentSetupSwipePage = index;
  const container = document.getElementById('setup-swipe-container');
  if (!container) return;
  const w = container.clientWidth || 0;
  if (w > 0) {
    const prev = container.style.scrollBehavior;
    container.style.scrollBehavior = 'auto';
    container.scrollLeft = index * w;
    container.style.scrollBehavior = prev;
  }
  updateSetupSwipeTabs();
}

function updateSetupSwipeTabs() {
  document.querySelectorAll('.setup-swipe-tabs .swipe-tab').forEach((t, i) => {
    t.classList.toggle('active', i === currentSetupSwipePage);
  });
  document.querySelectorAll('.setup-swipe-dots .dot').forEach((d, i) => {
    d.classList.toggle('active', i === currentSetupSwipePage);
  });
}

function attachSetupSwipeListener() {
  const container = document.getElementById('setup-swipe-container');
  if (!container) return;
  if (container.dataset.listenerAttached) return;
  let scrollTimeout;
  container.addEventListener('scroll', () => {
    clearTimeout(scrollTimeout);
    scrollTimeout = setTimeout(() => {
      const cw = container.clientWidth || 1;
      const page = Math.round(container.scrollLeft / cw);
      if (page !== currentSetupSwipePage && (page === 0 || page === 1)) {
        currentSetupSwipePage = page;
        updateSetupSwipeTabs();
      }
    }, 60);
  });
  container.dataset.listenerAttached = '1';
}

function getRoleTagFor(targetPlayer, viewerRole, viewerId, fsId, witnessPair) {
  const targetId   = String(targetPlayer.id);
  const targetRole = targetPlayer.role || 'investigator';
  const isMe       = targetId === String(viewerId);

  const LABELS = {
    fs:           'FORENSIC',
    murderer:     'MURDERER',
    accomplice:   'ACCOMPLICE',
    witness:      'WITNESS',
    investigator: 'CIVILIAN'
  };

  if (viewerRole === 'fs') {
    return { label: LABELS[targetRole], cls: targetRole, you: isMe };
  }
  if (viewerRole === 'murderer') {
    if (isMe)                        return { label: 'MURDERER',   cls: 'murderer',   you: true };
    if (targetRole === 'accomplice') return { label: 'ACCOMPLICE', cls: 'accomplice', you: false };
    return null;
  }
  if (viewerRole === 'accomplice') {
    if (isMe)                      return { label: 'ACCOMPLICE', cls: 'accomplice', you: true };
    if (targetRole === 'murderer') return { label: 'MURDERER',   cls: 'murderer',   you: false };
    return null;
  }
  if (viewerRole === 'witness') {
    if (isMe) return { label: 'WITNESS', cls: 'witness', you: true };
    const badList = toArr(witnessPair).map(String);
    if (badList.includes(targetId)) {
      return { label: 'SUSPECT', cls: 'suspect', you: false };
    }
    return null;
  }
  if (isMe) return { label: 'CIVILIAN', cls: 'investigator', you: true };
  return null;
}

function renderGame(){
  if (!S) return renderLoading();
  const meP = byId(me.id);
  if (!meP) {
    app.innerHTML = `<div class="wrap"><div class="card center">
      <h1>🚪 You are not in this game</h1>
      <p class="muted">You may have been removed. Leave and rejoin.</p>
      <button class="btn primary" data-act="leave-room">Return Home</button>
    </div></div>`;
    modalRoot.innerHTML = '';
    return;
  }
  if (S.phase === 'setup') return renderSetup();
  if (S.phase === 'witnessGuess') return renderWitnessGuess();
  if (S.phase === 'result') return renderResult();
  return renderInvestigate();
}

/* ============================================================
   ACCOMPLICE SETUP VIEW
   ============================================================ */
function renderAccompliceSetup(){
  const meP = byId(me.id);
  const murderer = byId(S.murdererId);
  if (!meP || !murderer) return renderLoading();

  const info = getRoleInfo(meP.role);
  const allPlayersArr = toArr(S.players);

  const murdererMeans = toArr(murderer.hand.means);
  const murdererClues = toArr(murderer.hand.clue);
  const pickedMeans   = S.solution ? S.solution.means : null;
  const pickedClue    = S.solution ? S.solution.clue  : null;
  const hasPick       = !!S.solution;

  const murdererOptionsHtml = `
    <div class="card">
      <h3 style="color:var(--accent);margin-bottom:8px">
        🔪 ${esc(murderer.name)}'s Means Options
      </h3>
      <div class="chips">
        ${murdererMeans.map(m => {
          const cls = (hasPick && pickedMeans === m) ? 'chip means sel' : 'chip means readonly' + (hasPick && pickedMeans !== m ? ' faded' : '');
          return `<span class="${cls}" style="padding:6px 10px;font-size:.82rem">${esc(m)}</span>`;
        }).join('') || '<span class="muted small">—</span>'}
      </div>

      <h3 style="color:var(--blue);margin-top:16px;margin-bottom:8px">
        🔎 ${esc(murderer.name)}'s Clue Options
      </h3>
      <div class="chips">
        ${murdererClues.map(c => {
          const cls = (hasPick && pickedClue === c) ? 'chip clue sel' : 'chip clue readonly' + (hasPick && pickedClue !== c ? ' faded' : '');
          return `<span class="${cls}" style="padding:6px 10px;font-size:.82rem">${esc(c)}</span>`;
        }).join('') || '<span class="muted small">—</span>'}
      </div>

      ${hasPick ? `
        <div class="murderer-pick-banner">
          ✓ Locked in — <b>${esc(S.solution.means)}</b> + <b>${esc(S.solution.clue)}</b>
        </div>
      ` : `
        <div class="murderer-pending-banner">
          ⏳ ${esc(murderer.name)} hasn't locked in their solution yet.
        </div>
      `}
    </div>`;

  const sortedPlayers = allPlayersArr.slice().sort((a, b) => {
    const aFS = String(a.id) === String(S.fsId) ? 1 : 0;
    const bFS = String(b.id) === String(S.fsId) ? 1 : 0;
    return aFS - bFS;
  });

  const playerCardsHtml = sortedPlayers.map(p => {
    const isFSRow    = String(p.id) === String(S.fsId);
    const isMe       = String(p.id) === String(me.id);
    const isMurdererRow = String(p.id) === String(S.murdererId);

    const folderIcon = `
      <svg class="pcard-icon" viewBox="0 0 44 36"
           xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M4 9 L15 9 L17 5.5 L40 5.5 L40 11 L4 11 Z"
              fill="#4a9eff" stroke="#111" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M2 11 L42 11 L42 33 L2 33 Z"
              fill="#f5b942" stroke="#111" stroke-width="2.2" stroke-linejoin="round"/>
      </svg>`;

    const avatarUrl = avatarForPlayer(p, allPlayersArr);
    const avatarHtml = avatarUrl
      ? `<div class="pcard-avatar-badge">
           <img src="${escAttr(avatarUrl)}" alt="" draggable="false"
                onerror="this.parentNode.style.display='none';">
         </div>`
      : '';

    let badgeHtml = '';
    if (!isFSRow) {
      const badgeClass = p.badge ? '' : 'spent';
      badgeHtml = `
        <svg class="pcard-badge ${badgeClass}" viewBox="0 0 36 48"
             xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path d="M10 26 L7 46 L18 40 L29 46 L26 26 Z"
                fill="#b91c1c" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/>
          <circle cx="18" cy="16" r="13" fill="#f5b942" stroke="#111" stroke-width="1.6"/>
          <circle cx="18" cy="16" r="9" fill="#e8b64c" stroke="#8a6a20" stroke-width="1"/>
          <polygon points="18,8 19.9,13.7 26,13.7 21,17.2 22.9,22.9 18,19.4 13.1,22.9 15,17.2 10,13.7 16.1,13.7"
                   fill="#8a6a20"/>
        </svg>`;
    }

    const roleTag = getRoleTagFor(p, 'accomplice', me.id, S.fsId, S.witnessPair);
    const roleTagHtml = roleTag
      ? `<div class="pcard-role-tag ${roleTag.cls}">${esc(roleTag.label)}${roleTag.you ? ' (YOU)' : ''}</div>`
      : '';

    let subText, subClass;
    if (isFSRow) {
      subText = 'Forensic Scientist'; subClass = 'fs';
    } else if (isMurdererRow) {
      subText = 'Murderer'; subClass = 'fs';
    } else if (p.isBot) {
      subText = 'AI Player'; subClass = 'bot';
    } else {
      subText = 'Investigator'; subClass = 'badge-ok';
    }

    return `
    <div class="pcard ${isMe ? 'me' : ''} ${isFSRow ? 'fs' : ''}"
         data-player-id="${esc(p.id)}">
      ${roleTagHtml}
      ${avatarHtml}
      ${badgeHtml}
      <div class="pcard-tab">Evidence</div>
      ${folderIcon}
      <div class="pcard-name">${p.isBot ? '🤖 ' : ''}${esc(p.name)}</div>
      <div class="pcard-sub ${subClass}">${esc(subText)}</div>
    </div>`;
  }).join('');

  const evilMsgCount = toArr(S.murdererChat || []).length;

  const html = `
  <div class="menu-shell role-screen-shell">
    <video class="menu-video" autoplay muted loop playsinline preload="auto" aria-hidden="true">
      <source src="misc/mainmenu.mp4" type="video/mp4">
    </video>

    <canvas class="menu-static-canvas" id="menu-static-canvas" aria-hidden="true"></canvas>
    <div class="menu-scanlines" aria-hidden="true"></div>
    <div class="menu-vignette"  aria-hidden="true"></div>

    <div class="menu-content">
      <div class="wrap" style="padding-top:24px">

        <div class="header">
          <div class="between">
            <div class="row" style="gap:8px">
              <span class="pill gold">🤝 Accomplice</span>
              <span class="pill">🎮 ${esc(me.roomId)}</span>
            </div>
            <div class="row" style="gap:8px">
              <button class="btn sm ghost" data-act="show-role">👤 My Role</button>
              <button class="btn sm ghost" data-act="leave-room">✕</button>
            </div>
          </div>
        </div>

        <div class="reveal-card accomplice role-screen-card" style="margin-bottom:14px;max-width:100%">
          <div class="icon">🤝</div>
          <div class="role-name" style="color:var(--gold)">Accomplice</div>
          <p class="role-desc">${info.desc}</p>
          <p class="small" style="color:#ffe4a6;margin-top:8px">
            🔪 The murderer is <b>${esc(murderer.name)}</b>
          </p>
        </div>

        <div class="swipe-tabs setup-swipe-tabs">
          <button class="swipe-tab ${currentSetupSwipePage === 0 ? 'active' : ''}"
                  data-act="setup-swipe-to" data-i="0">
            🗣️ Evil Council
            <span class="count">${evilMsgCount}</span>
          </button>
          <button class="swipe-tab ${currentSetupSwipePage === 1 ? 'active' : ''}"
                  data-act="setup-swipe-to" data-i="1">
            🔎 Player Items
            <span class="count">${allPlayersArr.length}</span>
          </button>
        </div>

        <div class="swipe-container" id="setup-swipe-container">
          <div class="swipe-page setup-page">
            ${renderMurdererChatBlock()}
            ${murdererOptionsHtml}
          </div>
          <div class="swipe-page setup-page">
            <div class="players">
              ${playerCardsHtml}
            </div>
          </div>
        </div>

        <div class="swipe-dots setup-swipe-dots">
          <span class="dot ${currentSetupSwipePage === 0 ? 'active' : ''}"></span>
          <span class="dot ${currentSetupSwipePage === 1 ? 'active' : ''}"></span>
        </div>

        <button class="btn ghost" style="width:100%;margin-top:6px" data-act="leave-room">Leave Room</button>
      </div>
    </div>
  </div>`;

  app.innerHTML = html;

  const container = document.getElementById('setup-swipe-container');
  if (container) {
    const w = container.clientWidth || 0;
    if (w > 0) {
      const prev = container.style.scrollBehavior;
      container.style.scrollBehavior = 'auto';
      container.scrollLeft = currentSetupSwipePage * w;
      container.style.scrollBehavior = prev;
    }
  }

  attachSetupSwipeListener();
  wireChatInput();
  updateModals();
  initMenuStatic();
}

/* ============================================================
   SETUP — everyone else
   ============================================================ */
function renderSetup(){
  const meP = byId(me.id);
  const isMurderer = me.id === S.murdererId;
  const isFS = me.id === S.fsId;
  const isAccomplice = me.id === S.accompliceId;
  const isWitness = me.id === S.witnessId;
  const murderer = byId(S.murdererId);
  const accomplice = S.accompliceId ? byId(S.accompliceId) : null;

  if (isAccomplice) return renderAccompliceSetup();

  const playIntro = !setupIntroPlayed;
  setupIntroPlayed = true;

  const shellOpen = `
  <div class="menu-shell role-screen-shell ${playIntro ? 'intro-anim' : ''}">
    <video class="menu-video" autoplay muted loop playsinline preload="auto" aria-hidden="true">
      <source src="misc/mainmenu.mp4" type="video/mp4">
    </video>

    <canvas class="menu-static-canvas" id="menu-static-canvas" aria-hidden="true"></canvas>
    <div class="menu-scanlines" aria-hidden="true"></div>
    <div class="menu-vignette"  aria-hidden="true"></div>

    <div class="menu-content">
      <div class="role-screen-grid">`;

  const shellClose = `
      </div>
    </div>
  </div>`;

  const showMurdererChat = (isMurderer || isAccomplice);

  /* ---------- MURDERER: pick the solution ---------- */
  if (isMurderer && !S.solution) {
    const ready = solutionDraft.clue && solutionDraft.means;
    app.innerHTML = shellOpen + `
      <div class="reveal-card murderer role-screen-card">
        <div class="icon">🔪</div>
        <div class="role-name" style="color:var(--accent)">Murderer</div>
        <p class="role-desc">
          You killed them. Choose <b>one Means</b> and <b>one Clue</b> from your own hand.
          This becomes the solution the Investigators must guess.
        </p>
        ${accomplice ? `<p class="small" style="color:#ffe4a6;margin-top:8px">
          🤝 Your accomplice is <b>${esc(accomplice.name)}</b>
        </p>` : ''}
      </div>
      <div class="card role-screen-panel">
        <h3>Your Means Cards — pick one</h3>
        <div class="chips">
          ${toArr(meP.hand.means).map(c => `
            <span class="chip means ${solutionDraft.means === c ? 'sel' : ''}"
                  style="cursor:pointer;padding:8px 12px;font-size:.85rem"
                  data-act="sol-means" data-v="${esc(c)}">${esc(c)}</span>`).join('')}
        </div>
        <h3 style="margin-top:16px">Your Clue Cards — pick one</h3>
        <div class="chips">
          ${toArr(meP.hand.clue).map(c => `
            <span class="chip clue ${solutionDraft.clue === c ? 'sel' : ''}"
                  style="cursor:pointer;padding:8px 12px;font-size:.85rem"
                  data-act="sol-clue" data-v="${esc(c)}">${esc(c)}</span>`).join('')}
        </div>
      </div>
      <button class="btn primary role-screen-action" style="width:100%;padding:15px"
              data-act="sol-confirm" ${ready ? '' : 'disabled'}>
        ${ready ? '✓ Lock in the Solution' : 'Select one Means and one Clue'}
      </button>
      ${showMurdererChat ? renderMurdererChatBlock() : ''}
      ${renderChatterBlock(true)}
    ` + shellClose;
    wireChatInput();
    updateModals();
    initMenuStatic();
    return;
  }

  /* ---------- EVERYONE ELSE: role reveal + waiting ---------- */
  const info = getRoleInfo(meP.role);
  let extra = '';
  if ((isFS || isAccomplice) && S.solution) {
    extra = `
      <div class="solution" style="margin-top:6px">
        <div class="lbl">🔒 Confidential</div>
        <div class="val">${esc(murderer ? murderer.name : '?')} is the Murderer</div>
        <div class="row">
          <span class="chip means sel">${esc(S.solution.means)}</span>
          <span class="chip clue sel">${esc(S.solution.clue)}</span>
        </div>
      </div>`;
  }
  if (isWitness && S.witnessPair) {
    extra = `
      <div style="margin-top:10px;padding:14px;border:1px solid var(--purple);border-radius:12px;
                  background:rgba(160,107,232,.08)">
        <div class="lbl" style="color:#c9a6ff">👁️ You glimpsed two figures</div>
        <p class="small muted" style="margin:6px 0">One is the <b>Murderer</b>. One is the <b>Accomplice</b>. You do not know which is which.</p>
        <div class="row" style="justify-content:center;gap:10px;margin-top:6px">
          ${toArr(S.witnessPair).map(id => {
            const p = byId(id);
            return p ? `<div style="border:1px solid var(--purple);border-radius:10px;
                                      padding:8px 16px;font-weight:700;background:rgba(160,107,232,.15)">
                          ${esc(p.name)}</div>` : '';
          }).join('')}
        </div>
      </div>`;
  }
  if (isWitness && !S.witnessPair) {
    extra = `
      <div style="margin-top:10px;padding:14px;border:1px solid var(--purple);border-radius:12px;
                  background:rgba(160,107,232,.08)">
        <div class="lbl" style="color:#c9a6ff">👁️ You saw everything</div>
        <p class="small muted" style="margin:6px 0">The murderer is</p>
        <div style="font-size:1.3rem;font-weight:800">${esc(murderer ? murderer.name : '?')}</div>
      </div>`;
  }

  const botWait = murderer && murderer.isBot;
  const canSeeMurdererName = isFS || isAccomplice;

  const waitingHtml = canSeeMurdererName
    ? `<p class="muted">⏳ Waiting for <b>${esc(murderer ? murderer.name : 'the murderer')}</b> to choose the solution…</p>`
    : `<p class="muted">⏳ Waiting for the villains to make their move…</p>`;

  app.innerHTML = shellOpen + `
    <div class="reveal-card ${info.cls} role-screen-card">
      <div class="icon">${info.icon}</div>
      <div class="role-name" style="color:${info.color}">${info.name}</div>
      <p class="role-desc">${info.desc}</p>
    </div>
    <div class="card center role-screen-panel">
      ${waitingHtml}
      ${botWait ? `<p class="small" style="color:#8cc4ff;margin-top:6px">🤖 Someone is thinking…</p>` : ''}
    </div>
    ${extra}
    ${showMurdererChat ? renderMurdererChatBlock() : ''}
    ${renderChatterBlock(true)}
    <button class="btn ghost role-screen-action" style="width:100%;margin-top:10px" data-act="show-role">👤 View My Cards</button>
    <button class="btn ghost role-screen-action" style="width:100%;margin-top:6px" data-act="leave-room">Leave Room</button>
  ` + shellClose;

  wireChatInput();
  updateModals();
  initMenuStatic();
}

function renderVotePanel(){
  const isFS = String(me.id) === String(S.fsId);
  const fsP = byId(S.fsId);
  const yesIds = voteKeys(S.vote.yes);
  const noIds = voteKeys(S.vote.no);
  const meId = String(me.id);
  const iVotedYes = yesIds.map(String).includes(meId);
  const iVotedNo = noIds.map(String).includes(meId);
  const iVoted = iVotedYes || iVotedNo;
  const voters = toArr(S.players).filter(p => String(p.id) !== String(S.fsId));
  const nameOf = id => {
    const p = toArr(S.players).find(x => String(x.id) === String(id));
    return p ? p.name : id;
  };
  const voterIds = voters.map(p => String(p.id));
  const totalVoters = voterIds.length;
  const yesCount = yesIds.length;
  const pending = voterIds.filter(id =>
    !yesIds.map(String).includes(id) && !noIds.map(String).includes(id)
  );
  const autoNeeded = Math.ceil(totalVoters * VOTE_AUTO_THRESHOLD);
  const ratio = totalVoters > 0 ? yesCount / totalVoters : 0;
  const maxPossibleYes = yesCount + pending.length;
  const maxRatio = totalVoters > 0 ? maxPossibleYes / totalVoters : 0;
  const minRatio = ratio;
  let prediction = '', predColor = 'var(--muted)';
  if (minRatio >= VOTE_AUTO_THRESHOLD) { prediction = `✅ Guaranteed to auto-advance`; predColor = 'var(--green)'; }
  else if (maxRatio < VOTE_WHEEL_THRESHOLD) { prediction = `❌ Guaranteed to be rejected`; predColor = 'var(--accent)'; }
  else if (minRatio >= VOTE_WHEEL_THRESHOLD && maxRatio < VOTE_AUTO_THRESHOLD) { prediction = `🎡 Guaranteed wheel spin`; predColor = 'var(--gold)'; }
  else if (minRatio >= VOTE_WHEEL_THRESHOLD) { prediction = `🟡 At least a wheel spin`; predColor = 'var(--gold)'; }
  else { prediction = `🟡 Needs ${autoNeeded - yesCount} more Yes for auto-advance`; predColor = 'var(--gold)'; }
  const pct = totalVoters > 0 ? Math.round(ratio * 100) : 0;
  const initiatorName = S.vote.initiatorName || 'A player';
  let controls = '';
  if (isFS) {
    controls = `<p class="center small" style="margin-top:14px;color:var(--blue)">🔬 As the Forensic Scientist you <b>abstain</b> from the vote.</p>`;
  } else if (!iVoted) {
    controls = `
      <div class="row" style="margin-top:16px;justify-content:center;gap:12px">
        <button class="btn green" style="padding:12px 26px" data-act="vote-yes">✓ Agree</button>
        <button class="btn primary" style="padding:12px 26px" data-act="vote-no">✕ Reject</button>
      </div>`;
  } else {
    controls = `<p class="center small" style="margin-top:14px;color:${iVotedYes ? 'var(--green)' : 'var(--accent)'}">
        You voted <b>${iVotedYes ? 'Agree' : 'Reject'}</b>. Waiting for the others…
      </p>`;
  }
  return `
    <div class="card vote-card">
      <div class="between">
        <div class="vote-title">🗳️ Vote — Advance to Round ${S.round + 1} of ${MAX_ROUNDS}</div>
        <button class="btn sm blue" data-act="show-vote-modal">Open Vote</button>
      </div>
      <p class="muted small" style="margin-top:0">
        Called by <b>${esc(initiatorName)}</b> · <b>60%</b> auto-advances · <b>50–59%</b> spins the wheel.
      </p>
      <div class="vote-countdown-banner">
        ⏱️ Auto-accept in <b class="vote-countdown-num">${Math.max(0, voteAutoAcceptSecondsLeft)}</b>s
      </div>
      <div class="progress-bar">
        <div class="progress-fill" style="width:${pct}%;background:linear-gradient(90deg,var(--accent),var(--gold),var(--green))"></div>
        <div class="progress-marker" style="left:50%"></div>
        <div class="progress-marker" style="left:60%"></div>
      </div>
      <p class="small" style="color:${predColor};font-weight:700;margin:4px 0 0">${esc(prediction)}</p>
      <div class="vote-group-label" style="color:var(--green)">✓ Agreed (${yesIds.length})</div>
      <div class="chips" style="margin-top:4px">
        ${yesIds.length ? yesIds.map(id => `<span class="chip vote-yes">${esc(nameOf(id))}</span>`).join('') : '<span class="muted small">—</span>'}
      </div>
      <div class="vote-group-label" style="color:var(--accent)">✕ Rejected (${noIds.length})</div>
      <div class="chips" style="margin-top:4px">
        ${noIds.length ? noIds.map(id => `<span class="chip vote-no">${esc(nameOf(id))}</span>`).join('') : '<span class="muted small">—</span>'}
      </div>
      <div class="vote-group-label" style="color:var(--muted)">… Waiting (${pending.length})</div>
      <div class="chips" style="margin-top:4px">
        ${pending.length ? pending.map(id => `<span class="chip vote-pending">${esc(nameOf(id))}</span>`).join('') : '<span class="muted small">—</span>'}
      </div>
      <div class="vote-group-label" style="color:var(--blue)">🔬 Abstains</div>
      <div class="chips" style="margin-top:4px">
        <span class="chip vote-abstain">${esc(fsP ? fsP.name : 'Forensic Scientist')} (FS)</span>
      </div>
      ${controls}
    </div>`;
}

function renderInvestigate(){
  const meP = byId(me.id);
  const murderer = byId(S.murdererId);
  const fsP = byId(S.fsId);
  const isFS = me.id === S.fsId;
  const isMurderer = me.id === S.murdererId;
  const isAccomplice = me.id === S.accompliceId;
  const knowsSolution = isFS || isMurderer || isAccomplice;
  const isHost = room.hostId === me.id;
  const unplaced = toArr(S.tiles).filter(t => t.bullet === null || t.bullet === undefined).length;
  const hasPendingChoice = !!S.pendingChoices;
  const hasPendingTile = !!S.pendingTile;
  const roundDone = unplaced === 0 && !hasPendingChoice && !hasPendingTile;
  const fsIsBot = fsP && fsP.isBot;

  let solPanel = '';
  if (knowsSolution && S.solution) {
    solPanel = `
      <div class="solution">
        <div class="lbl">🔒 Confidential — The Solution</div>
        <div class="val">${esc(murderer ? murderer.name : '?')} is the Murderer</div>
        <div class="row">
          <span class="chip means sel">${esc(S.solution.means)}</span>
          <span class="chip clue sel">${esc(S.solution.clue)}</span>
        </div>
      </div>`;
  }

  let pendingHtml = '';
  if (hasPendingChoice) {
    const choices = toArr(S.pendingChoices);
    if (isFS && !S.vote) {
      pendingHtml = `
        <div class="pending-card">
          <div class="pending-title">✨ Choose 1 of ${choices.length} New Scene Tiles</div>
          <p class="muted small" style="margin:6px 0 0">Only you see these options. Pick the tile you want to bring into play.</p>
          <div class="choice-grid">
            ${choices.map(c => `
              <div class="choice-tile" data-act="pick-candidate" data-id="${esc(c.id)}">
                <div class="ct-name">${esc(c.name)}</div>
                <div class="opts">
                  ${toArr(c.options).map(o => `<span class="opt">${esc(o)}</span>`).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        </div>`;
    } else {
      pendingHtml = `
        <div class="pending-card">
          <div class="pending-title">✨ The Forensic Scientist is choosing…</div>
          <p class="muted small" style="margin:6px 0 0">They are picking 1 of ${choices.length} new Scene tiles.</p>
        </div>`;
    }
  } else if (hasPendingTile) {
    const pt = S.pendingTile;
    const canAct = isFS && !S.vote;
    pendingHtml = `
      <div class="pending-card">
        <div class="row between">
          <div>
            <div class="pending-title">✨ New Scene Tile Chosen</div>
            <div class="pending-name">${esc(pt.name)}</div>
          </div>
          ${canAct ? `<button class="btn gold" data-act="discard-pending">🗑️ Discard &amp; Keep Current Board</button>` : ''}
        </div>
        <div class="opts" style="margin-top:8px">
          ${toArr(pt.options).map(o => `<span class="opt">${esc(o)}</span>`).join('')}
        </div>
        ${canAct ? `
          <p class="muted small" style="margin:10px 0 0">
            Tap any tile below to <b>replace it</b> with this new SOC, or discard to keep your current board.
          </p>
        ` : `
          <p class="muted small" style="margin:10px 0 0">
            ${fsIsBot ? '🤖 The bot Forensic Scientist is deciding…' : 'The Forensic Scientist is deciding whether to swap this into the board…'}
          </p>
        `}
      </div>`;
  }

  const tilesHtml = toArr(S.tiles).map((t, ti) => {
    const replaceable = !!(hasPendingTile && isFS && !S.vote);
    const clickable = isFS && !hasPendingChoice && !hasPendingTile && !S.vote;
    const tapHint = replaceable ? '<span class="tap-hint">📌 Tap to swap</span>' : '';
    return `
    <div class="tile ${replaceable ? 'replaceable' : ''}"
         ${replaceable ? `data-act="replace-with-pending" data-i="${ti}"` : ''}>
      <div class="tile-name">${esc(t.name)}${tapHint}</div>
      <div class="opts ${clickable ? 'clickable' : ''}">
        ${toArr(t.options).map((o, oi) => `
          <span class="opt ${t.bullet === oi ? 'marked' : ''}"
                ${clickable ? `data-act="place" data-t="${ti}" data-o="${oi}"` : ''}>${esc(o)}</span>`).join('')}
      </div>
    </div>`;
  }).join('');

  const allPlayersArr = toArr(S.players);

  const sortedPlayers = allPlayersArr.slice().sort((a, b) => {
    const aFS = String(a.id) === String(S.fsId) ? 1 : 0;
    const bFS = String(b.id) === String(S.fsId) ? 1 : 0;
    return aFS - bFS;
  });

  const viewerRole = meP ? meP.role : 'investigator';
  /* Inline hands are disabled — every player must open the evidence
     folder to view a hand. Keeps the card grid clean. */
  const showHands = false;

  const playersHtml = sortedPlayers.map(p => {
    const isFSRow = String(p.id) === String(S.fsId);
    const isMe    = String(p.id) === String(me.id);

    const badgeClickable = isMe && p.badge && !isFSRow && !S.vote &&
                           !hasPendingChoice && !hasPendingTile;

    let subText, subClass;
    if (isFSRow) {
      subText  = 'Forensic Scientist';
      subClass = 'fs';
    } else if (p.isBot) {
      subText  = 'AI Player';
      subClass = 'bot';
    } else if (p.badge) {
      subText  = 'Badge Ready';
      subClass = 'badge-ok';
    } else {
      subText  = 'No Badge';
      subClass = 'badge-out';
    }

    const folderIcon = `
      <svg class="pcard-icon" viewBox="0 0 44 36"
           xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M4 9 L15 9 L17 5.5 L40 5.5 L40 11 L4 11 Z"
              fill="#4a9eff" stroke="#111" stroke-width="2.2"
              stroke-linejoin="round"/>
        <path d="M2 11 L42 11 L42 33 L2 33 Z"
              fill="#f5b942" stroke="#111" stroke-width="2.2"
              stroke-linejoin="round"/>
      </svg>`;

    const avatarUrl = avatarForPlayer(p, allPlayersArr);
    const avatarHtml = avatarUrl
      ? `<div class="pcard-avatar-badge">
           <img src="${escAttr(avatarUrl)}" alt=""
                draggable="false"
                onerror="this.parentNode.style.display='none';">
         </div>`
      : '';

    let badgeHtml = '';
    if (!isFSRow) {
      const badgeClass = p.badge ? '' : 'spent';
      badgeHtml = `
        <svg class="pcard-badge ${badgeClass}" viewBox="0 0 36 48"
             xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path d="M10 26 L7 46 L18 40 L29 46 L26 26 Z"
                fill="#b91c1c" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/>
          <circle cx="18" cy="16" r="13" fill="#f5b942" stroke="#111" stroke-width="1.6"/>
          <circle cx="18" cy="16" r="9" fill="#e8b64c" stroke="#8a6a20" stroke-width="1"/>
          <polygon points="18,8 19.9,13.7 26,13.7 21,17.2 22.9,22.9 18,19.4 13.1,22.9 15,17.2 10,13.7 16.1,13.7"
                   fill="#8a6a20"/>
        </svg>`;
    }

    const roleTag = getRoleTagFor(p, viewerRole, me.id, S.fsId, S.witnessPair);
    const roleTagHtml = roleTag
      ? `<div class="pcard-role-tag ${roleTag.cls}">${esc(roleTag.label)}${roleTag.you ? ' (YOU)' : ''}</div>`
      : '';

    /* inline hand removed — the player must click the card to open the
       evidence folder to view that player's means and clues */
    const handHtml = '';
    const hasInlineHand = false;

    const tailHtml = badgeClickable
      ? `<button class="pcard-badge-action" data-act="open-accuse"
                type="button">🎖️ Accuse</button>`
      : `<div class="pcard-sub ${subClass}">${esc(subText)}</div>`;

    return `
    <div class="pcard ${isMe ? 'me' : ''} ${isFSRow ? 'fs' : ''}"
         data-player-id="${esc(p.id)}">
      ${roleTagHtml}
      ${avatarHtml}
      ${badgeHtml}
      <div class="pcard-tab">Evidence</div>
      ${folderIcon}
      <div class="pcard-name">${p.isBot ? '🤖 ' : ''}${esc(p.name)}</div>
      ${tailHtml}
      ${handHtml}
    </div>`;
  }).join('');

  let banner = '';
  if (hasPendingChoice) {
    banner = `<div class="banner" style="border-color:var(--gold)">✨ <b>Round ${S.round}:</b> The FS is choosing 1 of ${toArr(S.pendingChoices).length} new Scene tiles…</div>`;
  } else if (hasPendingTile) {
    banner = `<div class="banner" style="border-color:var(--gold)">✨ <b>Round ${S.round}:</b> A new SOC — <b>${esc(S.pendingTile.name)}</b>. ${isFS ? 'Swap it into your board or discard it.' : 'Waiting for the Forensic Scientist.'}</div>`;
  } else if (S.vote) {
    banner = `<div class="banner blue">🗳️ <b>Vote in progress</b> — 60% agreement auto-advances; 50–59% spins the wheel.</div>`;
  } else if (unplaced > 0) {
    banner = `<div class="banner blue">🔬 ${isFS
      ? `Place <b>${unplaced}</b> more bullet${unplaced > 1 ? 's' : ''}.`
      : `Waiting for ${fsIsBot ? '🤖 the bot Forensic Scientist' : 'the Forensic Scientist'} to place <b>${unplaced}</b> bullet${unplaced > 1 ? 's' : ''}…`}</div>`;
  } else {
    banner = `<div class="banner green">✅ Round ${S.round} evidence is set. Discuss, then accuse${S.round < MAX_ROUNDS && !S.vote ? ' — or anyone can call a vote to advance.' : (S.round >= MAX_ROUNDS ? ' — this is the final round.' : '.')}</div>`;
  }

  const canCallVote = roundDone && S.round < MAX_ROUNDS && !S.vote;
  const canEnd = roundDone && S.round >= MAX_ROUNDS && isHost;
  const tileCount = toArr(S.tiles).length;
  const playerCount = toArr(S.players).length;

  const headerHtml = `
    <div class="header">
      <div class="between">
        <div class="row" style="gap:8px">
          <span class="pill red">Round ${S.round} / ${MAX_ROUNDS}</span>
          <span class="pill">🧩 ${tileCount} / ${MAX_TILES} SOC</span>
          <span class="pill">🎮 ${esc(me.roomId)}</span>
        </div>
        <div class="row" style="gap:8px">
          <button class="btn sm ghost" data-act="show-role">👤 My Role</button>
          <button class="btn sm ghost" data-act="leave-room">✕</button>
        </div>
      </div>
    </div>`;

  const tabsHtml = `
    <button class="swipe-tab ${currentSwipePage === 0 ? 'active' : ''}"
            data-act="swipe-to" data-i="0">
      📌 Scene of Crime
      <span class="count">${tileCount}</span>
    </button>
    <button class="swipe-tab ${currentSwipePage === 1 ? 'active' : ''}"
            data-act="swipe-to" data-i="1">
      🔎 Suspects &amp; Evidence
      <span class="count">${playerCount}</span>
    </button>`;

  const actionsHtml = `
    <div class="row" style="margin-top:14px;justify-content:center">
      ${canCallVote ? `<button class="btn blue" data-act="start-vote">🗳️ Call Vote to Advance to Round ${S.round + 1}</button>` : ''}
      ${canEnd ? `<button class="btn primary" data-act="end-unsolved">⏹ End Game — Nobody Solved It</button>` : ''}
    </div>
    <div class="muted small center" style="margin-top:10px">
      Swipe or tap the tabs above. Tap your 🎖️ Badge to accuse. Anyone can call a vote.
    </div>`;

  const voteHtml = S.vote ? renderVotePanel() : '';
  const chatListHtml = renderChatListOnly();

  const shellExists = document.getElementById('investigate-shell');

  if (!shellExists) {
    clearRegionCache();
    app.innerHTML = `
      <div id="investigate-shell">
        <div id="region-header">${headerHtml}</div>
        <div class="wrap" style="padding-top:0">
          <div id="region-sol">${solPanel}</div>
          <div id="region-banner">${banner}</div>
          <div id="region-pending">${pendingHtml}</div>
          <div id="region-vote">${voteHtml}</div>
          <div class="swipe-tabs" id="region-tabs">${tabsHtml}</div>
          <div class="swipe-container" id="swipe-container">
            <div class="swipe-page scene-page">
              <div class="tiles" id="region-tiles">${tilesHtml}</div>
            </div>
            <div class="swipe-page players-page">
              <div class="players" id="region-players">${playersHtml}</div>
            </div>
          </div>
          <div class="swipe-dots" id="region-dots">
            <span class="dot"></span>
            <span class="dot"></span>
          </div>
          <div id="region-actions">${actionsHtml}</div>
          <div class="card chat-card">
            <div class="muted small" style="letter-spacing:1.2px;text-transform:uppercase;font-weight:700;margin-bottom:6px">
              📣 Table Talk
            </div>
            <div class="chat-list" id="region-chat-list">${chatListHtml}</div>
            <div class="chat-input-row">
              <input id="chat-input" class="nameinput" maxlength="120"
                     placeholder="Say something to the table…"
                     value="${esc(chatDraft)}" autocomplete="off">
              <button class="btn blue" data-act="send-chat">Send</button>
            </div>
          </div>
        </div>
      </div>`;

    regionCache['region-header']    = headerHtml;
    regionCache['region-sol']       = solPanel;
    regionCache['region-banner']    = banner;
    regionCache['region-pending']   = pendingHtml;
    regionCache['region-vote']      = voteHtml;
    regionCache['region-tabs']      = tabsHtml;
    regionCache['region-tiles']     = tilesHtml;
    regionCache['region-players']   = playersHtml;
    regionCache['region-actions']   = actionsHtml;
    regionCache['region-chat-list'] = chatListHtml;

    const container = document.getElementById('swipe-container');
    if (container) {
      const w = container.clientWidth || 0;
      if (w > 0) {
        const prev = container.style.scrollBehavior;
        container.style.scrollBehavior = 'auto';
        container.scrollLeft = currentSwipePage * w;
        container.style.scrollBehavior = prev;
      }
    }

    attachSwipeListener();
  } else {
    setRegion('region-header',    headerHtml);
    setRegion('region-sol',       solPanel);
    setRegion('region-banner',    banner);
    setRegion('region-pending',   pendingHtml);
    setRegion('region-vote',      voteHtml);
    setRegion('region-tabs',      tabsHtml);
    setRegion('region-tiles',     tilesHtml);
    setRegion('region-players',   playersHtml);
    setRegion('region-actions',   actionsHtml);
    setRegion('region-chat-list', chatListHtml);
  }

  updateSwipeTabs();
  wireChatInput();
  updateModals();
}

/* ============================================================
   WITNESS GUESS
   ============================================================ */
function renderWitnessGuess(){
  const murderer = byId(S.murdererId);
  const isMurderer = String(me.id) === String(S.murdererId);
  const isAccomplice = String(me.id) === String(S.accompliceId);
  const isBot = murderer && murderer.isBot;
  const candidates = toArr(S.players).filter(p =>
    String(p.id) !== String(S.murdererId) &&
    String(p.id) !== String(S.fsId)
  );

  const shellOpen = `
  <div class="menu-shell role-screen-shell">
    <video class="menu-video" autoplay muted loop playsinline preload="auto" aria-hidden="true">
      <source src="misc/mainmenu.mp4" type="video/mp4">
    </video>

    <canvas class="menu-static-canvas" id="menu-static-canvas" aria-hidden="true"></canvas>
    <div class="menu-scanlines" aria-hidden="true"></div>
    <div class="menu-vignette"  aria-hidden="true"></div>

    <div class="menu-content">
      <div class="role-screen-grid">`;

  const shellClose = `
      </div>
    </div>
  </div>`;

  if (isMurderer) {
    app.innerHTML = shellOpen + `
      <div class="card center role-screen-panel" style="border-color:rgba(160,107,232,.4)">
        <div class="result-icon">👁️</div>
        <h1 style="color:var(--purple)">The Crime Is Solved…</h1>
        <p class="muted">But before the case closes, you get one final guess.</p>
      </div>
      <div class="card role-screen-panel">
        <h2 class="center" style="color:#d3b8ff">🔪 Who is the Witness?</h2>
        <div class="chips" style="justify-content:center;margin-top:14px">
          ${candidates.map(p => `
            <span class="chip" style="cursor:pointer;padding:10px 16px;font-size:.9rem;
              background:rgba(160,107,232,.14);border-color:rgba(160,107,232,.5);color:#d3b8ff"
              data-act="witness-guess" data-id="${esc(p.id)}">${esc(p.name)}</span>`).join('')}
        </div>
        <p class="muted small center" style="margin-top:16px">
          Guess correctly and you escape anyway. Guess wrong and the Investigators win.
        </p>
      </div>
      ${renderMurdererChatBlock()}
      ${renderChatterBlock(true)}
    ` + shellClose;
    wireChatInput(); updateModals(); initMenuStatic();
    return;
  }

  if (isAccomplice) {
    app.innerHTML = shellOpen + `
      <div class="card center role-screen-panel" style="border-color:rgba(160,107,232,.4)">
        <div class="result-icon">👁️</div>
        <h1 style="color:var(--purple)">The Crime Is Solved…</h1>
        <p class="muted">The Murderer gets one final guess at who the Witness is.</p>
      </div>
      <div class="card role-screen-panel">
        <div class="row between" style="margin-bottom:10px">
          <h2 style="margin:0;color:#d3b8ff">🔪 Who is the Witness?</h2>
          <span class="pill gold" style="font-size:.62rem">👀 WATCHING</span>
        </div>
        <p class="muted small" style="margin:0 0 10px">
          Only <b>${esc(murderer ? murderer.name : 'the murderer')}</b> can pick. These are the same options they're seeing.
        </p>
        <div class="chips" style="justify-content:center;margin-top:14px">
          ${candidates.map(p => `
            <span class="chip" style="cursor:default;padding:10px 16px;font-size:.9rem;
              background:rgba(160,107,232,.08);border-color:rgba(160,107,232,.35);color:#b8a0ff;
              pointer-events:none;opacity:.85">${esc(p.name)}</span>`).join('')}
        </div>
        <p class="muted small center" style="margin-top:16px">
          ⏳ Waiting for <b>${esc(murderer ? murderer.name : 'the murderer')}</b> to decide…
        </p>
      </div>
      ${renderMurdererChatBlock()}
      ${renderChatterBlock(true)}
    ` + shellClose;
    wireChatInput(); updateModals(); initMenuStatic();
    return;
  }

  app.innerHTML = shellOpen + `
    <div class="card center role-screen-panel" style="border-color:rgba(160,107,232,.4)">
      <div class="result-icon">👁️</div>
      <h1 style="color:var(--purple)">The Crime Is Solved…</h1>
      <p class="muted">But the Murderer gets one final guess at who the Witness is.</p>
      <p class="muted small" style="margin-top:10px">
        ⏳ Waiting for the murderer to decide…
        ${isBot ? `<br><span style="color:#8cc4ff">🤖 Someone is thinking…</span>` : ''}
      </p>
    </div>
    ${renderChatterBlock(true)}
  ` + shellClose;
  wireChatInput(); updateModals(); initMenuStatic();
}

/* ============================================================
   RESULT
   ============================================================ */
function renderResult(){
  const r = S.result || { winner: 'murderer', title: 'Game Over', reason: '' };
  const murderer = byId(S.murdererId);
  const accomplice = S.accompliceId ? byId(S.accompliceId) : null;
  const witness = S.witnessId ? byId(S.witnessId) : null;
  const fsP = byId(S.fsId);
  const isHost = room.hostId === me.id;
  const imMurderer = me.id === S.murdererId;
  const imAccomplice = me.id === S.accompliceId;
  const iWon = (r.winner === 'investigators')
    ? !(imMurderer || imAccomplice)
    : (imMurderer || imAccomplice);
  const icon = r.winner === 'investigators' ? '🏆' : '🔪';
  const color = r.winner === 'investigators' ? 'var(--green)' : 'var(--accent)';

  app.innerHTML = `
  <div class="menu-shell role-screen-shell">
    <video class="menu-video" autoplay muted loop playsinline preload="auto" aria-hidden="true">
      <source src="misc/mainmenu.mp4" type="video/mp4">
    </video>

    <canvas class="menu-static-canvas" id="menu-static-canvas" aria-hidden="true"></canvas>
    <div class="menu-scanlines" aria-hidden="true"></div>
    <div class="menu-vignette"  aria-hidden="true"></div>

    <div class="menu-content">
      <div class="role-screen-grid">

        <div class="card center role-screen-panel" style="border-color:${color}">
          <div class="result-icon">${icon}</div>
          <h1 style="color:${color}">${esc(r.title)}</h1>
          <p class="muted">${esc(r.reason)}</p>
          ${iWon
            ? '<div style="margin-top:10px"><span class="pill green">🎉 You Won!</span></div>'
            : '<div style="margin-top:10px"><span class="pill red">You Lost</span></div>'}
        </div>

        <div class="card role-screen-panel">
          <h3>The Truth</h3>
          <div class="row" style="margin-bottom:12px">
            <span class="pill red">🔪 Murderer: ${esc(murderer ? murderer.name : '?')}</span>
            ${accomplice ? `<span class="pill gold">🤝 Accomplice: ${esc(accomplice.name)}</span>` : ''}
            ${witness ? `<span class="pill purple">👁️ Witness: ${esc(witness.name)}</span>` : ''}
            <span class="pill blue">🔬 FS: ${esc(fsP ? fsP.name : '?')}</span>
          </div>
          <h3>Solution</h3>
          <div class="chips">
            <span class="chip means sel">${esc(S.solution.means)}</span>
            <span class="chip clue sel">${esc(S.solution.clue)}</span>
          </div>
        </div>

        <div class="card role-screen-panel">
          <h3>Final Scene Tiles (${toArr(S.tiles).length})</h3>
          <div class="tiles" style="grid-template-columns:repeat(auto-fill,minmax(140px,1fr))">
            ${toArr(S.tiles).map(t => `
              <div class="tile">
                <div class="tile-name">${esc(t.name)}</div>
                <div class="opts">
                  ${toArr(t.options).map((o, oi) => `<span class="opt ${t.bullet === oi ? 'marked' : ''}">${esc(o)}</span>`).join('')}
                </div>
              </div>`).join('')}
          </div>
        </div>

        ${isHost ? `<button class="btn primary role-screen-action" style="width:100%;padding:15px" data-act="new-game">🔁 New Game (Same Players)</button>` : ''}
        <button class="btn ghost role-screen-action" style="width:100%" data-act="leave-room">Leave Room</button>
        ${renderChatterBlock(true)}

      </div>
    </div>
  </div>`;
  wireChatInput();
  updateModals();
  initMenuStatic();
}

function swipeTo(index){
  const container = document.getElementById('swipe-container');
  if (!container) return;
  currentSwipePage = index;
  const w = container.clientWidth;
  container.scrollTo({ left: index * w, behavior: 'smooth' });
  updateSwipeTabs();
}
function updateSwipeTabs(){
  document.querySelectorAll('.swipe-tab').forEach((t, i) => {
    t.classList.toggle('active', i === currentSwipePage);
  });
  document.querySelectorAll('.swipe-dots .dot').forEach((d, i) => {
    d.classList.toggle('active', i === currentSwipePage);
  });
}
window.addEventListener('resize', () => {
  const container = document.getElementById('swipe-container');
  if (!container) return;
  const w = container.clientWidth;
  if (w > 0) container.scrollLeft = currentSwipePage * w;
});