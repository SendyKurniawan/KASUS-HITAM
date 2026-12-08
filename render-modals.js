/* ============================================================
   RENDER — modals (vote, role, accuse) + chatter helpers
   ============================================================ */

/* ---------- Chat list wrappers (delegate to shared helper) ---------- */
function renderChatListOnly(){
  return renderChatList(S?.chatter, {
    emptyText: 'No messages yet.',
    mineClass: 'mine'
  });
}
function renderMurdererChatListOnly(){
  return renderChatList(S?.murdererChat, {
    emptyText: 'No messages yet — start the plan.',
    mineClass: 'mine'
  });
}

/* ---------- Vote modal ---------- */
function renderVoteModal(){
  if (!S || !S.vote) { modalRoot.innerHTML = ''; return; }
  const isFS = String(me.id) === String(S.fsId);
  const t = computeVoteTally(S.vote, S.players, S.fsId);
  if (!t) { modalRoot.innerHTML = ''; return; }

  const myId = String(me.id);
  const iVotedYes = t.yesIds.includes(myId);
  const iVotedNo  = t.noIds.includes(myId);
  const iVoted    = iVotedYes || iVotedNo;
  const initiatorName = S.vote.initiatorName || 'A player';

  let controls = '';
  if (isFS) {
    controls = `
      <div style="padding:16px;background:rgba(74,158,255,.1);border:1px solid var(--blue);
                  border-radius:12px;text-align:center;margin-top:14px">
        <div style="font-size:2.2rem">🔬</div>
        <div style="font-weight:800;color:var(--blue);margin-top:6px;font-size:1.05rem">You Abstain</div>
        <p class="muted small" style="margin:6px 0 0">The Forensic Scientist does not vote on round advances.</p>
      </div>`;
  } else if (!iVoted) {
    controls = `
      <div class="row" style="margin-top:18px;justify-content:center;gap:12px">
        <button class="btn green" style="padding:16px 38px;font-size:1.1rem" data-act="vote-yes">✓ Agree</button>
        <button class="btn primary" style="padding:16px 38px;font-size:1.1rem" data-act="vote-no">✕ Reject</button>
      </div>`;
  } else {
    controls = `
      <div style="padding:14px;border-radius:12px;text-align:center;margin-top:14px;
                  background:${iVotedYes ? 'rgba(63,191,127,.12)' : 'rgba(224,72,58,.12)'};
                  border:1px solid ${iVotedYes ? 'var(--green)' : 'var(--accent)'}">
        <div style="font-weight:800;color:${iVotedYes ? 'var(--green)' : 'var(--accent)'};font-size:1.05rem">
          You voted ${iVotedYes ? '✓ Agree' : '✕ Reject'}
        </div>
        <p class="muted small" style="margin:6px 0 0">Waiting for the others…</p>
      </div>`;
  }

  const animClass = voteAnimPlayed ? '' : 'vote-anim';
  const modalClasses = `modal vote-popup-modal ${animClass}`.trim();
  voteAnimPlayed = true;

  modalRoot.innerHTML = `
  <div class="overlay" data-act="vote-backdrop">
    <div class="${modalClasses}" style="max-width:520px">
      <div class="vote-popup-icon">🗳️</div>
      <h2 class="center" style="color:var(--blue);margin:4px 0 6px">
        Vote — Advance to Round ${S.round + 1} of ${MAX_ROUNDS}
      </h2>
      <p class="muted small center" style="margin:0 0 12px">
        Called by <b>${esc(initiatorName)}</b> · <b>60%</b> auto-advances. <b>50–59%</b> spins the wheel (50/50).
      </p>
      <div style="text-align:center">
        <div class="vote-countdown-banner">
          ⏱️ Auto-accept in <b class="vote-countdown-num">${Math.max(0, voteAutoAcceptSecondsLeft)}</b>s
        </div>
      </div>
      <div class="progress-bar">
        <div class="progress-fill" style="width:${t.pct}%;background:linear-gradient(90deg,var(--accent),var(--gold),var(--green))"></div>
        <div class="progress-marker" style="left:50%"></div>
        <div class="progress-marker" style="left:60%"></div>
      </div>
      <div class="row between" style="font-size:.7rem;color:var(--muted);margin-bottom:10px">
        <span>0%</span><span>50% (wheel)</span><span>60% (auto)</span>
      </div>
      <div class="row" style="justify-content:center;gap:10px;margin:10px 0 4px">
        <span class="pill green">✓ ${t.yes} Yes</span>
        <span class="pill red">✕ ${t.noIds.length} No</span>
        <span class="pill">… ${t.pending.length} Waiting</span>
      </div>
      <div class="vote-group-label" style="color:var(--muted);margin-top:14px">Waiting on</div>
      <div class="chips" style="margin-top:4px">
        ${t.pending.length
          ? t.pending.map(id => `<span class="chip vote-pending">${esc(t.nameOf(id))}</span>`).join('')
          : '<span class="muted small">—</span>'}
      </div>
      ${controls}
      <div class="row" style="margin-top:16px;justify-content:center">
        <button class="btn ghost sm" data-act="close-vote-modal">Minimize</button>
      </div>
    </div>
  </div>`;
}

/* ============================================================
   CHAT — public + private
   ============================================================ */

function renderChatterBlock(compact){
  const listHtml = renderChatListOnly();
  return `
    <div class="card chat-card">
      <div class="muted small" style="letter-spacing:1.2px;text-transform:uppercase;font-weight:700;margin-bottom:6px">
        📣 Table Talk
      </div>
      <div class="chat-list" id="chat-list">${listHtml}</div>
      <div class="chat-input-row">
        <input id="chat-input" class="nameinput" maxlength="120"
               placeholder="Say something to the table…"
               value="${esc(chatDraft)}" autocomplete="off">
        <button class="btn blue" data-act="send-chat">Send</button>
      </div>
    </div>`;
}

function renderMurdererChatBlock(){
  const listHtml = renderMurdererChatListOnly();
  return `
    <div class="card chat-card murderer-chat-card">
      <div class="murderer-chat-header">
        <span>🤝 Accomplice Channel</span>
        <span class="murderer-chat-badge">PRIVATE</span>
      </div>
      <p class="muted small" style="margin:0 0 8px">
        Only the Murderer and the Accomplice see this. Coordinate in secret — no one else can read it.
      </p>
      <div class="chat-list" id="murderer-chat-list">${listHtml}</div>
      <div class="chat-input-row">
        <input id="murderer-chat-input" class="nameinput" maxlength="120"
               placeholder="Whisper to your accomplice…"
               value="${esc(murdererChatDraft)}" autocomplete="off">
        <button class="btn gold" data-act="send-murderer-chat">Send</button>
      </div>
    </div>`;
}

function wireChatInput(){
  const input = document.getElementById('chat-input');
  if (input) {
    input.onkeydown = (e) => {
      if (e.key === 'Enter') { e.preventDefault(); sendChatFromInput(); }
    };
  }
  const input2 = document.getElementById('murderer-chat-input');
  if (input2) {
    input2.onkeydown = (e) => {
      if (e.key === 'Enter') { e.preventDefault(); sendMurdererChatFromInput(); }
    };
  }
  const input3 = document.getElementById('accuse-chat-input');
  if (input3) {
    input3.onkeydown = (e) => {
      if (e.key === 'Enter') { e.preventDefault(); sendAccuseChatFromInput(); }
    };
  }
  const list = document.getElementById('chat-list')
            || document.getElementById('region-chat-list');
  if (list) list.scrollTop = list.scrollHeight;
  const list2 = document.getElementById('murderer-chat-list');
  if (list2) list2.scrollTop = list2.scrollHeight;
  const list3 = document.getElementById('accuse-chat-list');
  if (list3) list3.scrollTop = list3.scrollHeight;
}

async function sendChatFromInput(){
  if (gamePaused) return;
  const input = document.getElementById('chat-input');
  if (!input) return;
  const val = (input.value || '').trim();
  if (!val) return;
  const myName = me.name || 'Anonymous';
  chatDraft = '';
  input.value = '';
  await pushChatter(`💬 ${myName}: ${val}`, { kind: 'player', by: myName, byId: me.id });
}

async function sendMurdererChatFromInput(){
  if (gamePaused) return;
  if (!S) return;
  const meP = byId(me.id);
  if (!meP || (meP.role !== 'murderer' && meP.role !== 'accomplice')) return;
  if (S.phase !== 'setup' && S.phase !== 'witnessGuess') return;
  const input = document.getElementById('murderer-chat-input');
  if (!input) return;
  const val = (input.value || '').trim();
  if (!val) return;
  const myName = me.name || 'Anonymous';
  murdererChatDraft = '';
  input.value = '';
  await pushMurdererChat(`💬 ${myName}: ${val}`, { kind: 'player', by: myName, byId: me.id });
}

/* Table Talk inside the shared accuse popup */
async function sendAccuseChatFromInput(){
  if (gamePaused) return;
  const input = document.getElementById('accuse-chat-input');
  if (!input) return;
  const val = (input.value || '').trim();
  if (!val) return;
  const myName = me.name || 'Anonymous';
  chatDraft = '';
  input.value = '';
  await pushChatter(`💬 ${myName}: ${val}`, { kind: 'player', by: myName, byId: me.id });
}

function renderRoleModal(){
  if (!showRoleModal || !S) { modalRoot.innerHTML = ''; return; }
  const meP = byId(me.id);
  if (!meP) { modalRoot.innerHTML = ''; return; }
  const info = getRoleInfo(meP.role);
  let handHtml = '';
  if (meP.role === 'fs') {
    handHtml = `<p class="muted small">You hold no cards — you only read the Scene tiles. You also abstain from round-advance votes. From Round 3 onward you choose 1 of 3 new SOC tiles each round.</p>`;
  } else {
    handHtml = `
      <h3 style="margin-top:14px">Your Means Cards</h3>
      <div class="chips">${toArr(meP.hand.means).map(c => `<span class="chip means">${esc(c)}</span>`).join('')}</div>
      <h3 style="margin-top:14px">Your Clue Cards</h3>
      <div class="chips">${toArr(meP.hand.clue).map(c => `<span class="chip clue">${esc(c)}</span>`).join('')}</div>`;
  }
  let extraHtml = '';
  if ((meP.role === 'murderer' || meP.role === 'accomplice' || meP.role === 'fs') && S.solution) {
    extraHtml = `
      <div class="solution" style="margin-top:14px">
        <div class="lbl">🔒 The Solution</div>
        <div class="val">${esc(byId(S.murdererId).name)} is the Murderer</div>
        <div class="row">
          <span class="chip means sel">${esc(S.solution.means)}</span>
          <span class="chip clue sel">${esc(S.solution.clue)}</span>
        </div>
      </div>`;
  }
  modalRoot.innerHTML = `
  <div class="overlay" data-act="close-role-backdrop">
    <div class="modal">
      <div class="center">
        <div style="font-size:3rem">${info.icon}</div>
        <div class="role-name" style="color:${info.color}">${info.name}</div>
        <p class="role-desc">${info.desc}</p>
      </div>
      ${handHtml}
      ${extraHtml}
      <button class="btn primary" style="width:100%;margin-top:18px" data-act="close-role">Close</button>
    </div>
  </div>`;
}

/* ============================================================
   ACCUSE MODAL (POPUP 1 — SHARED)
   ============================================================ */

function buildAccuseFormHtml(a){
  const target = a.targetId ? byId(a.targetId) : null;
  const ready  = !!(a.targetId && a.clue && a.means);

  const suspects = toArr(S.players)
    .filter(p => String(p.id) !== String(S.fsId))
    .filter(p => String(p.id) !== String(me.id));

  const accuseCardHtml = (name, kind, isSelected) => {
    const imageMap = kind === 'means' ? (window.CARD_IMAGES || {}) : (window.CLUE_IMAGES || {});
    const imgSrc   = imageMap[name] || null;
    const selCls   = isSelected ? 'selected' : '';
    const kindCls  = kind === 'means' ? 'means' : 'clue';
    return `
      <button type="button" class="accuse-card ${kindCls} ${selCls}"
              data-act="acc-${kind}" data-v="${escAttr(name)}"
              title="${escAttr(name)}">
        <div class="accuse-card-img">
          ${imgSrc
            ? `<img src="${escAttr(imgSrc)}" alt="${escAttr(name)}" draggable="false"
                    onerror="this.style.display='none';this.parentNode.classList.add('missing');">`
            : ''}
          <div class="accuse-card-noimg">${esc(name)}</div>
        </div>
        <div class="accuse-card-label">${esc(name)}</div>
      </button>`;
  };

  return `
    <h3 style="margin-top:0">1 · Who is the murderer?</h3>
    <div class="chips" style="margin-bottom:12px">
      ${suspects.map(p => `
        <span class="chip ${a.targetId === p.id ? 'sel' : ''}"
              style="cursor:pointer;
                     background:${a.targetId === p.id ? '#fff' : 'rgba(255,255,255,.06)'};
                     color:${a.targetId === p.id ? '#111' : '#cfd7e4'};
                     border-color:#39445a"
              data-act="acc-target" data-id="${esc(p.id)}">${esc(p.name)}</span>`).join('')}
    </div>

    ${target ? `
      <h3>2 · Which Means of Murder?</h3>
      <div class="accuse-card-grid">
        ${toArr(target.hand.means).map(c => accuseCardHtml(c, 'means', a.means === c)).join('')}
      </div>

      <h3 style="margin-top:14px">3 · Which Clue (Key Evidence)?</h3>
      <div class="accuse-card-grid">
        ${toArr(target.hand.clue).map(c => accuseCardHtml(c, 'clue', a.clue === c)).join('')}
      </div>
    ` : `
      <div class="muted small" style="margin:8px 0;padding:12px;
                  border:1px dashed var(--line);border-radius:8px;text-align:center">
        Select a suspect to see their means and clues.
      </div>
    `}

    <div class="row" style="margin-top:14px;justify-content:flex-end;gap:8px">
      <button class="btn ghost" data-act="close-accuse">Cancel</button>
      <button class="btn primary" data-act="confirm-accuse" ${ready ? '' : 'disabled'}>
        ${ready ? '⚖️ Review Accusation' : 'Complete all 3 steps'}
      </button>
    </div>`;
}

function renderAccuseModal(){
  if (!S || !S.accuseSession) { modalRoot.innerHTML = ''; return; }

  const session   = S.accuseSession;
  const accuserId = String(session.accuserId);
  const accuser   = byId(accuserId);
  const imAccuser = accuserId === String(me.id);

  if (imAccuser && !accuseDraft) {
    accuseDraft = {
      accuserId: me.id,
      targetId:  session.targetId || null,
      clue:      session.clue     || null,
      means:     session.means    || null
    };
  }

  const chatListHtml = renderChatListOnly();

  let sidePaneHtml;
  if (imAccuser) {
    sidePaneHtml = `<div class="accuse-form-pane" id="accuse-form-region">
      ${buildAccuseFormHtml(accuseDraft)}
    </div>`;
  } else {
    sidePaneHtml = `
      <div class="accuse-form-pane accuse-waiting-pane">
        <div class="accuse-waiting-icon">⚖️</div>
        <div class="accuse-waiting-title">An Accusation Is In Progress</div>
        <p class="muted small center" style="margin:10px 0 0;line-height:1.55">
          <b style="color:var(--gold)">${esc(accuser ? accuser.name : 'A player')}</b>
          is preparing an accusation.<br>
          Use Table Talk to weigh in — the accusation will be revealed when they file it.
        </p>
      </div>`;
  }

  const shell = document.getElementById('accuse-modal-shell');

  if (!shell) {
    modalRoot.innerHTML = `
    <div class="overlay" data-act="close-accuse-backdrop">
      <div class="modal accuse-modal" id="accuse-modal-shell">
        <div class="accuse-modal-head">
          <h2 style="color:var(--accent);margin:0">🔍 Accusation In Progress</h2>
          <p class="muted small" style="margin:4px 0 0">
            ${imAccuser
              ? 'Talk it through in Table Talk, then file your accusation on the right.'
              : 'Table Talk is open while the accusation is being prepared.'}
          </p>
        </div>

        <div class="accuse-layout">
          <div class="accuse-chat-pane">
            <div class="accuse-chat-header">📣 Table Talk — Discuss the Case</div>
            <div class="chat-list" id="accuse-chat-list">${chatListHtml}</div>
            <div class="chat-input-row">
              <input id="accuse-chat-input" class="nameinput" maxlength="120"
                     placeholder="Say something to the table…"
                     value="${esc(chatDraft)}" autocomplete="off">
              <button class="btn blue" data-act="send-accuse-chat">Send</button>
            </div>
          </div>
          ${sidePaneHtml}
        </div>
      </div>
    </div>`;
  } else {
    const chatEl = document.getElementById('accuse-chat-list');
    if (chatEl) chatEl.innerHTML = chatListHtml;
    const formEl = document.getElementById('accuse-form-region');
    if (formEl && imAccuser) {
      formEl.innerHTML = buildAccuseFormHtml(accuseDraft);
    }
  }

  const list = document.getElementById('accuse-chat-list');
  if (list) list.scrollTop = list.scrollHeight;
}

/* ============================================================
   ACCUSE REVIEW POPUP (POPUP 2 — SHARED)
   ============================================================ */
function renderAccuseReviewModal(){
  if (!S || !S.accuseSession) { modalRoot.innerHTML = ''; return; }

  const session   = S.accuseSession;
  const accuserId = String(session.accuserId);
  const accuser   = byId(accuserId);
  const imAccuser = accuserId === String(me.id);

  const target = session.targetId ? byId(session.targetId) : null;
  const allPlayers = toArr(S.players);
  const avatarUrl  = target ? avatarForPlayer(target, allPlayers) : null;

  const meansImg = (window.CARD_IMAGES || {})[session.means] || null;
  const clueImg  = (window.CLUE_IMAGES  || {})[session.clue]  || null;

  const itemCard = (label, name, img, kind) => `
    <div class="accuse-result-item ${kind}">
      <div class="label">${label}</div>
      <div class="thumb">
        ${img
          ? `<img src="${escAttr(img)}" alt="${escAttr(name)}" draggable="false"
                  onerror="this.style.display='none';this.parentNode.classList.add('missing');">`
          : ''}
        <div class="noimg">${esc(name)}</div>
      </div>
      <div class="name">${esc(name)}</div>
    </div>`;

  let actionRow = '';
  if (imAccuser) {
    actionRow = `
      <div class="row" style="margin-top:18px;gap:8px">
        <button class="btn ghost" style="flex:1" data-act="back-to-accuse">← Go Back</button>
        <button class="btn primary" style="flex:2;padding:14px" data-act="finalize-accuse">
          ⚖️ Submit Accusation
        </button>
      </div>`;
  } else {
    actionRow = `
      <div class="accuse-review-waiting">
        ⏳ Waiting for <b>${esc(accuser ? accuser.name : 'the accuser')}</b> to confirm…
      </div>`;
  }

  modalRoot.innerHTML = `
  <div class="overlay" data-act="accuse-review-backdrop">
    <div class="modal accuse-result-modal">
      <div class="vote-popup-icon" style="filter:drop-shadow(0 0 22px rgba(224,72,58,.55))">⚖️</div>
      <h2 class="center" style="color:var(--accent);margin:4px 0 6px">
        ${imAccuser ? 'Confirm Your Accusation' : 'Accusation Declared'}
      </h2>
      <p class="muted small center" style="margin:0 0 16px">
        ${imAccuser
          ? 'Make sure this is right — your badge is spent once you submit.'
          : `<b style="color:var(--gold)">${esc(accuser ? accuser.name : 'A player')}</b> is about to file this accusation…`}
      </p>

      <div class="accuse-result-target">
        ${avatarUrl
          ? `<div class="accuse-avatar-circle">
               <img src="${escAttr(avatarUrl)}" alt="" draggable="false"
                    onerror="this.parentNode.style.display='none';">
             </div>`
          : ''}
        <div class="muted small" style="letter-spacing:2px;text-transform:uppercase;font-weight:800">
          ${imAccuser ? 'You are accusing' : 'Accusing'}
        </div>
        <div class="name">${target ? (target.isBot ? '🤖 ' : '') + esc(target.name) : 'Unknown'}</div>
      </div>

      <div class="accuse-result-row">
        ${itemCard('Means of Murder', session.means, meansImg, 'means')}
        ${itemCard('Clue (Key Evidence)', session.clue, clueImg, 'clue')}
      </div>

      ${actionRow}
    </div>
  </div>`;
}

/* ============================================================
   TILE PICK POPUP — FS chooses 1 of 3 new Scene tiles.
   ============================================================ */
function renderTilePickModal(){
  if (!S || !S.pendingChoices) { modalRoot.innerHTML = ''; return; }
  if (String(me.id) !== String(S.fsId)) { modalRoot.innerHTML = ''; return; }
  if (S.vote) { modalRoot.innerHTML = ''; return; }

  const choices = toArr(S.pendingChoices);
  if (!choices.length) { modalRoot.innerHTML = ''; return; }

  modalRoot.innerHTML = `
  <div class="overlay">
    <div class="modal tile-pick-modal">
      <div class="vote-popup-icon" style="filter:drop-shadow(0 0 22px rgba(232,182,76,.55))">🧩</div>
      <h2 class="center" style="color:var(--gold);margin:4px 0 6px">
        Choose 1 of ${choices.length} New Scene Tiles
      </h2>
      <p class="muted small center" style="margin:0 0 16px">
        Only you see these options. Pick the tile you want to bring into play this round.
      </p>

      <div class="tile-pick-grid">
        ${choices.map(c => `
          <div class="tile-pick-card" data-act="pick-candidate" data-id="${esc(c.id)}">
            <div class="pin"></div>
            <div class="tile-pick-name">${esc(c.name)}</div>
            <div class="opts">
              ${toArr(c.options).map(o => `<span class="opt">${esc(o)}</span>`).join('')}
            </div>
          </div>
        `).join('')}
      </div>

      <p class="muted small center" style="margin-top:16px">
        ⏱️ If the round timer expires before you pick, one will be chosen at random.
      </p>
    </div>
  </div>`;
}