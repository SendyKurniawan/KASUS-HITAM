/* ============================================================
   RENDER — modals (vote, role, accuse) + chatter helpers
   ============================================================ */

function renderVoteModal(){
  if (!S || !S.vote) { modalRoot.innerHTML = ''; return; }
  const isFS = String(me.id) === String(S.fsId);
  const yesIds = voteKeys(S.vote.yes).map(String);
  const noIds = voteKeys(S.vote.no).map(String);
  const myId = String(me.id);
  const iVotedYes = yesIds.includes(myId);
  const iVotedNo = noIds.includes(myId);
  const iVoted = iVotedYes || iVotedNo;
  const voters = toArr(S.players).filter(p => String(p.id) !== String(S.fsId));
  const nameOf = id => {
    const p = toArr(S.players).find(x => String(x.id) === String(id));
    return p ? p.name : id;
  };
  const voterIds = voters.map(p => String(p.id));
  const totalVoters = voterIds.length;
  const yesCount = yesIds.length;
  const pending = voterIds.filter(id => !yesIds.includes(id) && !noIds.includes(id));
  const ratio = totalVoters > 0 ? yesCount / totalVoters : 0;
  const pct = Math.round(ratio * 100);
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
        <div class="progress-fill" style="width:${pct}%;background:linear-gradient(90deg,var(--accent),var(--gold),var(--green))"></div>
        <div class="progress-marker" style="left:50%"></div>
        <div class="progress-marker" style="left:60%"></div>
      </div>
      <div class="row between" style="font-size:.7rem;color:var(--muted);margin-bottom:10px">
        <span>0%</span><span>50% (wheel)</span><span>60% (auto)</span>
      </div>
      <div class="row" style="justify-content:center;gap:10px;margin:10px 0 4px">
        <span class="pill green">✓ ${yesCount} Yes</span>
        <span class="pill red">✕ ${noIds.length} No</span>
        <span class="pill">… ${pending.length} Waiting</span>
      </div>
      <div class="vote-group-label" style="color:var(--muted);margin-top:14px">Waiting on</div>
      <div class="chips" style="margin-top:4px">
        ${pending.length ? pending.map(id => `<span class="chip vote-pending">${esc(nameOf(id))}</span>`).join('') : '<span class="muted small">—</span>'}
      </div>
      ${controls}
      <div class="row" style="margin-top:16px;justify-content:center">
        <button class="btn ghost sm" data-act="close-vote-modal">Minimize</button>
      </div>
    </div>
  </div>`;
}

/* ============================================================
   CHAT — public + private (murderer channel)
   ============================================================ */

function renderChatListOnly(){
  const msgs = toArr(S?.chatter || [])
    .filter(m => m && typeof m === 'object' && m.text)
    .sort((a, b) => (a.t || 0) - (b.t || 0))
    .slice(-CHATTER_LIMIT);
  return msgs.length > 0
    ? msgs.map(m => {
        const mine = String(m.byId || '') === String(me.id);
        const cls = m.kind === 'bot' ? 'bot' : (m.kind === 'player' ? (mine ? 'mine' : '') : 'system');
        return `<div class="chat-line ${cls}">${esc(m.text)}</div>`;
      }).join('')
    : '<div class="muted small">No messages yet.</div>';
}

function renderMurdererChatListOnly(){
  const msgs = toArr(S?.murdererChat || [])
    .filter(m => m && typeof m === 'object' && m.text)
    .sort((a, b) => (a.t || 0) - (b.t || 0))
    .slice(-CHATTER_LIMIT);
  return msgs.length > 0
    ? msgs.map(m => {
        const mine = String(m.byId || '') === String(me.id);
        const cls = mine ? 'mine' : '';
        return `<div class="chat-line ${cls}">${esc(m.text)}</div>`;
      }).join('')
    : '<div class="muted small">No messages yet — start the plan.</div>';
}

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
  const list = document.getElementById('chat-list')
            || document.getElementById('region-chat-list');
  if (list) list.scrollTop = list.scrollHeight;
  const list2 = document.getElementById('murderer-chat-list');
  if (list2) list2.scrollTop = list2.scrollHeight;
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
   ACCUSE MODAL — shows the selected target's actual hand as image cards
   ============================================================ */
function renderAccuseModal(){
  if (!accuseDraft || !S) { modalRoot.innerHTML = ''; return; }
  const a = accuseDraft;
  a.accuserId = me.id;
  const accuser = byId(me.id);
  const target = a.targetId ? byId(a.targetId) : null;
  const ready = a.targetId && a.clue && a.means;

  const suspects = toArr(S.players)
    .filter(p => p.id !== S.fsId)
    .filter(p => String(p.id) !== String(me.id));

  /* build one image card; falls back to text if no image exists */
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

  modalRoot.innerHTML = `
  <div class="overlay" data-act="close-accuse-backdrop">
    <div class="modal accuse-modal">
      <h2 style="color:var(--accent)">🔍 Make Your Accusation</h2>
      <p class="muted small" style="margin-top:-6px">
        Accusing as <b style="color:var(--gold)">${esc(accuser ? accuser.name : 'You')}</b>
      </p>

      <h3>1 · Who is the murderer?</h3>
      <div class="chips" style="margin-bottom:16px">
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
        <p class="muted small" style="margin-top:-6px;margin-bottom:8px">
          ${esc(target.name)}'s means of murder:
        </p>
        <div class="accuse-card-grid">
          ${toArr(target.hand.means).map(c => accuseCardHtml(c, 'means', a.means === c)).join('')}
        </div>

        <h3 style="margin-top:18px">3 · Which Clue (Key Evidence)?</h3>
        <p class="muted small" style="margin-top:-6px;margin-bottom:8px">
          ${esc(target.name)}'s clue cards:
        </p>
        <div class="accuse-card-grid">
          ${toArr(target.hand.clue).map(c => accuseCardHtml(c, 'clue', a.clue === c)).join('')}
        </div>
      ` : `
        <div class="muted small" style="margin-bottom:14px;padding:12px;
                    border:1px dashed var(--line);border-radius:8px;text-align:center">
          Select a suspect above to see their means and clues.
        </div>
      `}

      <div class="row" style="margin-top:18px;justify-content:flex-end">
        <button class="btn ghost" data-act="close-accuse">Cancel</button>
        <button class="btn primary" data-act="confirm-accuse" ${ready ? '' : 'disabled'}>
          ${ready ? '⚖️ Confirm Accusation' : 'Complete all 3 steps'}
        </button>
      </div>
    </div>
  </div>`;
}