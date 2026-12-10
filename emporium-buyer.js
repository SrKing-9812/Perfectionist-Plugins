const PLUGIN_ID = "emporium-buyer";
export const version = "1.4.1";

const STORE_KEY = "perfectionist:emporium-buyer";
const CHECK_MS = 800;
const CONFIRM_MS = 6000;
const BAR_HIDE_MS = 5000;
const BUY_GAP_MS = 1500;
const BUY_RETRY_MS = [2000, 4000, 8000];
const BATCH_SIZE = 25;
const VERIFY_MS = [800, 1200, 2000];
const PURCHASABLE_URI = "/lol-purchase-widget/v1/purchasable-item";
const BUY_URI = "/lol-purchase-widget/v2/purchaseItems";
const WALLET_URI = "/lol-inventory/v1/wallet/lol_blue_essence";
const SKINS_URI = "/lol-game-data/assets/v1/skins.json";
const PANEL_ID = "perf-eb-panel";
const BAR_ID = "perf-eb-bar";
const STYLE_ID = "perf-eb-style";
const CLICK = Symbol("perf-eb-click");
const HARMLESS_ERRORS = new Set(["validation.item.not.enough.currency"]);

const isChroma = (i) => i.inventoryType === "CHAMPION_SKIN" && i.subInventoryType === "RECOLOR";
const CATEGORIES = [
  { key: "chromas", label: "Chromas", on: true, match: isChroma },
  { key: "icons", label: "Icons", on: true, match: (i) => i.inventoryType === "SUMMONER_ICON" },
  { key: "wards", label: "Wards", on: true, match: (i) => i.inventoryType === "WARD_SKIN" },
  { key: "emotes", label: "Emotes", on: true, match: (i) => i.inventoryType === "EMOTE" },
  { key: "skins", label: "Skins", on: false, match: (i) => i.inventoryType === "CHAMPION_SKIN" && i.subInventoryType !== "RECOLOR" },
  { key: "titles", label: "Titles and banners", on: false, match: (i) => i.inventoryType === "ACHIEVEMENT_TITLE" || i.inventoryType === "REGALIA_BANNER" },
  { key: "mystery", label: "Mystery boxes", on: false, match: (i) => i.inventoryType === "HEXTECH_CRAFTING" || i.inventoryType === "MYSTERY" },
];

const DEFAULTS = {
  categories: Object.fromEntries(CATEGORIES.map((c) => [c.key, c.on])),
  excludedChampions: [],
  maxPrice: 10000,
  keepBe: 0,
  setMode: false,
};

const CSS = `
#${PANEL_ID} { margin: 18px 0 0 !important; padding: 14px 0 0 !important; border-top: 1px solid #1e282d !important;
  font-family: "LoL Body", "Spiegel", Arial, sans-serif !important; color: #a09b8c !important; font-size: 12px !important; }
#${PANEL_ID} .perf-eb-title { font-family: "LoL Display", "Beaufort for LOL", serif !important; font-weight: 700 !important;
  letter-spacing: 1px !important; color: #f0e6d2 !important; font-size: 13px !important; text-transform: uppercase !important; margin: 0 0 10px !important; }
#${PANEL_ID} .perf-eb-sub { margin: 14px 0 8px !important; color: #c8aa6e !important; font-size: 11px !important; letter-spacing: 0.5px !important; text-transform: uppercase !important; }
#${PANEL_ID} .perf-eb-row > span { white-space: nowrap !important; }
#${PANEL_ID} .checkbox-wrapper > span { display: block !important; overflow: hidden !important; width: auto !important; }
#${PANEL_ID} .perf-eb-row { display: flex !important; align-items: center !important; justify-content: space-between !important; gap: 8px !important; margin: 10px 0 0 !important; }
#${PANEL_ID} input[type="number"], #${PANEL_ID} input[type="text"] { height: 26px !important; box-sizing: border-box !important;
  background: #010a13 !important; color: #f0e6d2 !important; border: 1px solid #463714 !important; padding: 2px 6px !important;
  font: inherit !important; margin: 0 !important; }
#${PANEL_ID} .perf-eb-row input { flex: 0 0 72px !important; width: 72px !important; text-align: right !important; }
#${PANEL_ID} .perf-eb-row input::-webkit-outer-spin-button, #${PANEL_ID} .perf-eb-row input::-webkit-inner-spin-button { -webkit-appearance: none !important; appearance: none !important; margin: 0 !important; }
#${PANEL_ID} .perf-eb-champs { margin: 0 !important; }
#${PANEL_ID} .perf-eb-champs input[type="text"] { width: 100% !important; margin: 0 0 6px !important; }
#${PANEL_ID} .perf-eb-champ-list { max-height: 210px !important; overflow-y: auto !important; padding: 4px 0 0 !important; }
#${PANEL_ID} .perf-eb-champ-list .checkbox-wrapper { margin-bottom: 4px !important; }
#${PANEL_ID} .perf-eb-buttons, #${PANEL_ID} .perf-eb-mini { display: flex !important; gap: 6px !important; margin: 14px 0 0 !important; }
#${PANEL_ID} .perf-eb-mini { margin: 0 0 6px !important; }
#${PANEL_ID} button, #${BAR_ID} button { flex: 1 1 auto !important; min-height: 32px !important; padding: 6px 10px !important; cursor: pointer !important;
  background: #1e2328 !important; color: #cdbe91 !important; border: 2px solid #785a28 !important;
  font-family: "LoL Display", "Beaufort for LOL", serif !important; font-weight: 700 !important; font-size: 12px !important;
  letter-spacing: 0.5px !important; text-transform: uppercase !important; }
#${PANEL_ID} .perf-eb-mini button { min-height: 24px !important; padding: 2px 8px !important; font-size: 11px !important; border-width: 1px !important; }
#${PANEL_ID} button:hover:not(:disabled), #${BAR_ID} button:hover { color: #f0e6d2 !important; border-color: #c8aa6e !important; }
#${BAR_ID} button:disabled, #${PANEL_ID} button:disabled { color: #5c5b57 !important; border-color: #3c3c41 !important; cursor: default !important; }
#${PANEL_ID} button.perf-eb-confirm, #${BAR_ID} button.perf-eb-confirm { border-color: #c8aa6e !important; color: #f0e6d2 !important; background: #3c2e14 !important; }
#${PANEL_ID} .perf-eb-status { margin: 8px 0 0 !important; line-height: 1.4 !important; min-height: 16px !important; }
#${PANEL_ID} .perf-eb-status.is-error, #${BAR_ID} .is-error { color: #e84057 !important; }
#${BAR_ID} { position: fixed !important; left: 50% !important; bottom: 24px !important; transform: translateX(-50%) !important; z-index: 99999 !important;
  display: flex !important; align-items: center !important; gap: 12px !important; padding: 12px 16px !important; max-width: 80% !important;
  background: #010a13 !important; border: 2px solid #785a28 !important; box-shadow: 0 0 24px rgba(0,0,0,0.8) !important;
  font-family: "LoL Body", "Spiegel", Arial, sans-serif !important; color: #f0e6d2 !important; font-size: 13px !important; }
#${BAR_ID} button { flex: 0 0 auto !important; }
.perf-eb-set-mode .items-grid .item:not(.disabled) { cursor: copy !important; }
.items-grid .item.perf-eb-bought { opacity: 0.3 !important; pointer-events: none !important; transition: opacity 0.2s !important; }
.sidebar-content.perf-eb-scroll { overflow-y: auto !important; overflow-x: hidden !important; box-sizing: border-box !important;
  height: 100% !important; max-height: 100% !important; padding-bottom: 28px !important; }
.sidebar-content.perf-eb-scroll { margin-left: 27px !important; margin-right: 0 !important; width: calc(100% - 44px) !important; }
.sidebar-content.perf-eb-scroll::-webkit-scrollbar { width: 0 !important; height: 0 !important; }
.sidebar.perf-eb-thumb-host { position: relative !important; }
.perf-eb-thumb { position: absolute !important; right: 0 !important; width: 3px !important; border-radius: 2px !important;
  background: #785a28 !important; opacity: 0 !important; transition: opacity 0.3s !important; pointer-events: none !important; z-index: 5 !important; }
.perf-eb-thumb.is-visible { opacity: 0.9 !important; transition: opacity 0.1s !important; }
#${PANEL_ID} .perf-eb-champ-list::-webkit-scrollbar { width: 3px !important; }
#${PANEL_ID} .perf-eb-champ-list::-webkit-scrollbar-thumb { background: #785a28 !important; border-radius: 2px !important; }
#${PANEL_ID} .perf-eb-champ-list::-webkit-scrollbar-track { background: transparent !important; }`;

let api = null;
let active = false;
let settings = structuredClone(DEFAULTS);
let checkTimer = null;
let confirmTimer = null;
let barTimer = null;
let confirming = false;
let running = false;
let stopRequested = false;
const queue = [];
const prefetched = new Map();
const PREFETCH_MS = 20 * 1000;
const pendingIds = new Set();
let champsOpen = false;
let champFilter = "";
let status = { text: "", error: false };
let chromaParents = null;
const boughtIds = new Set();
const reduxCache = new WeakMap();
const hookedDocs = new WeakSet();

const hasDataStore = () => typeof DataStore !== "undefined" && typeof DataStore?.get === "function";
const formatBe = (n) => `${Math.round(n).toLocaleString("en-US")} BE`;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function loadSettings() {
  let saved = null;
  try {
    saved = hasDataStore() ? DataStore.get(STORE_KEY) : null;
    if (typeof saved === "string") saved = JSON.parse(saved);
  } catch {}
  settings = {
    categories: { ...DEFAULTS.categories, ...(saved?.categories ?? {}) },
    excludedChampions: Array.isArray(saved?.excludedChampions) ? saved.excludedChampions.filter(Number.isFinite) : [],
    maxPrice: Number.isFinite(saved?.maxPrice) ? saved.maxPrice : DEFAULTS.maxPrice,
    keepBe: Number.isFinite(saved?.keepBe) ? saved.keepBe : DEFAULTS.keepBe,
    setMode: saved?.setMode === true,
  };
}

function saveSettings() {
  try {
    if (hasDataStore()) DataStore.set(STORE_KEY, settings);
  } catch {}
}

function storeFrame() {
  for (const frame of document.querySelectorAll("iframe")) {
    try {
      const doc = frame.contentDocument;
      if (doc?.querySelector(".store-app-wrapper")) return doc;
    } catch {}
  }
  return null;
}

function reduxOf(doc) {
  const cached = reduxCache.get(doc);
  if (cached) return cached;
  const root = doc.querySelector(".store-app-wrapper");
  const fiberKey = root && Object.keys(root).find((key) => key.startsWith("__reactFiber"));
  let fiber = fiberKey ? root[fiberKey] : null;
  while (fiber) {
    const props = fiber.memoizedProps;
    const store = props?.store?.getState ? props.store : props?.value?.store?.getState ? props.value.store : null;
    if (store) {
      reduxCache.set(doc, store);
      return store;
    }
    fiber = fiber.return;
  }
  return null;
}

function currentState() {
  const doc = storeFrame();
  return doc ? reduxOf(doc)?.getState?.() ?? null : null;
}

function onEmporium(state) {
  return String(state?.navigation?.activeLink ?? "").startsWith("emporium");
}

function emporiumItems(state) {
  const catalog = state?.items?.catalog;
  return Array.isArray(catalog) ? catalog.filter((item) => item?.sale?.ip > 0) : [];
}

function buyable(item) {
  if (item.owned || item.filterTags?.includes("owned") || boughtIds.has(item.itemId)) return false;
  return !item.requiresSkin && !item.requiresChampion && item.purchasableByIp !== false;
}

function championOf(item) {
  const id = item.parentItem?.inventoryType === "CHAMPION" ? item.parentItem.itemId : item.parentItemId;
  return Number.isFinite(id) ? id : null;
}

function wanted(state) {
  const picked = CATEGORIES.filter((c) => settings.categories[c.key]);
  const excluded = new Set(settings.excludedChampions);
  return emporiumItems(state)
    .filter((item) => {
      if (!buyable(item)) return false;
      if (settings.maxPrice > 0 && item.sale.ip > settings.maxPrice) return false;
      const champion = item.inventoryType === "CHAMPION_SKIN" ? championOf(item) : null;
      if (champion !== null && excluded.has(champion)) return false;
      return picked.some((c) => c.match(item));
    })
    .sort((a, b) => a.sale.ip - b.sale.ip);
}

function champions(state) {
  const byId = new Map();
  for (const item of emporiumItems(state)) {
    if (item.inventoryType !== "CHAMPION_SKIN" || !buyable(item)) continue;
    const id = championOf(item);
    if (id !== null && !byId.has(id)) byId.set(id, item.parent || `Champion ${id}`);
  }
  return [...byId].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
}

function balance(state) {
  const ip = state?.settings?.player?.ip;
  return Number.isFinite(ip) ? ip : null;
}

function loadChromaParents() {
  if (!chromaParents) {
    chromaParents = api.lcu
      .get(SKINS_URI)
      .then((skins) => {
        const map = new Map();
        for (const skin of Object.values(skins ?? {})) {
          for (const chroma of skin?.chromas ?? []) map.set(chroma.id, { id: skin.id, name: skin.name });
        }
        return map;
      })
      .catch(() => {
        chromaParents = null;
        return new Map();
      });
  }
  return chromaParents;
}

async function beOption(item) {
  const query = `?inventoryType=${encodeURIComponent(item.inventoryType)}&itemId=${encodeURIComponent(item.itemId)}`;
  const data = await api.lcu.get(`${PURCHASABLE_URI}${query}`).catch(() => null);
  if (!data || data.item?.owned) return null;
  const errors = (data.validationErrors ?? []).map((e) => e?.id).filter((id) => id && !HARMLESS_ERRORS.has(id));
  if (errors.length > 0) return null;
  for (const option of data.purchaseOptions ?? []) {
    const details = option?.priceDetails ?? [];
    if (details.length !== 1) continue;
    const detail = details[0];
    if (detail?.itemKey?.itemId === item.itemId && detail.price?.currencyType === "IP" && detail.price.purchasable) return detail;
  }
  return null;
}

function prefetch(items) {
  const now = Date.now();
  for (const item of items) {
    const hit = prefetched.get(item.itemId);
    if (hit && now - hit.at < PREFETCH_MS) continue;
    prefetched.set(item.itemId, { at: now, promise: beOption(item) });
  }
}

function checkedOption(item) {
  const hit = prefetched.get(item.itemId);
  prefetched.delete(item.itemId);
  return hit && Date.now() - hit.at < PREFETCH_MS ? hit.promise : beOption(item);
}

function markBought(doc) {
  if (!doc) return;
  for (const tile of doc.querySelectorAll(".items-grid .item:not(.perf-eb-bought)")) {
    const item = itemFromTile(tile);
    if (item && boughtIds.has(item.itemId)) tile.classList.add("perf-eb-bought");
  }
}

async function wallet() {
  const data = await api.lcu.get(WALLET_URI).catch(() => null);
  const value = data?.lol_blue_essence ?? data;
  return Number.isFinite(value) ? value : null;
}

function purchaseLine(detail, price) {
  return {
    itemKey: { inventoryType: detail.itemKey.inventoryType, itemId: detail.itemKey.itemId },
    purchaseCurrencyInfo: { currencyType: "IP", price, purchasable: true },
    source: "store",
    featuredSection: "",
    quantity: 1,
  };
}

async function buyWithRetry(item, detail, price) {
  const body = { items: [purchaseLine(detail, price)] };
  for (let attempt = 0; ; attempt++) {
    if (stopRequested || !active) return false;
    try {
      await api.lcu.send("POST", BUY_URI, body);
      boughtIds.add(item.itemId);
      return true;
    } catch (error) {
      if (await ownsItem(item)) {
        boughtIds.add(item.itemId);
        return true;
      }
      if (attempt >= BUY_RETRY_MS.length || !active || stopRequested) {
        console.warn("[Emporium Buyer] Could not buy", item.name, error);
        return false;
      }
      await pause(BUY_RETRY_MS[attempt]);
      if (stopRequested) return false;
    }
  }
}

function requestStop() {
  if (!running || stopRequested) return;
  stopRequested = true;
  setStatus("Stopping…");
  const doc = storeFrame();
  doc?.querySelectorAll(`#${PANEL_ID} .perf-eb-buttons button, #${BAR_ID} button`).forEach((button) => {
    button.disabled = true;
    button.textContent = "Stopping…";
  });
}

async function pause(ms) {
  const end = Date.now() + ms;
  while (!stopRequested && active && Date.now() < end) await sleep(Math.min(100, end - Date.now()));
}

async function stillMissing(entries) {
  let missing = entries;
  if (missing.length === 0) return missing;
  for (const wait of VERIFY_MS) {
    await pause(wait);
    if (stopRequested) break;
    const owned = await Promise.all(missing.map((entry) => ownsItem(entry.item)));
    missing = missing.filter((_, index) => !owned[index]);
    if (missing.length === 0) break;
  }
  return missing;
}

async function ownsItem(item) {
  const query = `?inventoryType=${encodeURIComponent(item.inventoryType)}&itemId=${encodeURIComponent(item.itemId)}`;
  const data = await api.lcu.get(`${PURCHASABLE_URI}${query}`).catch(() => null);
  return Boolean(data?.item?.owned || data?.validationErrors?.some((e) => e?.id === "validation.item.owned"));
}

function refreshStore() {
  const frame = [...document.querySelectorAll("iframe")].find((f) => {
    try {
      return f.contentDocument === storeFrame();
    } catch {
      return false;
    }
  });
  frame?.contentWindow?.postMessage({ type: "RClientWindowMessenger", messageType: "lcuPawModalSuccess", data: { transactionIds: [] } }, "*");
}

function startPurchases(items) {
  const fresh = items.filter((item) => !pendingIds.has(item.itemId) && !boughtIds.has(item.itemId));
  if (!fresh.length) return false;
  for (const item of fresh) pendingIds.add(item.itemId);
  if (running) {
    queue.push(fresh);
    return true;
  }
  runPurchases(fresh);
  return true;
}

async function runPurchases(items) {
  running = true;
  stopRequested = false;
  tick();
  let bought = 0;
  let spent = 0;
  let skipped = 0;
  let budgetHit = false;
  let be = await wallet();
  try {
    const ready = [];
    setStatus(`Checking ${items.length} ${items.length === 1 ? "item" : "items"}…`);
    const details = await Promise.all(items.map((item) => checkedOption(item)));
    for (let index = 0; index < items.length; index++) {
      const item = items[index];
      const detail = details[index];
      const price = detail?.price?.price;
      if (!detail || !Number.isFinite(price) || price !== item.sale.ip) {
        if (!detail && (await ownsItem(item))) boughtIds.add(item.itemId);
        else skipped++;
        continue;
      }
      if (be !== null && be - price < settings.keepBe) {
        budgetHit = true;
        break;
      }
      if (be !== null) be -= price;
      ready.push({ item, detail, price });
    }

    for (let offset = 0; offset < ready.length; offset += BATCH_SIZE) {
      if (!active || stopRequested) break;
      const batch = ready.slice(offset, offset + BATCH_SIZE);
      setStatus(`Buying ${Math.min(offset + batch.length, ready.length)} of ${ready.length}…`);
      let receipt = null;
      try {
        receipt = await api.lcu.send("POST", BUY_URI, { items: batch.map(({ detail, price }) => purchaseLine(detail, price)) });
      } catch (error) {
        console.warn("[Emporium Buyer] Batch purchase failed, buying one by one", error);
      }
      const done = new Set(
        (receipt?.items ?? []).filter((line) => line?.transactionId).map((line) => line.itemKey?.itemId),
      );
      for (const id of done) boughtIds.add(id);
      markBought(storeFrame());
      const missing = await stillMissing(batch.filter((entry) => !done.has(entry.item.itemId)));
      for (const entry of batch) {
        if (!missing.includes(entry)) {
          boughtIds.add(entry.item.itemId);
          bought++;
          spent += entry.price;
          continue;
        }
        if (!active || stopRequested) break;
        setStatus(`Buying ${entry.item.name}…`);
        if (await buyWithRetry(entry.item, entry.detail, entry.price)) {
          bought++;
          spent += entry.price;
        } else {
          skipped++;
        }
        await pause(BUY_GAP_MS);
      }
    }
  } finally {
    running = false;
    for (const item of items) pendingIds.delete(item.itemId);
  }
  markBought(storeFrame());
  if (bought > 0) refreshStore();
  const parts = [`Bought ${bought} for ${formatBe(spent)}.`];
  if (skipped) parts.push(`${skipped} skipped.`);
  if (budgetHit) parts.push(`Stopped to keep ${formatBe(settings.keepBe)}.`);
  const stopped = stopRequested;
  if (stopped) {
    parts.unshift("Stopped.");
    for (const next of queue.splice(0)) for (const item of next) pendingIds.delete(item.itemId);
  }
  stopRequested = false;
  setStatus(parts.join(" "));
  tick();
  if (!stopped && active && queue.length) runPurchases(queue.shift());
}

function setStatus(text, error = false) {
  if (running && queue.length) text += ` ${queue.length} more queued.`;
  status = { text, error };
  const doc = storeFrame();
  const node = doc?.querySelector(`#${PANEL_ID} .perf-eb-status`);
  if (node) {
    node.textContent = text;
    node.classList.toggle("is-error", error);
  }
  const bar = doc?.getElementById(BAR_ID);
  if (bar && bar.dataset.mode === "progress") {
    bar.querySelector(".perf-eb-bar-text").textContent = text;
    if (!running && !queue.length) {
      bar.querySelectorAll("button").forEach((b) => b.remove());
      hideBarSoon();
    }
  }
}

function cancelConfirm() {
  confirming = false;
  clearTimeout(confirmTimer);
  confirmTimer = null;
}

function checkbox(doc, id, text, checked, onChange) {
  const wrapper = doc.createElement("div");
  wrapper.className = "checkbox-wrapper perf-eb-check";
  const box = doc.createElement("input");
  box.type = "checkbox";
  box.id = id;
  box.checked = checked;
  const label = doc.createElement("label");
  label.htmlFor = id;
  label.textContent = text;
  const span = doc.createElement("span");
  span.textContent = text;
  wrapper.append(box, label, span);
  wrapper[CLICK] = () => {
    box.checked = !box.checked;
    onChange(box.checked);
  };
  return wrapper;
}

function makeButton(doc, parent, text, onClick, className = "") {
  const node = doc.createElement("button");
  node.type = "button";
  node.textContent = text;
  if (className) node.className = className;
  node[CLICK] = onClick;
  parent.append(node);
  return node;
}

function settingsChanged() {
  saveSettings();
  cancelConfirm();
  tick();
}

function renderChampions(doc, state) {
  const host = doc.querySelector(`#${PANEL_ID} .perf-eb-champs`);
  if (!host) return;
  const list = champions(state);
  const excluded = new Set(settings.excludedChampions);
  const off = list.filter((c) => excluded.has(c.id)).length;
  const toggle = host.querySelector(".perf-eb-champ-toggle");
  toggle.textContent = `${off ? `${list.length - off} of ${list.length}` : `All ${list.length}`} champions · ${champsOpen ? "Hide" : "Choose"}`;
  const body = host.querySelector(".perf-eb-champ-body");
  body.style.display = champsOpen ? "" : "none";
  if (!champsOpen) return;
  const listNode = body.querySelector(".perf-eb-champ-list");
  const needle = champFilter.trim().toLowerCase();
  listNode.replaceChildren(
    ...list
      .filter((c) => !needle || c.name.toLowerCase().includes(needle))
      .map((c) =>
        checkbox(doc, `perf-eb-champ-${c.id}`, c.name, !excluded.has(c.id), (checked) => {
          const set = new Set(settings.excludedChampions);
          if (checked) set.delete(c.id);
          else set.add(c.id);
          settings.excludedChampions = [...set];
          settingsChanged();
        }),
      ),
  );
}

function render(doc, state) {
  const panel = doc.getElementById(PANEL_ID);
  if (!panel) return;
  doc.documentElement.classList.toggle("perf-eb-set-mode", settings.setMode);
  renderChampions(doc, state);
  const items = wanted(state);
  const total = items.reduce((sum, item) => sum + item.sale.ip, 0);
  const be = balance(state);
  const buttons = panel.querySelector(".perf-eb-buttons");
  buttons.replaceChildren();

  if (running) {
    const stop = makeButton(doc, buttons, stopRequested ? "Stopping…" : "Stop", requestStop);
    stop.disabled = stopRequested;
    return;
  }
  if (confirming) {
    makeButton(doc, buttons, `Confirm ${formatBe(total)}`, () => {
      cancelConfirm();
      startPurchases(items);
    }, "perf-eb-confirm");
    makeButton(doc, buttons, "Cancel", () => {
      cancelConfirm();
      tick();
    });
    return;
  }
  const label = items.length ? `Buy ${items.length} · ${formatBe(total)}` : "Nothing to buy";
  const buy = makeButton(doc, buttons, label, () => {
    prefetch(items);
    confirming = true;
    clearTimeout(confirmTimer);
    confirmTimer = setTimeout(() => {
      cancelConfirm();
      tick();
    }, CONFIRM_MS);
    const limit = settings.keepBe > 0 ? `before you go under ${formatBe(settings.keepBe)}` : "when your BE runs out";
    setStatus(be !== null && be - total < settings.keepBe ? `You have ${formatBe(be)}. It buys the cheapest first and stops ${limit}.` : "");
    tick();
  });
  buy.disabled = items.length === 0;
}

function buildPanel(doc) {
  const panel = doc.createElement("div");
  panel.id = PANEL_ID;
  const title = doc.createElement("div");
  title.className = "perf-eb-title";
  title.textContent = "Auto-buy";
  panel.append(title);

  for (const category of CATEGORIES) {
    panel.append(
      checkbox(doc, `perf-eb-${category.key}`, category.label, Boolean(settings.categories[category.key]), (checked) => {
        settings.categories[category.key] = checked;
        settingsChanged();
      }),
    );
  }

  const champs = doc.createElement("div");
  champs.className = "perf-eb-champs";
  const sub = doc.createElement("div");
  sub.className = "perf-eb-sub";
  const toggle = doc.createElement("a");
  toggle.className = "perf-eb-champ-toggle";
  toggle.href = "#";
  toggle.style.color = "inherit";
  toggle[CLICK] = () => {
    champsOpen = !champsOpen;
    tick();
  };
  sub.append(toggle);
  const body = doc.createElement("div");
  body.className = "perf-eb-champ-body";
  const search = doc.createElement("input");
  search.type = "text";
  search.placeholder = "Search champions";
  search.value = champFilter;
  search.addEventListener("input", () => {
    champFilter = search.value;
    tick();
  });
  const mini = doc.createElement("div");
  mini.className = "perf-eb-mini";
  makeButton(doc, mini, "All", () => {
    settings.excludedChampions = [];
    settingsChanged();
  });
  makeButton(doc, mini, "None", () => {
    settings.excludedChampions = champions(currentState()).map((c) => c.id);
    settingsChanged();
  });
  const list = doc.createElement("div");
  list.className = "perf-eb-champ-list";
  body.append(search, mini, list);
  champs.append(sub, body);
  panel.append(champs);

  const numberRow = (text, key, hint) => {
    const row = doc.createElement("label");
    row.className = "perf-eb-row";
    row.title = hint;
    const input = doc.createElement("input");
    input.type = "number";
    input.min = "0";
    input.step = "500";
    input.value = String(settings[key]);
    input.addEventListener("change", () => {
      const value = Math.max(0, Math.floor(Number(input.value) || 0));
      input.value = String(value);
      settings[key] = value;
      settingsChanged();
    });
    row.append(doc.createTextNode(text), input);
    panel.append(row);
  };
  numberRow("Max price", "maxPrice", "Most BE to pay for one item. 0 means no limit.");
  numberRow("Keep at least", "keepBe", "Stops buying before your BE drops under this.");

  const setSub = doc.createElement("div");
  setSub.className = "perf-eb-sub";
  setSub.textContent = "Click to buy";
  panel.append(
    setSub,
    checkbox(doc, "perf-eb-set-mode", "Click a chroma to buy its whole set", settings.setMode, (checked) => {
      settings.setMode = checked;
      settingsChanged();
    }),
  );

  const buttons = doc.createElement("div");
  buttons.className = "perf-eb-buttons";
  const statusNode = doc.createElement("div");
  statusNode.className = "perf-eb-status";
  statusNode.textContent = status.text;
  statusNode.classList.toggle("is-error", status.error);
  panel.append(buttons, statusNode);
  return panel;
}

function itemFromTile(tile) {
  const key = Object.keys(tile).find((k) => k.startsWith("__reactFiber"));
  let fiber = key ? tile[key] : null;
  for (let depth = 0; fiber && depth < 4; depth++, fiber = fiber.return) {
    const item = fiber.memoizedProps?.item;
    if (item?.itemKey) return item;
  }
  return null;
}

function hideBarSoon() {
  clearTimeout(barTimer);
  barTimer = setTimeout(() => storeFrame()?.getElementById(BAR_ID)?.remove(), BAR_HIDE_MS);
}

function showBar(doc, text, { error = false, confirm = null } = {}) {
  clearTimeout(barTimer);
  doc.getElementById(BAR_ID)?.remove();
  const bar = doc.createElement("div");
  bar.id = BAR_ID;
  bar.dataset.mode = confirm ? "confirm" : "info";
  const label = doc.createElement("span");
  label.className = "perf-eb-bar-text";
  label.textContent = text;
  label.classList.toggle("is-error", error);
  bar.append(label);
  if (confirm) {
    makeButton(doc, bar, "Buy", () => {
      bar.dataset.mode = "progress";
      bar.querySelectorAll("button").forEach((b) => b.remove());
      makeButton(doc, bar, "Stop", requestStop);
      confirm();
    }, "perf-eb-confirm");
    makeButton(doc, bar, "Cancel", () => bar.remove());
  } else {
    hideBarSoon();
  }
  doc.body.append(bar);
}

function onFrameWheel(event) {
  if (!active) return;
  const sidebar = event.target?.nodeType === 1 ? event.target.closest(".sidebar-content.perf-eb-scroll") : null;
  if (!sidebar || sidebar.scrollHeight <= sidebar.clientHeight) return;
  const list = event.target.closest(".perf-eb-champ-list");
  const scroller = list && list.scrollHeight > list.clientHeight ? list : sidebar;
  event.preventDefault();
  event.stopPropagation();
  const step = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
  scroller.scrollTop += step;
}

function onFrameClick(event) {
  if (!active) return;
  for (let node = event.target; node && node.nodeType === 1; node = node.parentElement) {
    if (typeof node[CLICK] === "function") {
      event.preventDefault();
      event.stopPropagation();
      node[CLICK]();
      return;
    }
  }
  onTileClick(event);
}

async function onTileClick(event) {
  if (!active || !settings.setMode) return;
  const tile = event.target?.nodeType === 1 ? event.target.closest(".items-grid .item") : null;
  if (!tile) return;
  const doc = tile.ownerDocument;
  const item = itemFromTile(tile);
  if (!item || !isChroma(item)) return;
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();
  const parents = await loadChromaParents();
  const skin = parents.get(item.itemId);
  if (!skin) {
    showBar(doc, `Couldn't find the skin of ${item.name}.`, { error: true });
    return;
  }
  if (item.requiresSkin) {
    showBar(doc, `You don't own ${skin.name}, so its chromas can't be bought with BE.`, { error: true });
    return;
  }
  const state = currentState();
  const set = emporiumItems(state)
    .filter((i) => isChroma(i) && buyable(i) && parents.get(i.itemId)?.id === skin.id)
    .sort((a, b) => a.sale.ip - b.sale.ip);
  if (set.length === 0) {
    showBar(doc, `You already have every ${skin.name} chroma the Emporium sells.`);
    return;
  }
  if (running) {
    if (!startPurchases(set)) return;
    const label = doc.querySelector(`#${BAR_ID} .perf-eb-bar-text`);
    if (label) label.textContent = `Queued ${skin.name}. ${queue.length} waiting.`;
    else showBar(doc, `Queued ${skin.name}. ${queue.length} waiting.`);
    return;
  }
  prefetch(set);
  const total = set.reduce((sum, i) => sum + i.sale.ip, 0);
  const noun = set.length === 1 ? "chroma" : "chromas";
  const be = await wallet();
  if (be !== null && settings.keepBe > 0 && be - total < settings.keepBe) {
    const fits = set.reduce((acc, i) => (acc.sum + i.sale.ip <= be - settings.keepBe ? { n: acc.n + 1, sum: acc.sum + i.sale.ip } : acc), { n: 0, sum: 0 });
    const keep = formatBe(settings.keepBe);
    if (fits.n === 0) {
      showBar(doc, `Buying ${set.length} ${skin.name} ${noun} (${formatBe(total)}) would take you under your ${keep} minimum. Lower "Keep at least" to buy them.`, { error: true });
      return;
    }
    showBar(doc, `Only ${fits.n} of ${set.length} ${skin.name} chromas fit above your ${keep} minimum. Buy those ${fits.n} for ${formatBe(fits.sum)}?`, { confirm: () => startPurchases(set) });
    return;
  }
  showBar(doc, `Buy ${set.length} ${skin.name} ${noun} for ${formatBe(total)}?`, { confirm: () => startPurchases(set) });
}

function hookDoc(doc) {
  if (hookedDocs.has(doc)) return;
  hookedDocs.add(doc);
  doc.defaultView.addEventListener("click", onFrameClick, true);
  doc.defaultView.addEventListener("wheel", onFrameWheel, { capture: true, passive: false });
}

const SCROLL_HOOKED = Symbol("perf-eb-scroll-hooked");
let thumbTimer = null;
const THUMB_PX = 36;

function ensureThumb(doc, host) {
  const sidebar = host.parentElement;
  if (!sidebar) return;
  sidebar.classList.add("perf-eb-thumb-host");
  let thumb = sidebar.querySelector(":scope > .perf-eb-thumb");
  if (!thumb) {
    thumb = doc.createElement("div");
    thumb.className = "perf-eb-thumb";
    sidebar.append(thumb);
  }
  if (!host[SCROLL_HOOKED]) {
    host[SCROLL_HOOKED] = true;
    host.addEventListener("scroll", () => showThumb(host, thumb), { passive: true });
  }
}

function showThumb(host, thumb) {
  const { scrollTop, scrollHeight, clientHeight } = host;
  if (scrollHeight <= clientHeight) return;
  const height = THUMB_PX;
  const top = host.offsetTop + (scrollTop / (scrollHeight - clientHeight)) * (clientHeight - height);
  thumb.style.height = `${height}px`;
  thumb.style.top = `${top}px`;
  thumb.classList.add("is-visible");
  clearTimeout(thumbTimer);
  thumbTimer = setTimeout(() => thumb.classList.remove("is-visible"), 700);
}

function tick() {
  if (!active) return;
  const doc = storeFrame();
  if (!doc) return;
  hookDoc(doc);
  const state = reduxOf(doc)?.getState?.();
  const existing = doc.getElementById(PANEL_ID);
  if (!state || !onEmporium(state)) {
    existing?.remove();
    doc.querySelector(".sidebar-content.perf-eb-scroll")?.classList.remove("perf-eb-scroll");
    doc.querySelectorAll(".perf-eb-thumb").forEach((n) => n.remove());
    doc.documentElement.classList.remove("perf-eb-set-mode");
    if (!running) cancelConfirm();
    return;
  }
  if (!doc.getElementById(STYLE_ID)) {
    const style = doc.createElement("style");
    style.id = STYLE_ID;
    style.textContent = CSS;
    doc.head.append(style);
  }
  const host = doc.querySelector(".sidebar-content");
  if (!host) return;
  if (!existing || existing.parentElement !== host) {
    existing?.remove();
    host.append(buildPanel(doc));
  }
  host.classList.add("perf-eb-scroll");
  ensureThumb(doc, host);
  render(doc, state);
}

let lastSignature = "";
function poll() {
  if (!active) return;
  const doc = storeFrame();
  const state = doc ? reduxOf(doc)?.getState?.() : null;
  const signature = [
    Boolean(doc?.getElementById(PANEL_ID)),
    state?.navigation?.activeLink,
    state?.items?.catalog?.length,
    balance(state),
    running,
    confirming,
  ].join("|");
  if (signature !== lastSignature) {
    lastSignature = signature;
    tick();
  }
}

function cleanup() {
  for (const frame of document.querySelectorAll("iframe")) {
    try {
      const doc = frame.contentDocument;
      if (!doc) continue;
      doc.getElementById(PANEL_ID)?.remove();
      doc.getElementById(BAR_ID)?.remove();
      doc.querySelector(".sidebar-content.perf-eb-scroll")?.classList.remove("perf-eb-scroll");
    doc.querySelectorAll(".perf-eb-thumb").forEach((n) => n.remove());
      doc.getElementById(STYLE_ID)?.remove();
      doc.documentElement.classList.remove("perf-eb-set-mode");
      doc.defaultView?.removeEventListener("click", onFrameClick, true);
      doc.defaultView?.removeEventListener("wheel", onFrameWheel, true);
      hookedDocs.delete(doc);
    } catch {}
  }
}

function onEnable(utils) {
  api = utils;
  active = true;
  loadSettings();
  loadChromaParents().catch(() => {});
  lastSignature = "";
  checkTimer = setInterval(poll, CHECK_MS);
  poll();
}

function onDisable() {
  active = false;
  stopRequested = true;
  cancelConfirm();
  clearInterval(checkTimer);
  checkTimer = null;
  clearTimeout(barTimer);
  cleanup();
  api = null;
}

export function init() {
  const registerWith = (utils) => {
    utils.registerPlugin({
      id: PLUGIN_ID,
      name: "Emporium Buyer",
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
