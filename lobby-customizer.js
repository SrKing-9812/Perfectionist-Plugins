const PLUGIN_ID = "lobby-customizer";
export const version = "1.0.0";

const QUEUES_URI = "/lol-game-queues/v1/queues";
const MAPS_URI = "/lol-maps/v2/maps";
const CHAMPIONS_URI = "/lol-game-data/assets/v1/champion-summary.json";
const POSITIONS_URI = "/lol-perks/v1/recommended-champion-positions";
const CUSTOM_CONFIG_URI = "/lol-platform-config/v1/namespaces/CustomGame";
const SUMMONER_URI = "/lol-summoner/v1/current-summoner";
const LOBBY_URI = "/lol-lobby/v2/lobby";
const AVAILABLE_BOTS_URI = "/lol-lobby/v2/lobby/custom/available-bots";
const PLAYER_SLOTS_URI = "/lol-lobby/v1/lobby/members/localMember/player-slots";
const PARTY_URI = "/lol-lobby/v1/parties/player";
const SPELLS_URI = "/lol-game-data/assets/v1/summoner-spells.json";
const ADD_BOT_URI = "/lol-lobby/v1/lobby/custom/bots";

const STORE_KEY = "perf-lobby-customizer";
const STYLE_ID = "perf-lobby-customizer-style";
const CARD_ID = "perf-customizer";
const ACTIVE_ATTR = "data-perf-customizer";
const PANEL_CLASS = "perf-customizer-panel";
const TOAST_ID = "perf-customizer-toast";
const SETUP_SELECTOR = ".parties-custom-game-setup";
const SELECT_SELECTOR = ".parties-custom-game-subcategory-select";
const CARD_SELECTOR = ".parties-custom-game-subcategory-card";
const CONFIRM_SELECTOR = ".parties-game-select-screen button.confirm";
const CLASSIC_RIFT_MAP = 453;
const ARAM_MAP = 12;
const CLICK_SOUND = "/fe/lol-parties/sfx-gameselect-button-map-click.ogg";
const ICON_BASE = "/lol-game-data/assets/content/src/LeagueClient/GameModeAssets/Shared";
const TOAST_MS = 12000;
const SAVE_DELAY_MS = 400;
const NAME_LIMIT = 30;
const MAX_TEAM_SIZE = 5;

const BASE_MODES = { 11: "CLASSIC", 12: "ARAM", 453: "JADE", 22: "TFT", 30: "CHERRY" };
const MAP_ORDER = ["11", "12", "453"];
const EXPERIMENTAL = "experimental";
const PICK_NAMES = { 6: "Tournament Draft", 18: "Draft Mode", 19: "Blind Pick", 21: "All Random" };
const MODE_NAMES = { CLASSIC: "Classic", PRACTICETOOL: "Practice Tool", KIWI: "Mayhem", NOVA: "Nova" };
const NO_BOT_QUEUES = new Set([3200, 3210, 3220, 3230, 3270, 3280, 3400, 3500]);

const EXPERIMENTAL_NOTE = "Experimental: this mode may not start.";
const QUEUE_NOTES = {
  3300: "Experimental: the game opens, but Riot's server never answers, so it hangs on connecting. Accepts bots, but won't start with them.",
  3400: "Experimental: the game opens, but Riot's server never answers, so it hangs on connecting. Pick your champion in the Champion tab. Refuses bots.",
  3500: "Experimental: the game opens, but Riot's server never answers, so it hangs on connecting. Refuses bots.",
};

const CLASSIC_MODE = "JADE";
const CLASSIC_BOTS_NOTE = "Broken: the server accepts these bots, but the game won't start while any are in the lobby.";

const SLOT_NOTE = "This mode wants one champion picked before champ select. Top, Mid and Bot are left out because the server refuses them.";

const SKINS = [
  ["NONE", "Howling Abyss"],
  ["MapSkin_Map12_Bloom", "Koeshin's Crossing"],
  ["MapSkin_HA_Bilgewater", "Butcher's Bridge"],
  ["RANDOM", "Random Map"],
];
const SPECTATORS = [
  ["LobbyAllowed", "Lobby Only"],
  ["FriendsAllowed", "Friends List Only"],
  ["AllAllowed", "All"],
  ["NotAllowed", "None"],
];
const DELAYS = [
  ["AddDelay", "Add Delay"],
  ["NoDelay", "No Delay"],
];
const DIFFICULTIES = [
  ["RSINTRO", "Intro"],
  ["RSBEGINNER", "Beginner"],
  ["RSINTERMEDIATE", "Intermediate"],
];
const ROLES = [
  ["TOP", "Top"],
  ["JUNGLE", "Jungle"],
  ["MIDDLE", "Mid"],
  ["BOTTOM", "Bot"],
  ["UTILITY", "Support"],
];
const SLOT_ROLES = [
  ["FILL", "Fill"],
  ["JUNGLE", "Jungle"],
  ["UTILITY", "Support"],
];
const RANDOM = "random";
const EMPTY = "empty";
const TEAMS = { 100: "My Team", 200: "Enemy Team" };
const BOT_IDS = [
  1, 3, 4, 5, 6, 9, 10, 11, 267, 12, 14, 15, 16, 17, 18, 19, 21, 22, 23, 25, 29, 30, 31, 32, 34, 36, 804, 37, 38, 39, 40,
  42, 43, 44, 45, 50, 51, 53, 54, 56, 57, 62, 63, 64, 67, 68, 69, 74, 75, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 89, 90,
  96, 98, 99, 101, 103, 105, 106, 875, 876, 110, 111, 113, 115, 117, 120, 888, 121, 122, 127, 131, 901, 902, 904, 143,
  145, 147, 711, 201, 202, 222, 236, 497, 498, 245, 254,
];
const CLASSIC_BOT_IDS = [
  60001, 60004, 60010, 60011, 60012, 60013, 60015, 60018, 60019, 60022, 60026, 60031, 60032, 60033, 60041, 60044, 60053,
  60054, 60055, 60075, 60099,
];
const ERROR_TEXT = {
  NO_BOTS_CONFIGURED_FOR_MAP: "this map has no bots",
  INVALID_REQUEST: "the server refused it",
  INVALID_LOBBY: "the server doesn't allow this mode right now",
};

const CSS = `
.parties-custom-game-setup[${ACTIVE_ATTR}] > .parties-custom-game-lower-half:not(.${PANEL_CLASS}) { display: none !important; }
.parties-custom-game-setup[${ACTIVE_ATTR}] ${CARD_SELECTOR}:not([data-map-id="${CARD_ID}"]) lol-uikit-video-state-machine { visibility: hidden; }
${CARD_SELECTOR}[data-map-id="${CARD_ID}"] video { display: none; }
${CARD_SELECTOR}[data-map-id="${CARD_ID}"].selected video { display: block; max-width: 100px; margin: 3px 0 0 3px; }
div.parties-custom-game-setup div.${PANEL_CLASS} { display: block; margin-top: 4px; }
.${PANEL_CLASS} .perf-customizer-page { display: flex; justify-content: space-between; margin-top: 12px; }
div.parties-custom-game-setup div.${PANEL_CLASS} div.parties-custom-game-left > div:not(:last-child),
div.parties-custom-game-setup div.${PANEL_CLASS} div.parties-custom-game-right > div:not(:last-child),
div.parties-custom-game-setup div.${PANEL_CLASS} ul.parties-custom-game-dropdown-fields { margin-bottom: 14px; }
.${PANEL_CLASS} .perf-customizer-team { width: 480px; }
.${PANEL_CLASS} .perf-customizer-team-head { display: flex; align-items: center; height: 32px; margin-bottom: 6px; }
.${PANEL_CLASS} .perf-customizer-team-head label { flex: 1; }
.${PANEL_CLASS} .perf-customizer-team-head lol-uikit-flat-button { margin-left: 8px; }
.${PANEL_CLASS} .perf-customizer-bot { display: flex; gap: 8px; height: 32px; margin-bottom: 5px; }
.${PANEL_CLASS} .perf-customizer-bot lol-uikit-framed-dropdown { flex: 1 1 0; min-width: 0; --framed-dropdown-scrollable-max-height: 190px; }
.${PANEL_CLASS} .perf-customizer-bot lol-uikit-framed-dropdown:first-child { flex-grow: 1.5; }
.${PANEL_CLASS} .perf-customizer-bot lol-uikit-framed-dropdown[disabled] { opacity: 0.35; pointer-events: none; }
.${PANEL_CLASS} .perf-customizer-you {
  display: flex; align-items: center; height: 32px; margin-bottom: 5px; padding: 0 12px; box-sizing: border-box;
  border: thin solid rgba(120, 90, 40, 0.5); color: #a09b8c; font-family: var(--font-body); font-size: 12px; letter-spacing: 0.025em;
}
div.parties-custom-game-setup div.${PANEL_CLASS} ul.perf-customizer-slot { margin-top: 12px; display: flex; justify-content: space-between; }
div.parties-custom-game-setup div.${PANEL_CLASS} ul.perf-customizer-slot li { width: 24%; margin: 0; }
.${PANEL_CLASS} .perf-customizer-slot lol-uikit-framed-dropdown { width: 100%; --framed-dropdown-scrollable-max-height: 190px; }
.${PANEL_CLASS} .parties-custom-game-left .perf-customizer-note { max-width: 404px; }
.${PANEL_CLASS} .perf-customizer-note { color: #c89b3c; font-family: var(--font-body); font-size: 12px; line-height: 16px; letter-spacing: 0.025em; }
#${TOAST_ID} {
  position: fixed; top: 92px; left: 50%; transform: translateX(-50%); z-index: 10000; max-width: 520px; padding: 14px 20px;
  box-sizing: border-box; cursor: pointer; white-space: pre-line; background: #010a13; border: 2px solid transparent;
  border-image: linear-gradient(to top, #785a28, #c8aa6e) 1; box-shadow: 0 0 12px rgba(0, 0, 0, 0.75);
  color: #f0e6d2; font-family: var(--font-body); font-size: 13px; line-height: 19px; letter-spacing: 0.025em;
}
`;

let api = null;
let active = false;
let selected = false;
let page = "lobby";
let nativeMap = null;
let syncing = false;
let creating = false;
let refreshing = false;
let removeStyle = null;
let unwatchSelect = null;
let removeFrameHook = null;
let classObserver = null;
let observedSelect = null;
let saveTimer = null;
let toastTimer = null;
let session = 0;

let queues = [];
let groups = [];
let champions = new Map();
let positions = new Map();
let spells = [];
let botIds = BOT_IDS;
let aramBots = false;
let summonerName = "";
let config = defaults();

function defaults() {
  return {
    queueId: 3110,
    teamSize: 5,
    name: null,
    password: "",
    spectator: "AllAllowed",
    delay: "AddDelay",
    hidden: false,
    skin: "NONE",
    bots: emptyBots(),
    classicBots: emptyBots(),
    slot: { champion: 1, role: "FILL", spell1: 4, spell2: 14 },
  };
}

function emptyBots() {
  return { 100: Array(MAX_TEAM_SIZE).fill(null), 200: Array(MAX_TEAM_SIZE).fill(null) };
}

function oneOf(list, value, fallback) {
  return list.some(([key]) => key === value) ? value : fallback;
}

function cleanBot(bot, index) {
  if (!bot || typeof bot !== "object") return null;
  const champion = bot.champion === RANDOM ? RANDOM : Number(bot.champion);
  if (!champion) return null;
  return {
    champion,
    difficulty: oneOf(DIFFICULTIES, bot.difficulty, "RSINTERMEDIATE"),
    role: oneOf(ROLES, bot.role, ROLES[index][0]),
  };
}

function normalize(saved) {
  const base = defaults();
  if (!saved || typeof saved !== "object") return base;
  const size = Number(saved.teamSize);
  const teams = (key) => {
    const team = (id) => base[key][id].map((_, index) => cleanBot(saved[key]?.[id]?.[index], index));
    return { 100: team(100), 200: team(200) };
  };
  return {
    queueId: Number(saved.queueId) || base.queueId,
    teamSize: size >= 1 && size <= MAX_TEAM_SIZE ? Math.floor(size) : base.teamSize,
    name: typeof saved.name === "string" && saved.name ? saved.name.slice(0, NAME_LIMIT) : null,
    password: "",
    spectator: oneOf(SPECTATORS, saved.spectator, base.spectator),
    delay: oneOf(DELAYS, saved.delay, base.delay),
    hidden: saved.hidden === true,
    skin: oneOf(SKINS, saved.skin, base.skin),
    bots: teams("bots"),
    classicBots: teams("classicBots"),
    slot: {
      champion: Number(saved.slot?.champion) || base.slot.champion,
      role: oneOf(SLOT_ROLES, saved.slot?.role, base.slot.role),
      spell1: Number(saved.slot?.spell1) || base.slot.spell1,
      spell2: Number(saved.slot?.spell2) || base.slot.spell2,
    },
  };
}

async function loadConfig() {
  let saved = null;
  try {
    if (typeof DataStore !== "undefined") saved = await DataStore.get(STORE_KEY);
  } catch {}
  if (!saved) {
    try {
      saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    } catch {}
  }
  return normalize(saved);
}

function writeConfig() {
  clearTimeout(saveTimer);
  saveTimer = null;
  const { password, ...record } = config;
  try {
    if (typeof DataStore !== "undefined") {
      DataStore.set(STORE_KEY, record);
      return;
    }
  } catch {}
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(record));
  } catch {}
}

function saveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(writeConfig, SAVE_DELAY_MS);
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function playClick() {
  api?.whenRcpReady("rcp-fe-audio").then(
    (audio) => {
      try {
        audio.getChannel("sfx-ui").createSound(CLICK_SOUND).play();
      } catch {}
    },
    () => {},
  );
}

function defaultName() {
  return (summonerName ? `${summonerName}'s Game` : "Custom Game").slice(0, NAME_LIMIT);
}

function currentQueue() {
  return queues.find((queue) => queue.id === config.queueId) ?? queues[0] ?? null;
}

function sizeLimit(queue) {
  return Math.max(1, Math.min(MAX_TEAM_SIZE, queue?.teamSize || MAX_TEAM_SIZE));
}

function teamSize() {
  return Math.min(config.teamSize, sizeLimit(currentQueue()));
}

function supportsBots(queue) {
  if (!queue) return false;
  if (aramBots && queue.mapId === ARAM_MAP) return true;
  return !NO_BOT_QUEUES.has(queue.id);
}

function isClassic() {
  return currentQueue()?.gameMode === CLASSIC_MODE;
}

function botTeams() {
  return isClassic() ? config.classicBots : config.bots;
}

function botPool() {
  return isClassic() ? CLASSIC_BOT_IDS : botIds;
}

function slotCount(team) {
  return Number(team) === 100 ? teamSize() - 1 : teamSize();
}

function activeBots(team) {
  return botTeams()[team].slice(0, slotCount(team)).filter(Boolean);
}

function modeName(maps, mapId, gameMode) {
  if (MODE_NAMES[gameMode]) return MODE_NAMES[gameMode];
  const named = maps.filter((entry) => entry.gameMode === gameMode && entry.gameModeName);
  return (named.find((entry) => entry.id === mapId) ?? named[0])?.gameModeName ?? gameMode;
}

function buildQueue(raw, maps) {
  const known = Boolean(BASE_MODES[raw.mapId]);
  const pick = PICK_NAMES[raw.gameTypeConfig?.id];
  let label;
  if (!known) label = `${modeName(maps, raw.mapId, raw.gameMode)} (map ${raw.mapId})`;
  else if (raw.gameMode === BASE_MODES[raw.mapId] && pick) label = pick;
  else if (raw.gameMode === "PRACTICETOOL") label = MODE_NAMES.PRACTICETOOL;
  else label = raw.name || [modeName(maps, raw.mapId, raw.gameMode), pick].filter(Boolean).join(" ");
  return {
    id: raw.id,
    mapId: raw.mapId,
    gameMode: raw.gameMode,
    needsSlot: raw.showQuickPlaySlotSelection === true,
    teamSize: Number(raw.numPlayersPerTeam) || MAX_TEAM_SIZE,
    group: known ? String(raw.mapId) : EXPERIMENTAL,
    label,
  };
}

function groupName(maps, key) {
  if (key === EXPERIMENTAL) return "Experimental";
  const mapId = Number(key);
  const map = maps.find((entry) => entry.id === mapId && entry.gameMode === BASE_MODES[mapId] && !entry.gameMutator);
  return map?.gameModeName || map?.name || `Map ${key}`;
}

function groupRank(key) {
  if (key === EXPERIMENTAL) return 1000;
  const index = MAP_ORDER.indexOf(key);
  return index < 0 ? 500 : index;
}

function applyQueues(rawQueues, maps) {
  const next = rawQueues
    .filter((queue) => queue?.isCustom && queue.queueAvailability === "Available")
    .map((queue) => buildQueue(queue, maps))
    .sort((a, b) => a.id - b.id);
  const labels = new Set();
  for (const queue of next) {
    const key = `${queue.group}:${queue.label}`;
    if (labels.has(key)) queue.label = `${queue.label} (${queue.id})`;
    labels.add(key);
  }
  queues = next;
  groups = [...new Set(next.map((queue) => queue.group))]
    .sort((a, b) => groupRank(a) - groupRank(b))
    .map((key) => ({ key, name: groupName(maps, key) }));
}

async function refreshData() {
  if (refreshing) return;
  refreshing = true;
  const token = session;
  const get = (uri, ttl = 0) => api.lcu.get(uri, { ttl }).catch(() => null);
  const [rawQueues, maps, summary, recommended, custom, summoner, live, rawSpells] = await Promise.all([
    get(QUEUES_URI),
    get(MAPS_URI, 600000),
    get(CHAMPIONS_URI, 600000),
    get(POSITIONS_URI, 600000),
    get(CUSTOM_CONFIG_URI),
    get(SUMMONER_URI),
    get(AVAILABLE_BOTS_URI),
    get(SPELLS_URI, 600000),
  ]);
  if (!active || token !== session) return;
  refreshing = false;
  if (Array.isArray(rawQueues)) applyQueues(rawQueues, Array.isArray(maps) ? maps : []);
  if (Array.isArray(summary)) champions = new Map(summary.filter((c) => c.id > 0).map((c) => [c.id, c.name]));
  if (recommended && typeof recommended === "object") {
    positions = new Map(Object.entries(recommended).map(([id, entry]) => [Number(id), entry?.recommendedPositions ?? []]));
  }
  if (Array.isArray(rawSpells)) {
    spells = rawSpells.filter((spell) => spell.gameModes?.includes("CLASSIC")).map((spell) => [spell.id, spell.name]);
  }
  aramBots = custom?.BotsAvailableInAram === true;
  summonerName = summoner?.gameName || summoner?.displayName || summonerName;
  applyLiveBots(live);
  renderPanel();
}

function applyLiveBots(live) {
  if (!Array.isArray(live)) return;
  const ids = live.filter((bot) => bot?.active !== false && bot?.id > 0).map((bot) => bot.id);
  if (ids.length) botIds = ids;
}

function fillDropdown(node, choices, value) {
  node.replaceChildren(
    ...choices.map(([key, label]) => {
      const option = el("lol-uikit-dropdown-option", "framed-dropdown-type", label);
      option.slot = "lol-uikit-dropdown-option";
      option.dataset.value = key;
      if (String(key) === String(value)) option.setAttribute("selected", "");
      return option;
    }),
  );
}

function dropdown(id, choices, value, onChange) {
  const node = el("lol-uikit-framed-dropdown");
  if (id) node.id = id;
  node.tabIndex = 0;
  fillDropdown(node, choices, value);
  node.addEventListener("selected", (event) => {
    const next = event.selected?.dataset?.value;
    if (next !== undefined) onChange(next);
  });
  return node;
}

function lazyDropdown(choices, value, onChange) {
  const current = choices().find(([key]) => String(key) === String(value)) ?? [value, String(value)];
  const node = dropdown(null, [current], value, onChange);
  const fill = () => {
    node.removeEventListener("pointerdown", fill, true);
    node.removeEventListener("focus", fill, true);
    fillDropdown(node, choices(), value);
  };
  node.addEventListener("pointerdown", fill, true);
  node.addEventListener("focus", fill, true);
  return node;
}

function radio(id, choices, value, onChange) {
  const node = el("lol-uikit-radio-input");
  node.id = id;
  for (const [key, label] of choices) {
    const option = el("lol-uikit-radio-input-option", null, label);
    option.setAttribute("value", key);
    if (key === value) option.setAttribute("selected", "");
    node.append(option);
  }
  node.addEventListener("selected", (event) => {
    const next = event.selected?.getAttribute?.("value");
    if (next) onChange(next);
  });
  return node;
}

function field(tag, className, label, forId, control) {
  const node = el(tag, className);
  const title = el("label", null, label);
  title.htmlFor = forId;
  node.append(title, control);
  return node;
}

function textInput(id, type, value, onInput) {
  const wrap = el("lol-uikit-flat-input");
  const input = el("input");
  input.type = type;
  input.id = id;
  input.value = value;
  input.autocomplete = "off";
  input.addEventListener("input", () => onInput(input.value));
  wrap.append(input);
  return { wrap, input };
}

function update(changes, rerender = false) {
  Object.assign(config, changes);
  saveSoon();
  if (rerender) renderPanel();
}

function buildNameField() {
  const name = textInput("perf-customizer-name", "text", config.name ?? defaultName(), (value) => {
    const trimmed = value.trim();
    update({ name: trimmed && trimmed !== defaultName() ? trimmed : null });
  });
  name.input.maxLength = NAME_LIMIT;
  name.input.addEventListener("blur", () => {
    if (!name.input.value.trim()) name.input.value = defaultName();
  });
  return field("div", "parties-custom-game-name-field", "Name", name.input.id, name.wrap);
}

function buildHiddenField() {
  const box = el("lol-uikit-flat-checkbox");
  if (config.hidden) box.classList.add("checked");
  const input = el("input");
  input.slot = "input";
  input.type = "checkbox";
  input.id = "perf-customizer-hidden";
  input.checked = config.hidden;
  input.addEventListener("change", () => update({ hidden: input.checked }));
  const label = el("label", null, "Hide from public lobby list");
  label.slot = "label";
  label.htmlFor = input.id;
  box.append(input, label);
  const node = el("div", "parties-custom-game-hide-publicly-checkbox");
  node.append(box);
  return node;
}

function buildLobbyPage(queue) {
  const node = el("div", "perf-customizer-page");
  const left = el("div", "parties-custom-game-left");
  const right = el("div", "parties-custom-game-right");

  const sizes = Array.from({ length: sizeLimit(queue) }, (_, index) => [index + 1, String(index + 1)]);
  const size = dropdown("perf-customizer-size", sizes, teamSize(), (value) => update({ teamSize: Number(value) }));
  const sizeList = el("ul", "parties-custom-game-dropdown-fields");
  sizeList.append(field("li", "parties-custom-game-size-field", "Team Size", size.id, size));

  const password = textInput("perf-customizer-password", "password", config.password, (value) => {
    config.password = value;
  });
  left.append(
    buildNameField(),
    sizeList,
    field("div", "parties-custom-game-password-field", "Password (optional)", password.input.id, password.wrap),
    buildHiddenField(),
  );

  const mapChoices = groups.map((group) => [group.key, group.name]);
  const map = dropdown("perf-customizer-map", mapChoices, queue.group, (value) => {
    const first = queues.find((entry) => entry.group === value);
    if (first) update({ queueId: first.id }, true);
  });
  const typeChoices = queues.filter((entry) => entry.group === queue.group).map((entry) => [entry.id, entry.label]);
  const type = dropdown("perf-customizer-type", typeChoices, queue.id, (value) => update({ queueId: Number(value) }, true));
  const modes = el("ul", "parties-custom-game-dropdown-fields");
  modes.append(
    field("li", "parties-custom-game-type-field", "Map", map.id, map),
    field("li", "parties-custom-game-type-field", "Game Type", type.id, type),
  );
  if (queue.mapId === ARAM_MAP) {
    const skin = dropdown("perf-customizer-skin", SKINS, config.skin, (value) => update({ skin: value }));
    modes.append(field("li", "parties-custom-game-type-field", "Map Selection", skin.id, skin));
  }

  right.append(modes);
  if (isClassic() && activeBots(100).length + activeBots(200).length) {
    left.append(el("div", "perf-customizer-note", CLASSIC_BOTS_NOTE));
  }
  if (queue.group === EXPERIMENTAL) {
    left.append(el("div", "perf-customizer-note", QUEUE_NOTES[queue.id] ?? EXPERIMENTAL_NOTE));
  }

  const spectators = radio("perf-customizer-spectator", SPECTATORS, config.spectator, (value) => update({ spectator: value }));
  const delay = radio("perf-customizer-delay", DELAYS, config.delay, (value) => update({ delay: value }));
  right.append(
    field("div", "parties-custom-game-spectator-field", "Allow Spectators", spectators.id, spectators),
    field("div", "parties-custom-game-spectator-delay-field", "Spectator Delay", delay.id, delay),
  );
  node.append(left, right);
  return node;
}

function slotChampions() {
  return [...champions].filter(([id]) => id < 60000).sort((a, b) => a[1].localeCompare(b[1]));
}

function buildSlotPage() {
  const change = (key) => (value) => update({ slot: { ...config.slot, [key]: key === "role" ? value : Number(value) } });
  const row = (key, label, choices) => {
    const node = dropdown(`perf-customizer-slot-${key}`, choices, config.slot[key], change(key));
    return field("li", "parties-custom-game-type-field", label, node.id, node);
  };
  const list = el("ul", "parties-custom-game-dropdown-fields perf-customizer-slot");
  list.append(
    row("champion", "Champion", slotChampions()),
    row("role", "Role", SLOT_ROLES),
    row("spell1", "Spell 1", spells),
    row("spell2", "Spell 2", spells),
  );
  const node = el("div");
  node.append(list, el("div", "perf-customizer-note", SLOT_NOTE));
  return node;
}

function championChoices() {
  const names = botPool()
    .map((id) => [id, champions.get(id) ?? `Champion ${id}`])
    .sort((a, b) => a[1].localeCompare(b[1]));
  return [[EMPTY, "Empty slot"], [RANDOM, "Random"], ...names];
}

function newBot(team, index) {
  const bots = botTeams()[team].filter(Boolean);
  const taken = new Set(bots.map((bot) => bot.role));
  const preferred = ROLES[index][0];
  const role = taken.has(preferred) ? (ROLES.find(([key]) => !taken.has(key))?.[0] ?? preferred) : preferred;
  return { champion: RANDOM, difficulty: bots.at(-1)?.difficulty ?? "RSINTERMEDIATE", role };
}

function buildBotRow(team, index) {
  const teams = botTeams();
  const bot = teams[team][index];
  const row = el("div", "perf-customizer-bot");
  const champion = lazyDropdown(championChoices, bot?.champion ?? EMPTY, (value) => {
    const before = teams[team][index];
    const next =
      value === EMPTY
        ? null
        : { ...(before ?? newBot(team, index)), champion: value === RANDOM ? RANDOM : Number(value) };
    teams[team][index] = next;
    saveSoon();
    if (Boolean(next) !== Boolean(before)) renderPanel();
  });
  const change = (key) => (value) => {
    if (!teams[team][index]) return;
    teams[team][index][key] = value;
    saveSoon();
  };
  const difficulty = dropdown(null, DIFFICULTIES, bot?.difficulty ?? "RSINTERMEDIATE", change("difficulty"));
  const role = dropdown(null, ROLES, bot?.role ?? ROLES[index][0], change("role"));
  if (!bot) {
    difficulty.setAttribute("disabled", "true");
    role.setAttribute("disabled", "true");
  }
  row.append(champion, difficulty, role);
  return row;
}

function fillTeam(team) {
  const teams = botTeams();
  for (let index = 0; index < slotCount(team); index += 1) {
    if (!teams[team][index]) teams[team][index] = newBot(team, index);
  }
  update({}, true);
}

function clearBots() {
  update({ [isClassic() ? "classicBots" : "bots"]: emptyBots() }, true);
}

function button(text, onClick) {
  const node = el("lol-uikit-flat-button", null, text);
  node.addEventListener("click", onClick);
  return node;
}

function buildTeam(team) {
  const node = el("div", "perf-customizer-team");
  const head = el("div", "perf-customizer-team-head");
  head.append(el("label", null, TEAMS[team]));
  if (team === 200) head.append(button("Fill enemy team", () => fillTeam(200)), button("Clear", clearBots));
  else if (slotCount(100) > 0) head.append(button("Fill my team", () => fillTeam(100)));
  node.append(head);
  if (team === 100) node.append(el("div", "perf-customizer-you", `${summonerName || "You"} (you)`));
  for (let index = 0; index < slotCount(team); index += 1) node.append(buildBotRow(team, index));
  return node;
}

function buildBotsPage() {
  const node = el("div", "perf-customizer-page");
  node.append(buildTeam(100), buildTeam(200));
  if (!isClassic()) return node;
  const wrap = el("div");
  wrap.append(node, el("div", "perf-customizer-note", CLASSIC_BOTS_NOTE));
  return wrap;
}

function buildTabs(withBots, withSlot) {
  const bar = el("lol-uikit-navigation-bar", "perf-customizer-tabs");
  bar.setAttribute("type", "nav-bar-secondary");
  const tabs = [["lobby", "Lobby"]];
  if (withBots) tabs.push(["bots", "Bots"]);
  if (withSlot) tabs.push(["slot", "Champion"]);
  bar.setAttribute("selectedindex", String(tabs.findIndex(([key]) => key === page)));
  for (const [key, label] of tabs) {
    const item = el("lol-uikit-navigation-item", null, label);
    if (key === page) item.setAttribute("active", "true");
    item.addEventListener("click", () => {
      if (page === key) return;
      page = key;
      renderPanel();
    });
    bar.append(item);
  }
  return bar;
}

function renderPanel() {
  const setup = document.querySelector(SETUP_SELECTOR);
  if (!active || !selected || !setup) return;
  const queue = currentQueue();
  const withBots = supportsBots(queue);
  const withSlot = queue?.needsSlot === true;
  if ((page === "bots" && !withBots) || (page === "slot" && !withSlot)) page = "lobby";
  let panel = setup.querySelector(`:scope > .${PANEL_CLASS}`);
  if (!panel) {
    panel = el("div", `parties-custom-game-lower-half ${PANEL_CLASS}`);
    setup.append(panel);
  }
  if (queue) {
    const body = page === "bots" ? buildBotsPage() : page === "slot" ? buildSlotPage() : buildLobbyPage(queue);
    panel.replaceChildren(buildTabs(withBots, withSlot), body);
  } else panel.replaceChildren(el("label", null, "Loading custom modes..."));
  syncBackground();
}

function nativeCards(select) {
  return [...select.querySelectorAll(CARD_SELECTOR)].filter((card) => card.dataset.mapId !== CARD_ID);
}

function ownCard(root = document) {
  return root.querySelector(`${CARD_SELECTOR}[data-map-id="${CARD_ID}"]`);
}

function maskNative(select) {
  for (const card of nativeCards(select)) {
    if (!card.classList.contains("selected")) continue;
    nativeMap = card.dataset.mapId;
    card.classList.remove("selected");
  }
}

function syncBackground() {
  const select = document.querySelector(SELECT_SELECTOR);
  const queue = currentQueue();
  if (!select || !queue || syncing) return;
  const wanted = MAP_ORDER.includes(String(queue.mapId)) ? String(queue.mapId) : "11";
  if (nativeMap === wanted) return;
  const icon = select.querySelector(`${CARD_SELECTOR}[data-map-id="${wanted}"]:not(.disabled) .subcategory-map-icon`);
  if (!icon) return;
  syncing = true;
  try {
    icon.click();
  } finally {
    syncing = false;
  }
}

function applySelection() {
  const setup = document.querySelector(SETUP_SELECTOR);
  const select = setup?.querySelector(SELECT_SELECTOR);
  if (!select) return;
  const card = ownCard(select);
  const video = card?.querySelector("video");
  if (selected) {
    maskNative(select);
    card?.classList.add("selected");
    video?.play?.().catch(() => {});
    setup.setAttribute(ACTIVE_ATTR, "");
    renderPanel();
    return;
  }
  card?.classList.remove("selected");
  video?.pause?.();
  setup.removeAttribute(ACTIVE_ATTR);
  setup.querySelector(`:scope > .${PANEL_CLASS}`)?.remove();
}

function selectOwn() {
  if (selected) return;
  selected = true;
  playClick();
  applySelection();
  refreshData();
}

function releaseNative() {
  if (!selected) return;
  selected = false;
  applySelection();
  const select = document.querySelector(SELECT_SELECTOR);
  if (select && nativeMap && !nativeCards(select).some((card) => card.classList.contains("selected"))) {
    select.querySelector(`${CARD_SELECTOR}[data-map-id="${nativeMap}"]`)?.classList.add("selected");
  }
  nativeMap = null;
}

function buildCard(source) {
  const card = source.cloneNode(true);
  for (const node of [card, ...card.querySelectorAll("*")]) {
    for (const { name } of [...node.attributes]) {
      if (name === "id" || name.startsWith("data-ember")) node.removeAttribute(name);
    }
  }
  card.dataset.mapId = CARD_ID;
  card.classList.remove("selected", "disabled", "animation-lock", "ember-view");
  card.querySelector(".parties-game-type-icon").className = "parties-game-type-icon";
  const images = { filler: "active", default: "empty", hover: "hover", disabled: "disabled" };
  for (const [layer, file] of Object.entries(images)) {
    const node = card.querySelector(`.icon-bg-${layer}`);
    if (node) node.style.backgroundImage = `url("${ICON_BASE}/img/icon-rgm-${file}.png")`;
  }
  card.querySelector("lol-uikit-video-state-machine")?.remove();
  const holder = el("div", "icon-bg video-icon");
  const video = el("video");
  video.loop = true;
  video.muted = true;
  video.preload = "none";
  video.src = `${ICON_BASE}/video/game-select-icon-rgm-active.webm`;
  holder.append(video);
  card.querySelector(".icon-frame")?.append(holder);
  card.querySelector(".parties-game-type-card-name").textContent = "Customizer";
  card.querySelector(".subcategory-map-icon").addEventListener("click", selectOwn);
  return card;
}

function observeSelect(select) {
  if (observedSelect === select) return;
  classObserver?.disconnect();
  observedSelect = select;
  classObserver = new MutationObserver(() => {
    if (selected) maskNative(select);
  });
  classObserver.observe(select, { subtree: true, attributes: true, attributeFilter: ["class"] });
}

function ensureCard() {
  if (!active) return;
  const select = document.querySelector(SELECT_SELECTOR);
  if (!select) return;
  const existing = ownCard(select);
  if (existing && select.lastElementChild === existing) return;
  existing?.remove();
  const cards = nativeCards(select);
  const source = cards.find((card) => Number(card.dataset.mapId) === CLASSIC_RIFT_MAP) ?? cards.at(-1);
  if (!source?.querySelector(".parties-game-type-icon .parties-game-type-card-name")) return;
  if (observedSelect !== select) nativeMap = null;
  select.append(buildCard(source));
  observeSelect(select);
  if (selected) {
    applySelection();
    refreshData();
  }
}

function customizerOpen() {
  if (!active || !selected) return false;
  const setup = document.querySelector(`${SETUP_SELECTOR}[${ACTIVE_ATTR}]`);
  return Boolean(setup?.offsetWidth && setup.closest(".parties-game-select-screen.game-select-show"));
}

function onClick(event) {
  const target = event.target;
  if (!(target instanceof Element) || syncing) return;
  const card = target.closest(".subcategory-map-icon")?.closest(`${SELECT_SELECTOR} ${CARD_SELECTOR}`);
  if (selected && card && card.dataset.mapId !== CARD_ID && !card.classList.contains("disabled")) {
    releaseNative();
    return;
  }
  if (!target.closest(CONFIRM_SELECTOR) || !customizerOpen()) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  createLobby();
}

function hideToast() {
  clearTimeout(toastTimer);
  toastTimer = null;
  document.getElementById(TOAST_ID)?.remove();
}

function showToast(text) {
  hideToast();
  const node = el("div", null, text);
  node.id = TOAST_ID;
  node.addEventListener("click", hideToast);
  document.body.append(node);
  toastTimer = setTimeout(hideToast, TOAST_MS);
}

async function send(method, path, body) {
  const response = await fetch(path, {
    method,
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (response.ok) return;
  let message = "";
  try {
    message = (await response.json())?.message ?? "";
  } catch {}
  throw new Error(ERROR_TEXT[message] ?? (message || `error ${response.status}`));
}

function post(path, body) {
  return send("POST", path, body);
}

async function fillSlot(partyId) {
  const { champion, role, spell1, spell2 } = config.slot;
  const position = ROLES.some(([key]) => key === role) ? role : (positions.get(champion)?.[0] ?? "MIDDLE");
  const perks = await api.lcu
    .get(`/lol-perks/v1/quick-play-selections/champion/${champion}/position/${position}`)
    .catch(() => "");
  try {
    await send("PUT", PLAYER_SLOTS_URI, [
      { championId: champion, positionPreference: role, skinId: champion * 1000, spell1, spell2, perks: typeof perks === "string" ? perks : "" },
    ]);
  } catch (error) {
    return [`Champion slot: ${error.message}`];
  }
  await new Promise((resolve) => setTimeout(resolve, 1000));
  const party = active ? (await api.lcu.get(PARTY_URI).catch(() => null))?.currentParty : null;
  if (party?.partyId !== partyId) return [];
  return (party.eligibilityRestrictions ?? []).map((entry) => `Champion slot: ${entry.reason}`);
}

function pickSkin() {
  if (config.skin !== "RANDOM") return config.skin;
  const choices = SKINS.map(([key]) => key).filter((key) => key !== "RANDOM");
  return choices[Math.floor(Math.random() * choices.length)];
}

function lobbyBody(queue) {
  return {
    queueId: queue.id,
    isCustom: true,
    customGameLobby: {
      configuration: {
        gameMode: queue.gameMode,
        gameMutator: "",
        gameServerRegion: "",
        mapId: queue.mapId,
        mutators: { id: queue.id },
        spectatorPolicy: config.spectator,
        spectatorDelayEnabled: config.delay === "AddDelay",
        teamSize: teamSize(),
        hidePublicly: config.hidden,
        aramMapMutator: queue.mapId === ARAM_MAP ? pickSkin() : "NONE",
      },
      lobbyName: config.name ?? defaultName(),
      hidePublicly: config.hidden,
      lobbyPassword: config.password || null,
    },
  };
}

function shuffled(list) {
  const next = [...list];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [next[index], next[other]] = [next[other], next[index]];
  }
  return next;
}

function resolveBots() {
  const wanted = Object.keys(TEAMS).flatMap((team) => activeBots(team).map((bot) => ({ ...bot, team })));
  const used = new Set(wanted.filter((bot) => bot.champion !== RANDOM).map((bot) => bot.champion));
  const pool = shuffled(botPool());
  for (const bot of wanted) {
    if (bot.champion !== RANDOM) continue;
    const free = pool.filter((id) => !used.has(id));
    bot.champion = free.find((id) => positions.get(id % 60000)?.includes(bot.role)) ?? free[0] ?? pool[0];
    used.add(bot.champion);
  }
  return wanted;
}

function botUuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (digit) =>
    (digit ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (digit / 4)))).toString(16),
  );
}

function describeBot(bot) {
  const role = ROLES.find(([key]) => key === bot.role)?.[1] ?? bot.role;
  return `${champions.get(bot.champion) ?? bot.champion} (${role}, ${TEAMS[bot.team].toLowerCase()})`;
}

function missingBots(added, gameConfig) {
  const missing = [];
  for (const team of Object.keys(TEAMS)) {
    const present = (gameConfig?.[`customTeam${team}`] ?? []).filter((member) => member.isBot);
    for (const bot of added.filter((entry) => entry.team === team)) {
      const index = present.findIndex((member) => member.botChampionId === bot.champion && member.botPosition === bot.role);
      if (index < 0) missing.push(bot);
      else present.splice(index, 1);
    }
  }
  return missing;
}

async function addBots(bots, partyId) {
  const added = [];
  const problems = [];
  for (const bot of bots) {
    if (!active) return problems;
    try {
      await post(ADD_BOT_URI, {
        botDifficulty: bot.difficulty,
        championId: bot.champion,
        teamId: bot.team,
        position: bot.role,
        botUuid: botUuid(),
      });
      added.push(bot);
    } catch (error) {
      const lobby = active ? await api.lcu.get(LOBBY_URI).catch(() => null) : null;
      if (lobby?.partyId !== partyId) return problems;
      problems.push(`${describeBot(bot)}: ${error.message}`);
    }
  }
  let missing = added;
  for (let attempt = 0; attempt < 5 && missing.length; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const lobby = active ? await api.lcu.get(LOBBY_URI).catch(() => null) : null;
    if (lobby?.partyId !== partyId) return problems;
    missing = missingBots(added, lobby.gameConfig);
  }
  return [...problems, ...missing.map((bot) => `${describeBot(bot)}: the server dropped it`)];
}

async function createLobby() {
  const queue = currentQueue();
  if (creating || !queue) return;
  creating = true;
  hideToast();
  writeConfig();
  try {
    await post(LOBBY_URI, lobbyBody(queue));
    if (!active) return;
    const lobby = await api.lcu.get(LOBBY_URI);
    const got = lobby?.gameConfig;
    if (got?.queueId !== queue.id || got?.gameMode !== queue.gameMode || got?.mapId !== queue.mapId) {
      showToast(
        `The server opened a different lobby than the one you picked.\nAsked for ${queue.label}, got ${got?.gameMode ?? "nothing"} (queue ${got?.queueId ?? "?"}).`,
      );
      return;
    }
    const problems = [];
    if (got.customSpectatorPolicy !== config.spectator) problems.push("Spectators: this mode doesn't allow that setting");
    if (queue.needsSlot) problems.push(...(await fillSlot(lobby.partyId)));
    if (supportsBots(queue)) {
      applyLiveBots(await api.lcu.get(AVAILABLE_BOTS_URI).catch(() => null));
      problems.push(...(await addBots(resolveBots(), lobby.partyId)));
    }
    if (active && problems.length) showToast(`The lobby is open, but some settings were refused:\n${problems.join("\n")}`);
  } catch (error) {
    if (active) showToast(`Could not create the lobby: ${error.message}.`);
  } finally {
    creating = false;
  }
}

async function onEnable(utils) {
  api = utils;
  active = true;
  session += 1;
  const token = session;
  removeStyle = utils.addStyle(STYLE_ID, CSS);
  document.addEventListener("click", onClick, true);
  const saved = await loadConfig();
  if (!active || token !== session) return;
  config = saved;
  unwatchSelect = utils.watch(SELECT_SELECTOR, () => ensureCard());
  removeFrameHook = utils.onFrame ? utils.onFrame(ensureCard) : null;
  ensureCard();
}

function onDisable() {
  if (saveTimer) writeConfig();
  releaseNative();
  active = false;
  session += 1;
  refreshing = false;
  document.removeEventListener("click", onClick, true);
  unwatchSelect?.();
  unwatchSelect = null;
  removeFrameHook?.();
  removeFrameHook = null;
  classObserver?.disconnect();
  classObserver = null;
  observedSelect = null;
  ownCard()?.remove();
  hideToast();
  removeStyle?.();
  removeStyle = null;
  page = "lobby";
  api = null;
}

export function init() {
  const registerWith = (utils) => {
    utils.registerPlugin({
      id: PLUGIN_ID,
      name: "Lobby Customizer",
      version,
      onEnable,
      onDisable,
    });
  };

  if (window.PerfectionistUtils) {
    registerWith(window.PerfectionistUtils);
    return;
  }
  addEventListener("perfectionist:utils-ready", (event) => registerWith(event.detail ?? window.PerfectionistUtils), {
    once: true,
  });
}