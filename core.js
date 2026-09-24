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

let gamePaused = false;
let debugRolesModalOpen = false;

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
   IDENTITY — persists across reloads AND tab close/reopen
   Stored in localStorage so reconnection survives everything
   except an explicit "leave room" or cleared browser data.
   ============================================================ */
const IDENTITY_KEY = 'blackcase_me_v1';

function loadIdentity(){
  try {
    const raw = localStorage.getItem(IDENTITY_KEY);
    const stored = raw ? JSON.parse(raw) : null;
    if (stored && stored.id){
      me.id     = stored.id;
      me.name   = stored.name || '';
      /* restore roomId so reload re-attaches to the same room */
      me.roomId = stored.roomId || null;
    }
  } catch(e){ /* ignore corrupt storage */ }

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
      roomId: me.roomId      /* ← was missing before */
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
  if (accuseDraft && S) { renderAccuseModal(); return; }
  if (showRoleModal && S) { renderRoleModal(); return; }
  if (S && S.vote && !voteModalDismissed) { renderVoteModal(); return; }
  modalRoot.innerHTML = '';
}

/* ============================================================
   EXTERNAL API — consumed by the evidence-folder loader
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
   MENU STATIC — canvas-driven TV noise (per-pixel, ~20fps)
   Renders into a small offscreen-sized canvas that's scaled up
   via CSS pixelated rendering, giving chunky, authentic CRT grain.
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

  /* stop any previous loop before starting a new one */
  if (_menuStaticRAF) {
    cancelAnimationFrame(_menuStaticRAF);
    _menuStaticRAF = null;
  }
  _menuStaticCanvas = canvas;

  /* low resolution — the chunky look comes from scaling this up */
  const W = 320;
  const H = 180;
  canvas.width  = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d', { alpha: true });
  const img = ctx.createImageData(W, H);
  const data = img.data;

  let last = 0;
  const FPS_MS = 50;   /* ~20fps — enough churn, cheap on CPU */

  const draw = (now) => {
    /* if the canvas was detached (screen changed), stop the loop */
    if (!_menuStaticCanvas || !_menuStaticCanvas.isConnected) {
      _menuStaticRAF = null;
      return;
    }
    if (now - last >= FPS_MS) {
      last = now;
      /* fill the whole buffer with random grayscale pixels */
      for (let i = 0; i < data.length; i += 4) {
        const v = (Math.random() * 255) | 0;
        data[i]     = v;   /* R */
        data[i + 1] = v;   /* G */
        data[i + 2] = v;   /* B */
        data[i + 3] = 255; /* A */
      }
      ctx.putImageData(img, 0, 0);
    }
    _menuStaticRAF = requestAnimationFrame(draw);
  };

  _menuStaticRAF = requestAnimationFrame(draw);
}
/* ============================================================
   GLOBAL LEAVE BUTTON — visible on every screen while in a room
   ============================================================ */
function syncLeaveButton(){
  const existing = document.getElementById('global-leave-btn');

  /* hide outside of a room */
  if (!me.roomId){
    if (existing) existing.remove();
    return;
  }
  if (existing) return;   /* already on screen */

  const btn = document.createElement('button');
  btn.id = 'global-leave-btn';
  btn.className = 'global-leave-btn';
  btn.setAttribute('data-act', 'leave-room-confirm');
  btn.title = 'Leave the room';
  btn.innerHTML = '✕ LEAVE';
  document.body.appendChild(btn);
}

function removeLeaveButton(){
  const existing = document.getElementById('global-leave-btn');
  if (existing) existing.remove();
}