/* ============================================================
   UI HELPERS — shared builders used across render-*.js
   Depends on: core.js (toArr, esc, escAttr, avatarForPlayer,
                       me, S)
   ============================================================ */

/* ---------- SVG / markup constants ---------- */
const SVG_FOLDER_ICON = `
  <svg class="pcard-icon" viewBox="0 0 44 36" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M4 9 L15 9 L17 5.5 L40 5.5 L40 11 L4 11 Z" fill="#4a9eff" stroke="#111" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M2 11 L42 11 L42 33 L2 33 Z" fill="#f5b942" stroke="#111" stroke-width="2.2" stroke-linejoin="round"/>
  </svg>`;

const SVG_BADGE = spent => `
  <svg class="pcard-badge${spent ? ' spent' : ''}" viewBox="0 0 36 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M10 26 L7 46 L18 40 L29 46 L26 26 Z" fill="#b91c1c" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/>
    <circle cx="18" cy="16" r="13" fill="#f5b942" stroke="#111" stroke-width="1.6"/>
    <circle cx="18" cy="16" r="9" fill="#e8b64c" stroke="#8a6a20" stroke-width="1"/>
    <polygon points="18,8 19.9,13.7 26,13.7 21,17.2 22.9,22.9 18,19.4 13.1,22.9 15,17.2 10,13.7 16.1,13.7" fill="#8a6a20"/>
  </svg>`;

const htmlAvatarBadge = url => url
  ? `<div class="pcard-avatar-badge"><img src="${escAttr(url)}" alt="" draggable="false"
       onerror="this.parentNode.style.display='none';"></div>`
  : '';

/* ---------- Role tag (shared) ---------- */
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
    if (toArr(witnessPair).map(String).includes(targetId)) {
      return { label: 'SUSPECT', cls: 'suspect', you: false };
    }
    return null;
  }
  if (isMe) return { label: 'CIVILIAN', cls: 'investigator', you: true };
  return null;
}

/* ---------- Sorting ---------- */
function sortPlayersFSLast(players, fsId) {
  return players.slice().sort((a, b) =>
    (String(a.id) === String(fsId) ? 1 : 0) - (String(b.id) === String(fsId) ? 1 : 0)
  );
}

/* ---------- Player card (shared by investigate + accomplice setup) ---------- */
function buildPlayerCard(p, opts) {
  const {
    allPlayers, viewerRole, meId, fsId, witnessPair,
    subText, subClass, badgeClickable = false
  } = opts;

  const isMe    = String(p.id) === String(meId);
  const isFSRow = String(p.id) === String(fsId);

  const roleTag     = getRoleTagFor(p, viewerRole, meId, fsId, witnessPair);
  const roleTagHtml = roleTag
    ? `<div class="pcard-role-tag ${roleTag.cls}">${esc(roleTag.label)}${roleTag.you ? ' (YOU)' : ''}</div>`
    : '';

  const tailHtml = badgeClickable
    ? `<button class="pcard-badge-action" data-act="open-accuse" type="button">🎖️ Accuse</button>`
    : `<div class="pcard-sub ${subClass}">${esc(subText)}</div>`;

  return `
    <div class="pcard${isMe ? ' me' : ''}${isFSRow ? ' fs' : ''}" data-player-id="${esc(p.id)}">
      ${roleTagHtml}
      ${htmlAvatarBadge(avatarForPlayer(p, allPlayers))}
      ${isFSRow ? '' : SVG_BADGE(!p.badge)}
      <div class="pcard-tab">Evidence</div>
      ${SVG_FOLDER_ICON}
      <div class="pcard-name">${p.isBot ? '🤖 ' : ''}${esc(p.name)}</div>
      ${tailHtml}
    </div>`;
}

/* ---------- Menu shell (video + static + scanlines + vignette) ---------- */
function menuShell(innerHtml, opts = {}) {
  const { intro = false, shellClass = '', contentClass = '' } = opts;
  return `
  <div class="menu-shell${intro ? ' intro-anim' : ''}${shellClass ? ' ' + shellClass : ''}">
    <video class="menu-video" autoplay muted loop playsinline preload="auto" aria-hidden="true">
      <source src="misc/mainmenu.mp4" type="video/mp4">
    </video>
    <canvas class="menu-static-canvas" id="menu-static-canvas" aria-hidden="true"></canvas>
    <div class="menu-scanlines" aria-hidden="true"></div>
    <div class="menu-vignette"  aria-hidden="true"></div>
    <div class="menu-content${contentClass ? ' ' + contentClass : ''}">
      ${innerHtml}
    </div>
  </div>`;
}

/* ---------- Chat list (public + murderer channel) ---------- */
function renderChatList(rawMsgs, opts = {}) {
  const { emptyText = 'No messages yet.', mineClass = 'mine', limit = CHATTER_LIMIT } = opts;
  const msgs = toArr(rawMsgs)
    .filter(m => m && typeof m === 'object' && m.text)
    .sort((a, b) => (a.t || 0) - (b.t || 0))
    .slice(-limit);

  if (!msgs.length) return `<div class="muted small">${esc(emptyText)}</div>`;
  return msgs.map(m => {
    const mine = String(m.byId || '') === String(me.id);
    const cls  = m.kind === 'bot' ? 'bot' : (m.kind === 'player' ? (mine ? mineClass : '') : 'system');
    return `<div class="chat-line ${cls}">${esc(m.text)}</div>`;
  }).join('');
}

/* ---------- Vote tally (shared by panel + modal) ---------- */
function computeVoteTally(vote, players, fsId) {
  if (!vote) return null;

  const yesIds = voteKeys(vote.yes).map(String);
  const noIds  = voteKeys(vote.no).map(String);
  const voters = toArr(players).filter(p => String(p.id) !== String(fsId));
  const voterIds = voters.map(p => String(p.id));
  const total    = voterIds.length;
  const yes      = yesIds.length;
  const pending  = voterIds.filter(id => !yesIds.includes(id) && !noIds.includes(id));
  const ratio    = total > 0 ? yes / total : 0;
  const autoNeeded = Math.ceil(total * VOTE_AUTO_THRESHOLD);
  const maxRatio = total > 0 ? (yes + pending.length) / total : 0;
  const minRatio = ratio;

  let prediction, predColor;
  if (minRatio >= VOTE_AUTO_THRESHOLD)                 { prediction = '✅ Guaranteed to auto-advance'; predColor = 'var(--green)'; }
  else if (maxRatio < VOTE_WHEEL_THRESHOLD)            { prediction = '❌ Guaranteed to be rejected';  predColor = 'var(--accent)'; }
  else if (minRatio >= VOTE_WHEEL_THRESHOLD && maxRatio < VOTE_AUTO_THRESHOLD)
                                                        { prediction = '🎡 Guaranteed wheel spin';      predColor = 'var(--gold)'; }
  else if (minRatio >= VOTE_WHEEL_THRESHOLD)            { prediction = '🟡 At least a wheel spin';      predColor = 'var(--gold)'; }
  else                                                  { prediction = `🟡 Needs ${autoNeeded - yes} more Yes`; predColor = 'var(--gold)'; }

  const nameOf = id => {
    const p = toArr(players).find(x => String(x.id) === String(id));
    return p ? p.name : id;
  };

  return { yesIds, noIds, voterIds, total, yes, pending,
           ratio, pct: Math.round(ratio * 100),
           autoNeeded, prediction, predColor, nameOf };
}

/* ---------- Draggable-window clamp (shared by placeWindow + drag) ---------- */
function clampWindowPos(x, y, w, h) {
  const VX = WINDOW_KEEP_VISIBLE_X;
  const VY = WINDOW_KEEP_VISIBLE_Y;
  return {
    x: Math.max(VX - w, Math.min(window.innerWidth  - VX, x)),
    y: Math.max(0,      Math.min(window.innerHeight - VY, y))
  };
}