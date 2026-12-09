const PLUGIN_ID = "status-switcher";
export const version = "1.0.0";

const ME_URI = "/lol-chat/v1/me";
const PHASE_URI = "/lol-gameflow/v1/gameflow-phase";
const STORE_KEY = "perfectionist:status-switcher:mode";
const STYLE_ID = "perf-status-switcher-style";
const MENU_ID = "perf-status-switcher-menu";
const HITBOX_SELECTOR = ".lol-social-identity .availability-hitbox";

// The client only lets these four stick outside a game (it turns "dnd" back into "away" on its own).
const MODES = [
  { id: "chat", label: "Online" },
  { id: "away", label: "Away" },
  { id: "mobile", label: "Mobile" },
  { id: "offline", label: "Offline" },
];

// While offline, the presence must not say what you are doing. These are the game fields League puts in it;
// each is reset to the value it has when you are idle in the client.
const IDLE_GAME_FIELDS = {
  gameStatus: "outOfGame",
  gameQueueType: "",
  gameMode: "",
  queueId: "",
  championId: "",
  skinname: "",
  skinVariant: "",
  mapId: "",
  pty: "",
  ptyType: "",
  isObservable: "NONE",
  timeStamp: "",
};

// Guard against a tug of war with the client: at most this many corrections per window.
const CORRECTION_LIMIT = 12;
const CORRECTION_WINDOW_MS = 10000;

const CSS = `
#${MENU_ID} { position: fixed; z-index: 20000; min-width: 150px; padding: 4px 0; box-sizing: border-box;
  background: #010a13; border: 1px solid #785a28; box-shadow: 0 0 0 1px rgba(1, 10, 19, 0.48), 0 4px 16px rgba(0, 0, 0, 0.6);
  font-family: var(--font-body, "LoL Body", Arial, sans-serif); }
#${MENU_ID} .perf-ss-item { display: flex; align-items: center; gap: 10px; padding: 7px 14px; cursor: pointer;
  font-size: 12px; letter-spacing: 0.3px; color: #a09b8c; white-space: nowrap; }
#${MENU_ID} .perf-ss-item:hover { background: #1e2328; color: #f0e6d2; }
#${MENU_ID} .perf-ss-item.perf-ss-current { color: #f0e6d2; }
#${MENU_ID} .perf-ss-item.perf-ss-current::after { content: ""; margin-left: auto; width: 10px; height: 10px;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'%3E%3Cpath d='M1.5 5.2l2.3 2.3L8.6 2.6' fill='none' stroke='%23c8aa6e' stroke-width='1.6'/%3E%3C/svg%3E") center / 10px no-repeat; }
#${MENU_ID} .perf-ss-dot { flex: 0 0 auto; width: 8px; height: 8px; border-radius: 50%; box-sizing: content-box; }
#${MENU_ID} .perf-ss-dot.chat { background: rgb(30, 130, 90); border: 2px solid rgb(54, 217, 135); }
#${MENU_ID} .perf-ss-dot.away { background: rgb(64, 10, 18); border: 2px solid rgb(190, 30, 55); }
#${MENU_ID} .perf-ss-dot.offline { background: rgb(1, 10, 19); border: 2px solid rgb(91, 90, 86); }
#${MENU_ID} .perf-ss-dot.mobile { width: 12px; height: 12px; border-radius: 0;
  background: url("/fe/lol-static-assets/images/mobile.svg") center / contain no-repeat; }
#${MENU_ID} .perf-ss-note { padding: 6px 14px 4px; font-size: 10px; line-height: 14px; color: #5b5a56; max-width: 190px; white-space: normal; }
`;

let api = null;
let active = false;
let mode = "chat";
let unsubscribes = [];
let removeStyle = null;
let corrections = [];
let correcting = false;

const hasDataStore = () => typeof DataStore !== "undefined" && typeof DataStore?.get === "function";

function loadMode() {
  let saved = null;
  try {
    if (hasDataStore()) saved = DataStore.get(STORE_KEY);
  } catch {}
  if (!saved) {
    try {
      saved = localStorage.getItem(STORE_KEY);
    } catch {}
  }
  return MODES.some((m) => m.id === saved) ? saved : "chat";
}

function saveMode(next) {
  try {
    if (hasDataStore()) DataStore.set(STORE_KEY, next);
  } catch {}
  try {
    localStorage.setItem(STORE_KEY, next);
  } catch {}
}

function putMe(body) {
  return fetch(ME_URI, {
    method: "PUT",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => null);
}

function leakedGameFields(lol) {
  if (!lol || typeof lol !== "object") return null;
  const fix = {};
  for (const [key, idle] of Object.entries(IDLE_GAME_FIELDS)) {
    if (key in lol && lol[key] !== idle) fix[key] = idle;
  }
  return Object.keys(fix).length ? fix : null;
}

function allowCorrection() {
  const now = Date.now();
  corrections = corrections.filter((at) => now - at < CORRECTION_WINDOW_MS);
  if (corrections.length >= CORRECTION_LIMIT) return false;
  corrections.push(now);
  return true;
}

// Puts the chosen mode back whenever the client changes it (entering a lobby, a game, logging in...).
// Online is the client's own behaviour, so it is never enforced.
async function enforce(me) {
  if (!active || mode === "chat" || correcting || !me || typeof me !== "object") return;
  const body = {};
  if (me.availability !== mode) body.availability = mode;
  if (mode === "offline") {
    const fix = leakedGameFields(me.lol);
    if (fix) body.lol = fix;
  }
  if (!Object.keys(body).length || !allowCorrection()) return;
  correcting = true;
  try {
    await putMe(body);
  } finally {
    correcting = false;
  }
}

async function recheck() {
  if (!active || mode === "chat") return;
  const me = await api.lcu.get(ME_URI).catch(() => null);
  await enforce(me);
}

async function setMode(next) {
  if (!MODES.some((m) => m.id === next)) return;
  mode = next;
  saveMode(next);
  corrections = [];
  const body = { availability: next };
  if (next === "offline") {
    const me = await api.lcu.get(ME_URI).catch(() => null);
    const fix = leakedGameFields(me?.lol);
    if (fix) body.lol = fix;
  }
  await putMe(body);
}

/* Menu */

function closeMenu() {
  document.getElementById(MENU_ID)?.remove();
  document.removeEventListener("pointerdown", onOutside, true);
  document.removeEventListener("keydown", onKey, true);
  window.removeEventListener("resize", closeMenu);
}

function onOutside(event) {
  const menu = document.getElementById(MENU_ID);
  if (!menu || menu.contains(event.target)) return;
  if (event.target instanceof Element && event.target.closest(HITBOX_SELECTOR)) return;
  closeMenu();
}

function onKey(event) {
  if (event.key === "Escape") closeMenu();
}

function openMenu(hitbox) {
  closeMenu();
  const menu = document.createElement("div");
  menu.id = MENU_ID;
  menu.setAttribute("role", "menu");
  for (const option of MODES) {
    const item = document.createElement("div");
    item.className = "perf-ss-item" + (option.id === mode ? " perf-ss-current" : "");
    item.setAttribute("role", "menuitem");
    const dot = document.createElement("span");
    dot.className = `perf-ss-dot ${option.id}`;
    item.append(dot, document.createTextNode(option.label));
    item.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      closeMenu();
      setMode(option.id);
    });
    menu.append(item);
  }
  if (mode === "offline") {
    const note = document.createElement("div");
    note.className = "perf-ss-note";
    note.textContent = "Offline hides your League status and game. The Riot Client can still show you online for a moment when it logs in.";
    menu.append(note);
  }
  document.body.append(menu);
  const rect = hitbox.getBoundingClientRect();
  const width = menu.offsetWidth;
  const left = Math.max(4, Math.min(window.innerWidth - width - 4, rect.left - 6));
  menu.style.left = `${Math.round(left)}px`;
  menu.style.top = `${Math.round(rect.bottom + 6)}px`;
  document.addEventListener("pointerdown", onOutside, true);
  document.addEventListener("keydown", onKey, true);
  window.addEventListener("resize", closeMenu);
}

// Capture phase, before the client's own handler (which only flips between Online and Away).
function onClick(event) {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const hitbox = target.closest(HITBOX_SELECTOR);
  if (!hitbox) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (document.getElementById(MENU_ID)) closeMenu();
  else openMenu(hitbox);
}

function onMe(message) {
  if (message?.eventType === "Delete") return;
  enforce(message?.data ?? message);
}

function onEnable(utils) {
  api = utils;
  active = true;
  mode = loadMode();
  corrections = [];
  removeStyle = utils.addStyle(STYLE_ID, CSS);
  document.addEventListener("click", onClick, true);
  for (const [uri, handler] of [
    [ME_URI, onMe],
    [PHASE_URI, () => recheck()],
  ]) {
    const off = utils.subscribe(uri, handler);
    if (off) unsubscribes.push(off);
  }
  if (mode !== "chat") setMode(mode);
}

function onDisable() {
  const wasHidden = mode !== "chat";
  active = false;
  for (const off of unsubscribes) {
    try {
      off();
    } catch {}
  }
  unsubscribes = [];
  document.removeEventListener("click", onClick, true);
  closeMenu();
  removeStyle?.();
  removeStyle = null;
  // Turning the plugin off hands the status back to the client.
  if (wasHidden) putMe({ availability: "chat" });
  api = null;
}

export function init() {
  const registerWith = (utils) => {
    utils.registerPlugin({
      id: PLUGIN_ID,
      name: "Status Switcher",
      version,
      onEnable,
      onDisable,
    });
  };

  if (window.PerfectionistUtils) {
    registerWith(window.PerfectionistUtils);
    return;
  }
  addEventListener("perfectionist:utils-ready", (event) => registerWith(event.detail ?? window.PerfectionistUtils), { once: true });
}
