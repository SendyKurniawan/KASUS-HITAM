/* ============================================================
   CORE — DOM refs, helpers, shared mutable state, identity
   ============================================================ */

const app = document.getElementById('app');
const modalRoot = document.getElementById('modal-root');
const blackTransition = document.getElementById('black-transition');

function shuffle(a){
  a = a.slice();
  for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
  return a;
}
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function escAttr(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function toArr(x){
  if (!x) return [];
  if (Array.isArray(x)) return x;
  return Object.values(x);
}
function byId(id){ return S ? toArr(S.players).find(p => p.id === id) : null; }
function randInt(n){ return Math.floor(Math.random() * n); }
function pickOne(a){ return a[randInt(a.length)]; }
function voteKeys(obj){ return obj ? Object.keys(obj) : []; }
function sleep(ms){ return new Promise(r => setTimeout(r, ms)); }

function hasCardImage(cardName){
  return !!(CARD_IMAGES && CARD_IMAGES[cardName]);
}
function avatarForPlayer(player, allPlayers){
  if (!PLAYER_AVATARS || PLAYER_AVATARS.length === 0) return null;
  const arr = toArr(allPlayers);
  const idx = arr.findIndex(p => String(p.id) === String(player.id));
  const i = idx >= 0 ? idx : 0;
  return PLAYER_AVATARS[i % PLAYER_AVATARS.length];
}

/* ---------- Role helpers ---------- */
function canViewAllHands(role){
  return role === 'murderer' || role === 'accomplice';
}
function getMyRole(){
  const meP = byId(me.id);
  return meP ? (meP.role || 'investigator') : 'investigator';
}

/* ---------- Shared state ---------- */
let me = { id: null, name: '', roomId: null };
let room = null;
let S = null;
let showRoleModal = false;
let accuseDraft = null;
let solutionDraft = { clue: null, means: null };
let lastGameKey = null;
let roomRef = null;
let roomListener = null;
let botTimer = null;
let botBusy = false;
let resolvingVote = false;
let chatDraft = '';
let murdererChatDraft = '';
let voteModalDismissed = false;
let lastVoteKey = null;
let voteAnimPlayed = false;
let currentSwipePage = 0;
let currentSetupSwipePage = 0;

let previousPhase = null;
let startTransition = { active: false, countdown: START_TRANSITION_SECONDS, timer: null };
let startTransitionRendered = false;
let blackTransitionLocked = false;

let endCinematic = { active: false, played: false, which: null, startedAt: null };

let gamePaused = false;
let debugRolesModalOpen = false;
let debugPanelExpanded = false;

let voteAutoAcceptTimer = null;
let voteAutoAcceptSecondsLeft = 0;

/* menu intro flags */
let menuPanel = null;
let homeIntroPlayed   = false;
let lobbyIntroPlayed  = false;
let setupIntroPlayed  = false;
let gameIntroPlayed   = false;

let db = null;
let fbError = null;

/* ============================================================
   FLOATING WINDOW STATE — chat + solution
   Desktop: free-floating draggable windows.
   Mobile (<= 700px): docked to the bottom of the viewport,
   only minimizable (no dragging).
   ============================================================ */
let chatWindow = { x: null, y: null, minimized: false };
let solWindow  = { x: null, y: null, minimized: false };

const CHAT_WINDOW_KEY = 'blackcase_chat_window_v3';
const SOL_WINDOW_KEY  = 'blackcase_sol_window_v3';

const MOBILE_BREAKPOINT = 700;
function isMobileLayout(){
  return window.innerWidth <= MOBILE_BREAKPOINT;
}

function loadWindowState(key, target){
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return;
    const stored = JSON.parse(raw);
    if (stored && typeof stored === 'object'){
      if (typeof stored.x === 'number') target.x = stored.x;
      if (typeof stored.y === 'number') target.y = stored.y;
      if (typeof stored.minimized === 'boolean') target.minimized = stored.minimized;
    }
  } catch(e){}
}
function saveChatWindow(){ try { localStorage.setItem(CHAT_WINDOW_KEY, JSON.stringify(chatWindow)); } catch(e){} }
function saveSolWindow (){ try { localStorage.setItem(SOL_WINDOW_KEY,  JSON.stringify(solWindow )); } catch(e){} }

loadWindowState(CHAT_WINDOW_KEY, chatWindow);
loadWindowState(SOL_WINDOW_KEY,  solWindow );

const WINDOW_KEEP_VISIBLE_X = 60;
const WINDOW_KEEP_VISIBLE_Y = 36;

const BOTTOM_OFFSET_CHAT = 120;
const BOTTOM_OFFSET_SOL  = 80;

function placeWindow(elId, state, defaultCorner){
  if (isMobileLayout()) return;

  const el = document.getElementById(elId);
  if (!el) return;
  const w = el.offsetWidth  || 320;
  const h = el.offsetHeight || 280;

  if (state.x === null || state.y === null){
    if (defaultCorner === 'bottom-right'){
      state.x = Math.max(8, window.innerWidth  - w - 24);
      state.y = Math.max(8, window.innerHeight - h - BOTTOM_OFFSET_CHAT);
    } else if (defaultCorner === 'bottom-left'){
      state.x = 24;
      state.y = Math.max(8, window.innerHeight - h - BOTTOM_OFFSET_SOL);
    } else {
      state.x = Math.max(8, window.innerWidth - w - 24);
      state.y = 70;
    }
  }

  const minX = WINDOW_KEEP_VISIBLE_X - w;
  const maxX = window.innerWidth  - WINDOW_KEEP_VISIBLE_X;
  const minY = 0;
  const maxY = window.innerHeight - WINDOW_KEEP_VISIBLE_Y;

  state.x = Math.max(minX, Math.min(maxX, state.x));
  state.y = Math.max(minY, Math.min(maxY, state.y));

  el.style.left = state.x + 'px';
  el.style.top  = state.y + 'px';
  el.style.right = 'auto';
  el.style.bottom = 'auto';
}

function applyChatWindowPosition(){ placeWindow('chat-window', chatWindow, 'bottom-right'); }
function applySolWindowPosition (){ placeWindow('sol-window',  solWindow,  'bottom-left');  }
function applyWindowPositions(){
  applyChatWindowPosition();
  applySolWindowPosition();
}

window.addEventListener('resize', () => {
  applyWindowPositions();
});

/* ============================================================
   IDENTITY
   ============================================================ */
const IDENTITY_KEY = 'blackcase_me_v1';

function loadIdentity(){
  try {
    const raw = localStorage.getItem(IDENTITY_KEY);
    const stored = raw ? JSON.parse(raw) : null;
    if (stored && stored.id){
      me.id     = stored.id;
      me.name   = stored.name || '';
      me.roomId = stored.roomId || null;
    }
  } catch(e){}

  if (!me.id){
    me.id = 'p_' + Math.random().toString(36).slice(2,10) + Date.now().toString(36).slice(-4);
  }
  saveIdentity();
}

function saveIdentity(){
  try {
    localStorage.setItem(IDENTITY_KEY, JSON.stringify({
      id:     me.id,
      name:   me.name,
      roomId: me.roomId
    }));
  } catch(e){}
}

loadIdentity();

/* ---------- Role lookup ---------- */
function getRoleInfo(role){
  return {
    fs: { icon:'🔬', cls:'fs', name:'Forensic Scientist', color:'var(--blue)',
      desc:'You know the truth and hold no cards. From Round 3 onward you choose 1 of 3 new Scene tiles each round; once the board is full you may swap one in or discard the draw. You abstain from votes.' },
    investigator: { icon:'🔎', cls:'', name:'Investigator', color:'var(--text)',
      desc:'Find the murderer. Spend your badge once to accuse a suspect and name their Means and Clue. You can also call a vote to advance the round.' },
    murderer: { icon:'🔪', cls:'murderer', name:'Murderer', color:'var(--accent)',
      desc:'You killed them. Blend in, misdirect, survive. You win if nobody solves the crime.' },
    accomplice: { icon:'🤝', cls:'accomplice', name:'Accomplice', color:'var(--gold)',
      desc:'You help the murderer. You know their identity and the solution.' },
    witness: { icon:'👁️', cls:'witness', name:'Witness', color:'var(--purple)',
      desc:'You are an investigator who glimpsed the killer. If the crime is solved, the murderer gets one guess at you.' }
  }[role] || { icon:'🔎', cls:'', name:'Investigator', color:'var(--text)', desc:'' };
}

/* ---------- Modal dispatcher ---------- */
function updateModals(){
  if (debugRolesModalOpen && S) { renderDebugRolesModal(); return; }

  if (S && S.accuseSession) {
    if (S.accuseSession.reviewOpen) { renderAccuseReviewModal(); return; }
    renderAccuseModal(); return;
  }

  if (showRoleModal && S) { renderRoleModal(); return; }

  if (S && S.vote && !voteModalDismissed) { renderVoteModal(); return; }

  if (S && S.pendingChoices
      && String(me.id) === String(S.fsId)
      && !S.vote
      && !startTransition.active
      && !blackTransitionLocked) {
    renderTilePickModal();
    return;
  }

  modalRoot.innerHTML = '';
}

/* ============================================================
   EXTERNAL API
   ============================================================ */
window.getGameState = () => S;

Object.defineProperty(window, '__meId', {
  get() { return me.id; },
  configurable: true
});

window.__getMyRole = () => {
  const meP = byId(me.id);
  return meP ? (meP.role || 'investigator') : 'investigator';
};

window.__canViewAllHands = () => canViewAllHands(getMyRole());

/* ============================================================
   MENU STATIC
   ============================================================ */
let _menuStaticRAF = null;
let _menuStaticCanvas = null;

function stopMenuStatic() {
  if (_menuStaticRAF) {
    cancelAnimationFrame(_menuStaticRAF);
    _menuStaticRAF = null;
  }
  _menuStaticCanvas = null;
}

function initMenuStatic() {
  const canvas = document.getElementById('menu-static-canvas');
  if (!canvas) return;

  if (_menuStaticRAF) {
    cancelAnimationFrame(_menuStaticRAF);
    _menuStaticRAF = null;
  }
  _menuStaticCanvas = canvas;

  const W = 320;
  const H = 180;
  canvas.width  = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d', { alpha: true });
  const img = ctx.createImageData(W, H);
  const data = img.data;

  let last = 0;
  const FPS_MS = 50;

  const draw = (now) => {
    if (!_menuStaticCanvas || !_menuStaticCanvas.isConnected) {
      _menuStaticRAF = null;
      return;
    }
    if (now - last >= FPS_MS) {
      last = now;
      for (let i = 0; i < data.length; i += 4) {
        const v = (Math.random() * 255) | 0;
        data[i]     = v;
        data[i + 1] = v;
        data[i + 2] = v;
        data[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    }
    _menuStaticRAF = requestAnimationFrame(draw);
  };

  _menuStaticRAF = requestAnimationFrame(draw);
}

/* ============================================================
   GLOBAL LEAVE BUTTON
   ============================================================ */
function syncLeaveButton(){
  removeLeaveButton();
}

function removeLeaveButton(){
  const existing = document.getElementById('global-leave-btn');
  if (existing) existing.remove();
}

/* ============================================================
   ROUND TIMER DISPLAY
   ============================================================ */
let _roundTimerDisplayInterval = null;

function startRoundTimerDisplay(){
  if (_roundTimerDisplayInterval) return;
  _roundTimerDisplayInterval = setInterval(() => {
    if (!S || !S.roundEndsAt || S.phase !== 'investigate') return;
    const els = document.querySelectorAll('.round-timer-num');
    if (!els.length) return;
    const secondsLeft = Math.max(0, Math.ceil((S.roundEndsAt - Date.now()) / 1000));
    els.forEach(el => { el.textContent = secondsLeft; });
    const pill = document.getElementById('round-timer-pill');
    if (pill) {
      pill.classList.remove('red', 'gold');
      if (secondsLeft <= 10)      pill.classList.add('red');
      else if (secondsLeft <= 30) pill.classList.add('gold');
    }
  }, 500);
}

startRoundTimerDisplay();