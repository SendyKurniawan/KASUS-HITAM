/* ============================================================
   RENDER — router, home, lobby, loading, start transition
   ============================================================ */

function render(){
  if (fbError) return renderFbError();

  if (!me.roomId) {
    removeLeaveButton();
    syncDebugPanel();
    return renderHome();
  }

  syncLeaveButton();

  if (!room) { syncDebugPanel(); return renderLoading(); }
  if (!room.game) { syncDebugPanel(); return renderLobby(); }
  if (startTransition.active) { syncDebugPanel(); return renderStartTransition(); }
  renderGame();
  syncDebugPanel();
}

function renderFbError(){
  app.innerHTML = `
  <div class="wrap">
    <div class="card">
      <h1>⚙️ Setup Required</h1>
      <p class="muted">${esc(fbError)}</p>
      <p class="small muted">Open <code>index.html</code> and replace the <code>firebaseConfig</code> object with your own Firebase project's config.</p>
    </div>
  </div>`;
  modalRoot.innerHTML = '';
}

function renderLoading(){
  app.innerHTML = `<div class="wrap"><div class="card center"><h1>⏳</h1><p class="muted">Connecting…</p></div></div>`;
  modalRoot.innerHTML = '';
}

/* ============================================================
   START TRANSITION
   ============================================================ */
function renderStartTransition(){
  if (!S) return renderLoading();
  if (startTransitionRendered) return;
  startTransitionRendered = true;

  const meP = byId(me.id);
  if (!meP) { startTransition.active = false; gamePaused = false; return renderGame(); }
  const info = getRoleInfo(meP.role);
  const murderer = byId(S.murdererId);
  const isFS = me.id === S.fsId;
  const isAccomplice = me.id === S.accompliceId;
  const isWitness = me.id === S.witnessId;
  const isMurderer = me.id === S.murdererId;

  let secretHtml = '';
  if ((isFS || isAccomplice || isMurderer) && S.solution) {
    secretHtml = `
      <div class="solution" style="margin-top:16px;text-align:left">
        <div class="lbl">🔒 Your Secret</div>
        <div class="val">${esc(murderer ? murderer.name : '?')} is the Murderer</div>
        <div class="row">
          <span class="chip means sel">${esc(S.solution.means)}</span>
          <span class="chip clue sel">${esc(S.solution.clue)}</span>
        </div>
      </div>`;
  } else if (isWitness && S.witnessPair) {
    secretHtml = `
      <div style="margin-top:16px;padding:14px;border:1px solid var(--purple);border-radius:12px;
                  background:rgba(160,107,232,.08);text-align:left">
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
  } else if (isWitness && !S.witnessPair) {
    secretHtml = `
      <div style="margin-top:16px;padding:14px;border:1px solid var(--purple);border-radius:12px;
                  background:rgba(160,107,232,.08);text-align:left">
        <div class="lbl" style="color:#c9a6ff">👁️ You saw everything</div>
        <p class="small muted" style="margin:6px 0">The murderer is</p>
        <div style="font-size:1.3rem;font-weight:800">${esc(murderer ? murderer.name : '?')}</div>
      </div>`;
  }

  const startCount = Math.max(1, startTransition.countdown);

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

        <div class="menu-eyebrow" style="justify-content:center;display:flex;">
          🎬 The Investigation Begins
        </div>

        <div class="reveal-card ${info.cls} start-transition-card role-screen-card">
          <div class="icon">${info.icon}</div>
          <div class="role-name" style="color:${info.color}">${info.name}</div>
          <p class="role-desc">${info.desc}</p>
          ${secretHtml}
          <div class="start-transition-timer">
            <div class="start-transition-ring"><span id="start-countdown">${startCount}</span></div>
            <div class="start-transition-text">
              Game starting in <b id="start-countdown-inline">${startCount}</b> second${startCount !== 1 ? 's' : ''}…
            </div>
          </div>
          <div class="start-transition-bar">
            <div class="start-transition-bar-fill" style="animation-duration:${START_TRANSITION_SECONDS}s"></div>
          </div>
        </div>

      </div>
    </div>
  </div>`;

  initMenuStatic();
}

/* ============================================================
   HOME — the game's main menu
   ============================================================ */
function renderHome(){
  const playIntro = !homeIntroPlayed;
  homeIntroPlayed = true;

  const panelHtml =
      menuPanel === 'join'  ? renderMenuJoinPanel()
    : menuPanel === 'rules' ? renderMenuRulesPanel()
    : '';

  app.innerHTML = `
  <div class="menu-shell ${playIntro ? 'intro-anim' : ''}">
    <video class="menu-video" autoplay muted loop playsinline preload="auto" aria-hidden="true">
      <source src="misc/mainmenu.mp4" type="video/mp4">
    </video>

    <canvas class="menu-static-canvas" id="menu-static-canvas" aria-hidden="true"></canvas>
    <div class="menu-scanlines" aria-hidden="true"></div>
    <div class="menu-vignette"  aria-hidden="true"></div>

    <div class="menu-content">
      <div class="menu-grid">

        <div class="menu-left">
          <div class="menu-eyebrow">Case File · #2024-0917</div>
          <h1 class="menu-title">BLACK CASE</h1>
          <div class="menu-subtitle">Search For The Truth</div>
          <p class="menu-tagline">
            One of you killed them.<br>
            All of you will lie.
          </p>
          <div class="menu-hint">— Begin the investigation —</div>
        </div>

        <div class="menu-right">
          <div class="menu-name-block">
            <label for="my-name">Detective Name</label>
            <input id="my-name" maxlength="14"
                   placeholder="Type your name…"
                   value="${esc(me.name)}">
          </div>

          <nav class="menu-nav">
            <button class="menu-item" data-act="create-room">
              <span class="menu-num">01</span>
              <span class="menu-icon">🎮</span>
              <span class="menu-text">
                <b>HOST A GAME</b>
                <small>Create a room &amp; add bots</small>
              </span>
              <span class="menu-chev">›</span>
            </button>

            <button class="menu-item" data-act="menu-panel" data-panel="join">
              <span class="menu-num">02</span>
              <span class="menu-icon">🔗</span>
              <span class="menu-text">
                <b>JOIN A GAME</b>
                <small>Enter a room code</small>
              </span>
              <span class="menu-chev">›</span>
            </button>

            <button class="menu-item" data-act="menu-panel" data-panel="rules">
              <span class="menu-num">03</span>
              <span class="menu-icon">📖</span>
              <span class="menu-text">
                <b>HOW TO PLAY</b>
                <small>10 rounds · roles · rules</small>
              </span>
              <span class="menu-chev">›</span>
            </button>
          </nav>
        </div>

      </div>

      <div class="menu-footer">v1.0 · Black Case: Search For The Truth</div>
      ${panelHtml}
    </div>
  </div>`;
  modalRoot.innerHTML = '';

  if (menuPanel === 'join') {
    requestAnimationFrame(() => {
      const inp = document.getElementById('room-code');
      if (inp) inp.focus();
    });
  }

  initMenuStatic();
}

function renderMenuJoinPanel(){
  return `
    <div class="menu-panel-backdrop" data-act="menu-panel-backdrop">
      <div class="menu-panel">
        <h2>Join a Game</h2>
        <p>Ask the host for the 4-character room code, then type it below.</p>
        <input class="code-input" id="room-code" maxlength="4" placeholder="____"
               autocomplete="off" spellcheck="false">
        <div class="menu-panel-actions">
          <button class="btn ghost" data-act="menu-panel-close">Cancel</button>
          <button class="btn blue" data-act="join-room">Join Room</button>
        </div>
      </div>
    </div>`;
}

function renderMenuRulesPanel(){
  return `
    <div class="menu-panel-backdrop" data-act="menu-panel-backdrop">
      <div class="menu-panel" style="max-width:560px">
        <h2>How to Play</h2>
        <p>Search for the truth across 10 rounds of deduction.</p>
        <div class="small" style="line-height:1.85;color:#cfd7e4">
          🔬 <b>Round 1</b> starts with 2 SOC tiles: <b>Cause of Death</b> and <b>Location of Crime</b>.<br>
          📈 <b>Round 2</b> adds 1 more SOC tile.<br>
          ✨ <b>Round 3 onward</b>: the FS is offered <b>3 random tiles</b> and picks 1.<br>
          🔄 <b>Board full at 6 tiles</b>: FS may swap the new draw in or discard it.<br>
          🗳️ <b>Voting</b>: anyone can call a vote. 60% auto-advances; 50–59% spins the wheel.<br>
          📣 <b>Table Talk</b>: bot announcements and live chat.<br>
          👉 <b>Swipe</b> between Scene of Crime and Suspects &amp; Evidence.
        </div>
        <div class="menu-panel-actions">
          <button class="btn primary" data-act="menu-panel-close">Got It</button>
        </div>
      </div>
    </div>`;
}

/* ============================================================
   LOBBY
   ============================================================ */
function renderLobby(){
  const playIntro = !lobbyIntroPlayed;
  lobbyIntroPlayed = true;

  const players = toArr(room.players);
  const isHost = room.hostId === me.id;
  const botCount = players.filter(p => p.isBot).length;
  const canStart = players.length >= 4;
  const canAddBot = players.length < 12;

  app.innerHTML = `
  <div class="menu-shell ${playIntro ? 'intro-anim' : ''}">
    <video class="menu-video" autoplay muted loop playsinline preload="auto" aria-hidden="true">
      <source src="misc/mainmenu.mp4" type="video/mp4">
    </video>

    <canvas class="menu-static-canvas" id="menu-static-canvas" aria-hidden="true"></canvas>
    <div class="menu-scanlines" aria-hidden="true"></div>
    <div class="menu-vignette"  aria-hidden="true"></div>

    <div class="menu-content">
      <div class="lobby-shell">

        <header class="lobby-header">
          <div class="lobby-header-left">
            <span class="menu-eyebrow">Case File · #${esc(me.roomId)}</span>
          </div>
          <div class="lobby-header-right">
            <span class="pill gold">${players.length} / 12 PLAYERS</span>
            ${isHost ? '<span class="pill green">👑 HOST</span>' : '<span class="pill">GUEST</span>'}
          </div>
        </header>

        <div class="lobby-code-block">
          <div class="lobby-code-label">Room Code</div>
          <div class="lobby-code">${esc(me.roomId)}</div>
          <button class="btn ghost sm" data-act="copy-code">📋 Copy Code</button>
          <p class="muted small" style="margin:10px 0 0">
            Share this code with friends so they can join the investigation.
          </p>
        </div>

        <div class="lobby-grid">

          <div class="lobby-players-card">
            <div class="lobby-card-title">
              <span>🔎 Suspects in Custody</span>
              <span class="lobby-card-count">${players.length}</span>
            </div>
            <div class="lobby-player-list">
              ${players.map(p => {
                const isMe = String(p.id) === String(me.id);
                const isHostP = p.id === room.hostId;
                return `
                  <div class="lobby-player ${isMe ? 'me' : ''}">
                    <span class="lobby-player-icon">${p.isBot ? '🤖' : '👤'}</span>
                    <span class="lobby-player-name">
                      ${esc(p.name)}
                      ${isMe ? '<small>(you)</small>' : ''}
                    </span>
                    <span class="lobby-player-tags">
                      ${isHostP ? '<span class="lobby-tag gold">HOST</span>' : ''}
                      ${p.isBot ? '<span class="lobby-tag blue">BOT</span>' : '<span class="lobby-tag">READY</span>'}
                    </span>
                    ${isHost && p.isBot
                      ? `<button class="lobby-remove" data-act="remove-bot" data-id="${esc(p.id)}" title="Remove bot">✕</button>`
                      : ''}
                  </div>`;
              }).join('')}
            </div>
          </div>

          <div class="lobby-actions">
            ${isHost ? `
              <div class="lobby-action-card">
                <div class="lobby-card-title">
                  <span>🤖 Bot Seats</span>
                  <span class="lobby-card-count">${botCount}</span>
                </div>
                <p class="muted small" style="margin:0 0 10px">
                  Add AI investigators to fill empty seats.
                </p>
                <button class="btn blue" style="width:100%;padding:12px" data-act="add-bot" ${canAddBot ? '' : 'disabled'}>
                  ${canAddBot ? '🤖 Add Bot' : 'Room is full (12)'}
                </button>
              </div>

              <button class="lobby-start ${canStart ? 'ready' : 'not-ready'}"
                      data-act="start-game" ${canStart ? '' : 'disabled'}>
                <span class="lobby-start-icon">🔪</span>
                <span class="lobby-start-text">
                  <b>${canStart ? `START THE ${MAX_ROUNDS}-ROUND INVESTIGATION` : `NEED ${4 - players.length} MORE PLAYER${(4 - players.length) !== 1 ? 'S' : ''}`}</b>
                  <small>${canStart
                    ? (players.length >= 6 ? 'Accomplice &amp; Witness roles will be added' : 'Play as Murderer, FS, and Investigators')
                    : 'Minimum 4 players to begin'}</small>
                </span>
                ${canStart ? '<span class="lobby-chev">›</span>' : ''}
              </button>
            ` : `
              <div class="lobby-waiting">
                <div class="lobby-waiting-icon">⏳</div>
                <div class="lobby-waiting-text">
                  <b>WAITING FOR HOST</b>
                  <small>The investigation will begin shortly</small>
                </div>
                <div class="lobby-waiting-dots">
                  <span></span><span></span><span></span>
                </div>
              </div>
            `}
          </div>

        </div>

        <div class="lobby-footer">
          <button class="btn ghost" data-act="leave-room">← Leave Room</button>
        </div>

      </div>
    </div>
  </div>`;
  modalRoot.innerHTML = '';

  initMenuStatic();
}