/* ============================================================
   DEBUG — host-only role management
   Swap-based; new human murderer rolls back to setup to pick
   ============================================================ */

const DEBUG_VERBOSE = true;
function dbg(...a){
  if (DEBUG_VERBOSE) console.log('%c[debug]', 'color:#e8b64c;font-weight:700', ...a);
}

/* ---------- helpers ---------- */
function emptyHand(){ return { clue: [], means: [] }; }

function drawFreshHandFor(excludePlayers){
  const heldMeans = new Set();
  const heldClues = new Set();
  excludePlayers.forEach(p => {
    toArr(p.hand && p.hand.means).forEach(m => heldMeans.add(m));
    toArr(p.hand && p.hand.clue ).forEach(c => heldClues.add(c));
  });
  const availMeans = MEANS.filter(m => !heldMeans.has(m));
  const availClues = CLUES.filter(c => !heldClues.has(c));
  return {
    means: shuffle(availMeans).slice(0, 4),
    clue:  shuffle(availClues).slice(0, 4)
  };
}

/* ---------- the floating panel ---------- */
function renderDebugPanel(){
  if (!S || !room) return '';
  if (room.hostId !== me.id) return '';
  if (S.phase === 'result') return '';

  const meP = byId(me.id);
  if (!meP) return '';

  const isEarlyGame = S.phase === 'setup' || startTransition.active;

  return `
    <div class="debug-panel ${isEarlyGame ? 'debug-prominent' : ''}" id="debug-panel">
      <div class="debug-label">🧪 DEBUG · HOST ONLY</div>
      <div class="debug-row" style="margin-top:6px">
        <button class="debug-btn debug-btn-wide" data-act="open-roles-modal">
          ⚙️ Manage All Roles
        </button>
      </div>
      ${isEarlyGame
        ? '<div class="debug-hint">Swap anytime before the round starts</div>'
        : '<div class="debug-hint">New human murderer will re-pick</div>'}
    </div>`;
}

function syncDebugPanel(){
  const existing = document.getElementById('debug-panel');
  const html = renderDebugPanel();
  if (!html) {
    if (existing) existing.remove();
    return;
  }
  if (existing) {
    const wrapper = document.createElement('div');
    wrapper.innerHTML = html.trim();
    existing.replaceWith(wrapper.firstChild);
  } else {
    document.body.insertAdjacentHTML('beforeend', html);
  }
}

function openDebugRolesModal(){
  if (!S || !room) return;
  if (room.hostId !== me.id) return;
  debugRolesModalOpen = true;
  updateModals();
}

function closeDebugRolesModal(){
  debugRolesModalOpen = false;
  updateModals();
}

/* ============================================================
   MANAGE-ROLES MODAL
   ============================================================ */
const DEBUG_ROLES = [
  { key:'murderer',     icon:'🔪', label:'Murderer',           cls:'red'    },
  { key:'accomplice',   icon:'🤝', label:'Accomplice',         cls:'gold'   },
  { key:'witness',      icon:'👁️', label:'Witness',            cls:'purple' },
  { key:'investigator', icon:'🔎', label:'Investigator',       cls:''       },
  { key:'fs',           icon:'🔬', label:'Forensic Scientist', cls:'blue'   }
];

function renderDebugRolesModal(){
  if (!S || !room) return;
  if (room.hostId !== me.id) { modalRoot.innerHTML = ''; return; }

  const players = toArr(S.players);
  const sorted  = players.slice();
  const roleOf  = p => (p.role || 'investigator');

  const rowsHtml = sorted.map(p => {
    const role = roleOf(p);
    const isMe = String(p.id) === String(me.id);

    const info    = DEBUG_ROLES.find(r => r.key === role) || DEBUG_ROLES[3];
    const roleTag = `<span class="pill ${info.cls}" style="font-size:.62rem">${info.icon} ${info.label}</span>`;

    const buttonsHtml = DEBUG_ROLES.map(r => {
      const isActive = role === r.key;
      const holder = sorted.find(q =>
        String(q.id) !== String(p.id) && roleOf(q) === r.key
      );

      let title;
      if (isActive)     title = `Already the ${r.label}`;
      else if (holder)  title = `Swap ${p.name} ↔ ${holder.name} (${r.label})`;
      else              title = `Make ${p.name} the ${r.label}`;

      return `<button class="debug-role-btn ${isActive ? 'active' : ''}"
                     data-act="debug-set-role" data-id="${esc(p.id)}" data-role="${r.key}"
                     ${isActive ? 'disabled' : ''}
                     title="${escAttr(title)}">${r.icon}</button>`;
    }).join('');

    return `
      <div class="debug-player-row">
        <div class="debug-player-info">
          <div class="debug-player-name">
            ${p.isBot ? '🤖 ' : ''}${esc(p.name)}
            ${isMe ? '<span class="muted small">(you)</span>' : ''}
          </div>
          <div class="debug-player-role">${roleTag}</div>
        </div>
        <div class="debug-player-buttons">${buttonsHtml}</div>
      </div>`;
  }).join('');

  modalRoot.innerHTML = `
    <div class="overlay" data-act="debug-roles-backdrop">
      <div class="modal debug-roles-modal">
        <h2 class="center" style="color:var(--gold);margin-bottom:4px">⚙️ Manage Player Roles</h2>
        <p class="muted small center" style="margin:0 0 14px">
          Click a role icon to swap that player into that role.
          The new <b>Murderer</b> draws a fresh hand. If a human becomes
          the murderer, the round rolls back so they can pick.
        </p>
        <div class="debug-player-list">${rowsHtml}</div>
        <div class="muted small center" style="margin-top:12px">
          💡 Everyone else keeps their current cards.
        </div>
        <div class="row" style="margin-top:14px;justify-content:center">
          <button class="btn primary" data-act="close-roles-modal">Done</button>
        </div>
      </div>
    </div>`;
}

/* ============================================================
   SET ROLE — swap roles; new murderer re-picks if human
   ============================================================ */
async function debugSetPlayerRole(targetId, newRole){
  dbg('called', { targetId, newRole });

  if (!S || !room) { dbg('abort: no state'); return; }
  if (room.hostId !== me.id) { dbg('abort: not host'); return; }
  if (S.phase !== 'setup' && S.phase !== 'investigate') {
    dbg('abort: phase', S.phase); return;
  }
  if (!['murderer','accomplice','investigator','witness','fs'].includes(newRole)) {
    dbg('abort: unknown role'); return;
  }

  const players = toArr(S.players).map(p => ({
    ...p,
    hand: {
      means: toArr(p.hand && p.hand.means).slice(),
      clue:  toArr(p.hand && p.hand.clue ).slice()
    }
  }));

  const roleOf   = p => (p.role || 'investigator');
  const REQUIRED = ['murderer', 'fs'];

  const target = players.find(p => String(p.id) === String(targetId));
  if (!target) { dbg('abort: target missing'); return; }

  const targetOld = roleOf(target);
  if (targetOld === newRole) { dbg('abort: already that role'); return; }

  const holder = (newRole !== 'investigator')
    ? players.find(p => String(p.id) !== String(targetId) && roleOf(p) === newRole)
    : null;

  dbg('target', target.name, targetOld, '→', newRole,
      holder ? `| swap with ${holder.name}` : '| assign to empty slot');

  /* ---------- swap or assign roles ---------- */
  if (holder){
    target.role = newRole;
    holder.role = targetOld;
    dbg('roles swapped', target.name, '<->', holder.name);
  } else {
    target.role = newRole;

    if (REQUIRED.includes(targetOld)){
      const repl = players.find(p =>
        String(p.id) !== String(targetId) && roleOf(p) === 'investigator'
      );
      if (!repl){
        dbg('abort: no investigator available to refill', targetOld);
        return;
      }
      repl.role = targetOld;
      dbg('refilled', targetOld, 'with', repl.name);
    }
  }

  /* ----------------------------------------------------------
     NEW MURDERER → fresh hand; bots auto-pick, humans roll back
     ---------------------------------------------------------- */
  let needsHumanPick = false;

  if (newRole === 'murderer'){
    const others = players.filter(p => String(p.id) !== String(targetId));
    target.hand = drawFreshHandFor(others);
    dbg('murderer hand re-rolled',
        target.hand.means.length, 'means,',
        target.hand.clue.length, 'clues');

    if (target.isBot){
      /* bot picks their own solution right now */
      const freshMeans = toArr(target.hand.means);
      const freshClues = toArr(target.hand.clue);
      if (freshMeans.length && freshClues.length){
        var _botSolution = {
          means: pickOne(freshMeans),
          clue:  pickOne(freshClues)
        };
        dbg('bot murderer auto-picked:', _botSolution.means, '+', _botSolution.clue);
      }
    } else {
      /* human murderer — let them choose */
      needsHumanPick = true;
      dbg('human murderer → will roll back to setup for pick');
    }
  }

  /* if the target ended up as FS, empty their hand */
  if (newRole === 'fs'){
    target.hand = emptyHand();
    dbg('cleared FS hand for', target.name);
  }
  if (holder && roleOf(holder) === 'fs'){
    holder.hand = emptyHand();
  }

  /* ----------------------------------------------------------
     recompute id slots
     ---------------------------------------------------------- */
  const byRole = {};
  players.forEach(p => {
    const r = roleOf(p);
    (byRole[r] = byRole[r] || []).push(p);
  });

  const updates = {
    players,
    fsId:         byRole.fs         ? byRole.fs[0].id         : S.fsId,
    murdererId:   byRole.murderer   ? byRole.murderer[0].id   : S.murdererId,
    accompliceId: byRole.accomplice ? byRole.accomplice[0].id : null,
    witnessId:    byRole.witness    ? byRole.witness[0].id    : null
  };

  updates.witnessPair = updates.accompliceId
    ? shuffle([updates.murdererId, updates.accompliceId])
    : null;

  /* ---------- solution handling ---------- */
  if (String(updates.murdererId) !== String(S.murdererId)){
    if (needsHumanPick){
      /* human will pick — clear solution and roll back to setup */
      updates.solution       = null;
      updates.phase          = 'setup';
      updates.tiles          = toArr(S.tiles).map(t => ({ ...t, bullet: null }));
      updates.pendingChoices = null;
      updates.pendingTile    = null;
      updates.vote           = null;
      updates.voteAttempts   = 0;
      updates.voteHistory    = [];
      dbg('mid-game human murderer swap → rolled back to setup');
    } else if (typeof _botSolution !== 'undefined'){
      /* bot already picked — install its solution */
      updates.solution = _botSolution;
      dbg('solution replaced with bot pick');
    } else {
      /* fallback — should not normally happen */
      updates.solution = null;
      dbg('warning: no solution available');
    }
  }

  dbg('writing', updates);
  await db.ref('games/' + me.roomId + '/game').update(updates);
  dbg('done');

  if (startTransition.active) {
    startTransitionRendered = false;
    render();
  }
}