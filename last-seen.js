const PLUGIN_ID = "last-seen";
export const version = "1.1.1";

const FRIENDS_URI = "/lol-chat/v1/friends";
const STORE_KEY = "perfectionist:last-seen:cache";
const STYLE_ID = "perf-last-seen-style";
const ROW_SELECTOR = ".lol-social-roster-member";
const HOVERCARD_SELECTOR = ".hover-card-availability";
const TAG_CLASS = "perf-ls-ago";
const CARD_CLASS = "perf-ls-card";

// Riot keeps no "last online" time for friends, but every finished game is in their match history.
// The newest League or TFT game is the closest thing to when they were last on.
//
// The client answers match history requests one at a time (about half a second each), however many are sent,
// so speed comes from asking less: times are kept between launches and shown at once, the friends you can see
// are asked first, League is asked for everyone before TFT, and a time is only asked again once it is old.
const FRESH_MS = 30 * 60 * 1000;
const RETRY_MS = 5 * 60 * 1000;
const IN_FLIGHT = 3;
const DECORATE_DEBOUNCE_MS = 120;
const FRIENDS_RETRY_MS = 2000;
const FRIENDS_REFRESH_MS = 60 * 1000;

const CSS = `
.${TAG_CLASS} { color: #5b5a56; white-space: nowrap; }
.${TAG_CLASS}::before { content: "\\00a0·\\00a0"; }
.status-message-wrapper.offline:has(.${TAG_CLASS}) { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.${CARD_CLASS} { color: #a09b8c; white-space: nowrap; }
.${CARD_CLASS}::before { content: "\\00a0·\\00a0"; }`;

let api = null;
let active = false;
let removeStyle = null;
let unwatchers = [];
let unsubscribeFriends = null;
let observer = null;
let decorateTimer = null;
let saveTimer = null;
let friendsTimer = null;
let friends = [];
let friendsByName = new Map();
let friendsByRiotId = new Map();
// puuid -> { lol, tft, lolChecked, tftChecked, failed }; lol and tft are when that last game ended, 0 for none.
let cache = new Map();
// Visible friends first, then every other offline friend, then TFT for everyone.
const jobs = { high: [], low: [], tft: [] };
const pending = new Set();
let running = 0;

const hasDataStore = () => typeof DataStore !== "undefined" && typeof DataStore?.get === "function";

function option(key) {
  return api?.getOption?.(PLUGIN_ID, key) === true;
}

function loadCache() {
  try {
    const saved = hasDataStore() ? DataStore.get(STORE_KEY) : null;
    if (saved && typeof saved === "object") cache = new Map(Object.entries(saved));
  } catch {}
}

function saveCache() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      if (hasDataStore()) DataStore.set(STORE_KEY, Object.fromEntries(cache));
    } catch {}
  }, 2000);
}

function lastGame(puuid) {
  const entry = cache.get(puuid);
  if (!entry) return 0;
  return Math.max(Number(entry.lol) || 0, Number(entry.tft) || 0, Number(entry.at) || 0);
}

function ago(ms) {
  const minutes = Math.max(1, Math.floor((Date.now() - ms) / 60000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo`;
  return `${Math.floor(days / 365)}y`;
}

async function getJson(path) {
  const response = await fetch(path, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`${path} responded ${response.status}`);
  return response.json();
}

async function lastLeagueGame(puuid) {
  const data = await getJson(`/lol-match-history/v1/products/lol/${puuid}/matches?begIndex=0&endIndex=0`);
  const game = data?.games?.games?.[0];
  if (!game) return 0;
  const start = Number(game.gameCreation) || Date.parse(game.gameCreationDate) || 0;
  return start ? start + (Number(game.gameDuration) || 0) * 1000 : 0;
}

async function lastTftGame(puuid) {
  const data = await getJson(`/lol-match-history/v1/products/tft/${puuid}/matches?begin=0&count=1`);
  const game = data?.games?.[0]?.json;
  if (!game) return 0;
  const start = Number(game.game_datetime) || Number(game.gameCreation) || 0;
  return start ? start + (Number(game.game_length) || 0) * 1000 : 0;
}

function stale(checked, failed) {
  return !checked || Date.now() - checked > (failed ? RETRY_MS : FRESH_MS);
}

// League first for everyone, then TFT: one answer per friend shows up quickly, TFT only refines it.
function want(puuid, priority) {
  if (!puuid) return;
  const entry = cache.get(puuid) ?? {};
  const lolKey = `lol:${puuid}`;
  if (pending.has(lolKey)) {
    // Already waiting in the background: move it up when the friend is on screen.
    const at = priority === "high" ? jobs.low.indexOf(lolKey) : -1;
    if (at >= 0) jobs.high.push(...jobs.low.splice(at, 1));
  } else if (stale(entry.lolChecked, entry.failed)) {
    pending.add(lolKey);
    (priority === "high" ? jobs.high : jobs.low).push(lolKey);
  }
  const tftKey = `tft:${puuid}`;
  if (!pending.has(tftKey) && stale(entry.tftChecked, entry.failed)) {
    pending.add(tftKey);
    jobs.tft.push(tftKey);
  }
  pump();
}

function nextJob() {
  return jobs.high.shift() ?? jobs.low.shift() ?? jobs.tft.shift();
}

function pump() {
  while (active && running < IN_FLIGHT) {
    const key = nextJob();
    if (!key) return;
    const [product, puuid] = key.split(":");
    running += 1;
    (product === "lol" ? lastLeagueGame(puuid) : lastTftGame(puuid))
      .then((at) => {
        const entry = { ...(cache.get(puuid) ?? {}) };
        entry[product] = at;
        entry[`${product}Checked`] = Date.now();
        delete entry.failed;
        delete entry.at;
        cache.set(puuid, entry);
      })
      .catch(() => {
        const entry = { ...(cache.get(puuid) ?? {}) };
        entry[`${product}Checked`] = Date.now();
        entry.failed = true;
        cache.set(puuid, entry);
      })
      .finally(() => {
        running -= 1;
        pending.delete(key);
        saveCache();
        scheduleDecorate();
        pump();
      });
  }
}

function setFriends(list) {
  if (!Array.isArray(list)) return;
  friends = list;
  const byName = new Map();
  const duplicates = new Set();
  const byRiotId = new Map();
  for (const friend of list) {
    if (!friend?.puuid) continue;
    const name = (friend.gameName || friend.name || "").trim();
    if (name) {
      if (byName.has(name)) duplicates.add(name);
      byName.set(name, friend);
    }
    if (friend.gameName && friend.gameTag) byRiotId.set(`${friend.gameName}#${friend.gameTag}`.toLowerCase(), friend);
  }
  // Two friends with the same name can't be told apart from a row, so neither gets a time there.
  for (const name of duplicates) byName.delete(name);
  friendsByName = byName;
  friendsByRiotId = byRiotId;
  // Fetch every offline friend in the background, so scrolling or opening a group shows times right away.
  for (const friend of list) if (friend?.availability === "offline") want(friend.puuid, "low");
  scheduleDecorate();
}

function isOffline(friend) {
  return friend?.availability === "offline";
}

function label(friend) {
  const at = isOffline(friend) ? lastGame(friend.puuid) : 0;
  return at ? { text: `last game ${ago(at)} ago`, title: `Last game ended ${new Date(at).toLocaleString()}` } : null;
}

function paint(container, className, info) {
  let tag = container.querySelector(`:scope > .${className}`);
  if (!info) {
    tag?.remove();
    return;
  }
  if (!tag) {
    tag = document.createElement("span");
    tag.className = className;
    container.appendChild(tag);
  }
  if (tag.textContent !== info.text) tag.textContent = info.text;
  if (tag.title !== info.title) tag.title = info.title;
}

function decorateRows() {
  const showInList = option("inList");
  for (const row of document.querySelectorAll(ROW_SELECTOR)) {
    const wrapper = row.querySelector(".status-message-wrapper");
    if (!wrapper) continue;
    const offlineRow = row.classList.contains("offline") && wrapper.classList.contains("offline");
    const friend = offlineRow ? friendsByName.get(row.querySelector(".member-name")?.textContent?.trim() ?? "") : null;
    if (friend && isOffline(friend)) want(friend.puuid, "high");
    paint(wrapper, TAG_CLASS, showInList && friend ? label(friend) : null);
  }
  // A row that is not offline any more must never keep a time.
  for (const tag of document.querySelectorAll(`.${TAG_CLASS}`)) {
    const row = tag.closest(ROW_SELECTOR);
    if (!showInList || !row || !row.classList.contains("offline")) tag.remove();
  }
}

function cardFriend(card) {
  const root = card.closest(".hover-card-root-container, .hover-card-container") ?? card.parentElement;
  const name = root?.querySelector(".hover-card-game-name, .hover-card-name")?.textContent?.trim() ?? "";
  const tag = (root?.querySelector(".hover-card-game-tag-text, .hover-card-game-tag")?.textContent ?? "").replace(/^#/, "").trim();
  return (tag && friendsByRiotId.get(`${name}#${tag}`.toLowerCase())) || friendsByName.get(name) || null;
}

function decorateCards() {
  for (const card of document.querySelectorAll(HOVERCARD_SELECTOR)) {
    const friend = cardFriend(card);
    if (friend && isOffline(friend)) want(friend.puuid, "high");
    paint(card, CARD_CLASS, friend ? label(friend) : null);
  }
}

function decorate() {
  if (!active) return;
  decorateRows();
  decorateCards();
}

function scheduleDecorate() {
  if (!active || decorateTimer) return;
  decorateTimer = setTimeout(() => {
    decorateTimer = null;
    decorate();
  }, DECORATE_DEBOUNCE_MS);
}

const WATCHED = `.lol-social-roster, ${ROW_SELECTOR}, .hover-card-root-container, .hover-card-container, ${HOVERCARD_SELECTOR}`;

// Inside the friends list or a hover card.
function inside(node) {
  const element = node instanceof Element ? node : node?.parentElement;
  return Boolean(element?.closest(WATCHED));
}

// A new node that is, or holds, part of the friends list or a hover card.
function brings(node) {
  return node instanceof Element && Boolean(node.matches(WATCHED) || node.querySelector(WATCHED));
}

function isOurs(node) {
  return node instanceof Element && (node.classList.contains(TAG_CLASS) || node.classList.contains(CARD_CLASS));
}

function startObserver() {
  observer = new MutationObserver((records) => {
    // Our own tags change the page too; ignore those so decorating never feeds itself.
    for (const record of records) {
      if (isOurs(record.target)) continue;
      if (record.type === "attributes") {
        if (!(record.target instanceof Element) || !record.target.matches(`${ROW_SELECTOR}, .status-message-wrapper`)) continue;
      } else {
        const nodes = [...record.addedNodes, ...record.removedNodes];
        if (nodes.every(isOurs)) continue;
        if (!inside(record.target) && ![...record.addedNodes].some(brings)) continue;
      }
      scheduleDecorate();
      return;
    }
  });
  // Class changes matter: that is how a row turns from offline to online.
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
}

function onEnable(utils) {
  api = utils;
  active = true;
  loadCache();
  removeStyle = utils.addStyle(STYLE_ID, CSS);
  startObserver();
  unwatchers = [utils.watch(ROW_SELECTOR, scheduleDecorate), utils.watch(HOVERCARD_SELECTOR, scheduleDecorate)];
  try {
    unsubscribeFriends = utils.subscribe(FRIENDS_URI, (raw) => {
      const list = Array.isArray(raw) ? raw : raw?.data;
      if (Array.isArray(list) && list.length > 0) setFriends(list);
      else scheduleFriends(300);
    });
  } catch {}
  scheduleFriends(0);
  scheduleDecorate();
}

// At startup chat is often not ready yet and the list comes back empty or fails, so keep asking until it is there.
// After that, a slow refresh catches presence changes the push missed.
function scheduleFriends(delay) {
  clearTimeout(friendsTimer);
  friendsTimer = setTimeout(loadFriends, delay);
}

async function loadFriends() {
  if (!active) return;
  let list = null;
  try {
    list = await getJson(FRIENDS_URI);
  } catch {}
  if (!active) return;
  if (Array.isArray(list) && list.length > 0) {
    setFriends(list);
    scheduleFriends(FRIENDS_REFRESH_MS);
  } else {
    scheduleFriends(FRIENDS_RETRY_MS);
  }
}

function onDisable() {
  active = false;
  clearTimeout(decorateTimer);
  decorateTimer = null;
  clearTimeout(friendsTimer);
  friendsTimer = null;
  for (const unwatch of unwatchers) unwatch?.();
  unwatchers = [];
  unsubscribeFriends?.();
  unsubscribeFriends = null;
  observer?.disconnect();
  observer = null;
  jobs.high.length = 0;
  jobs.low.length = 0;
  jobs.tft.length = 0;
  pending.clear();
  removeStyle?.();
  removeStyle = null;
  for (const tag of document.querySelectorAll(`.${TAG_CLASS}, .${CARD_CLASS}`)) tag.remove();
  friends = [];
  api = null;
}

function onOptionChange() {
  scheduleDecorate();
}

export function init() {
  const registerWith = (utils) => {
    utils.registerPlugin({
      id: PLUGIN_ID,
      name: "Last Seen",
      version,
      options: [
        {
          key: "inList",
          label: "Show in the friends list",
          description: "Turn off to show it only when you hover a friend.",
          default: true,
        },
      ],
      onEnable,
      onDisable,
      onOptionChange,
    });
  };

  if (window.PerfectionistUtils) {
    registerWith(window.PerfectionistUtils);
    return;
  }
  addEventListener("perfectionist:utils-ready", (e) => registerWith(e.detail ?? window.PerfectionistUtils), { once: true });
}
