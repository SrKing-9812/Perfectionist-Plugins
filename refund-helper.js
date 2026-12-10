const PLUGIN_ID = "refund-helper";
export const version = "1.0.0";

let active = false;

const REFUND_STORE_KEY = "perfectionist:better-limits:refunds";
const REFUND_PANEL_ID = "perf-bl-refund-panel";
const REFUND_STYLE_ID = "perf-bl-refund-style";
const REFUND_TAG_CLASS = "perf-bl-refund-tag";
const REFUND_CLICK = Symbol("perf-bl-refund-click");
const REFUND_CHECK_MS = 800;
const REFUND_CONFIRM_MS = 6000;
const REFUND_STUCK_MS = 30000;
const REFUND_WAIT_MS = 25000;
const REFUND_GAP_MS = 400;
const SKINS_URI = "/lol-game-data/assets/v1/skins.json";

const REFUND_KINDS = [
  { key: "champions", label: "Champions" },
  { key: "skins", label: "Skins" },
  { key: "chromas", label: "Chromas" },
  { key: "other", label: "Everything else" },
];
const REFUND_DEFAULTS = { champions: true, skins: true, chromas: true, other: false, rp: false };

const REFUND_CSS = `
#${REFUND_PANEL_ID} { margin: 18px 0 0 !important; padding: 14px 0 0 !important; border-top: 1px solid #1e282d !important;
  font-family: "LoL Body", "Spiegel", Arial, sans-serif !important; color: #a09b8c !important; font-size: 12px !important; }
#${REFUND_PANEL_ID} .perf-blr-title { font-family: "LoL Display", "Beaufort for LOL", serif !important; font-weight: 700 !important;
  letter-spacing: 1px !important; color: #f0e6d2 !important; font-size: 13px !important; text-transform: uppercase !important; margin: 0 0 6px !important; }
#${REFUND_PANEL_ID} .perf-blr-note { margin: 0 0 10px !important; line-height: 1.4 !important; }
#${REFUND_PANEL_ID} .checkbox-wrapper > span { display: block !important; overflow: hidden !important; width: auto !important; }
#${REFUND_PANEL_ID} .checkbox-wrapper { margin-bottom: 6px !important; }
#${REFUND_PANEL_ID} .perf-blr-buttons { display: flex !important; gap: 6px !important; margin: 12px 0 0 !important; }
#${REFUND_PANEL_ID} button { flex: 1 1 auto !important; min-height: 32px !important; padding: 6px 10px !important; cursor: pointer !important;
  background: #1e2328 !important; color: #cdbe91 !important; border: 2px solid #785a28 !important;
  font-family: "LoL Display", "Beaufort for LOL", serif !important; font-weight: 700 !important; font-size: 12px !important;
  letter-spacing: 0.5px !important; text-transform: uppercase !important; }
#${REFUND_PANEL_ID} button:hover:not(:disabled) { color: #f0e6d2 !important; border-color: #c8aa6e !important; }
#${REFUND_PANEL_ID} button:disabled { color: #5c5b57 !important; border-color: #3c3c41 !important; cursor: default !important; }
#${REFUND_PANEL_ID} button.perf-blr-confirm { border-color: #c8aa6e !important; color: #f0e6d2 !important; background: #3c2e14 !important; }
#${REFUND_PANEL_ID} .perf-blr-status { margin: 8px 0 0 !important; line-height: 1.4 !important; min-height: 16px !important; }
#${REFUND_PANEL_ID} .perf-blr-status.is-error { color: #e84057 !important; }
.purchase-history-sidebar .sidebar-content { overflow-y: auto !important; overflow-x: hidden !important; box-sizing: border-box !important;
  height: 100% !important; max-height: 100% !important; padding-bottom: 28px !important; }
.purchase-history-sidebar .sidebar-content { margin-left: 32px !important; margin-right: 0 !important; width: calc(100% - 44px) !important; }
.purchase-history-sidebar .sidebar-content::-webkit-scrollbar { width: 0 !important; height: 0 !important; }
.purchase-history-sidebar { position: relative !important; }
.perf-bl-thumb { position: absolute !important; right: 0 !important; width: 3px !important; border-radius: 2px !important;
  background: #785a28 !important; opacity: 0 !important; transition: opacity 0.3s !important; pointer-events: none !important; z-index: 5 !important; }
.perf-bl-thumb.is-visible { opacity: 0.9 !important; transition: opacity 0.1s !important; }
.${REFUND_TAG_CLASS} { display: table !important; margin: 4px auto -18px !important; height: 14px !important; line-height: 12px !important; min-width: 48px !important; padding: 0 6px !important; box-sizing: border-box !important;
  border: 1px solid currentColor !important; border-radius: 10px !important; font-size: 9px !important; font-weight: 700 !important;
  letter-spacing: 0.6px !important; text-transform: uppercase !important; text-align: center !important; white-space: nowrap !important; cursor: default !important; }
.${REFUND_TAG_CLASS}.is-free { color: #0acbe6 !important; background: rgba(10, 203, 230, 0.08) !important; }
.${REFUND_TAG_CLASS}.is-token { color: #c89b3c !important; background: rgba(200, 155, 60, 0.08) !important; }
`;

let refundSettings = { ...REFUND_DEFAULTS };
let refundTimer = null;
let refundConfirmTimer = null;
let refundConfirming = false;
let refundRunning = false;
let refundStop = false;
let refundStatus = { text: "", error: false };
let refundSignature = "";
let chromaIds = null;
let stuckSince = 0;
const refundReduxCache = new WeakMap();
const refundHookedDocs = new Set();

function refundFrameDoc() {
  for (const frame of document.querySelectorAll("iframe")) {
    try {
      const doc = frame.contentDocument;
      if (doc?.querySelector(".store-app-wrapper")) return doc;
    } catch {}
  }
  return null;
}

function refundRedux(doc) {
  const cached = refundReduxCache.get(doc);
  if (cached) return cached;
  const root = doc.querySelector(".store-app-wrapper");
  const key = root && Object.keys(root).find((k) => k.startsWith("__reactFiber"));
  let fiber = key ? root[key] : null;
  while (fiber) {
    const store = fiber.memoizedProps?.store;
    if (store?.getState) {
      refundReduxCache.set(doc, store);
      return store;
    }
    fiber = fiber.return;
  }
  return null;
}

function refundActions(doc) {
  for (const row of doc.querySelectorAll("table.purchase-history tbody tr")) {
    const key = Object.keys(row).find((k) => k.startsWith("__reactFiber"));
    let fiber = key ? row[key] : null;
    for (let depth = 0; fiber && depth < 40; depth++, fiber = fiber.return) {
      if (typeof fiber.memoizedProps?.actions?.refundItem === "function") return fiber.memoizedProps.actions;
    }
  }
  const root = doc.querySelector(".store-app-wrapper");
  const key = root && Object.keys(root).find((k) => k.startsWith("__reactFiber"));
  const stack = key ? [root[key]] : [];
  let seen = 0;
  while (stack.length && seen++ < 5000) {
    const fiber = stack.pop();
    if (typeof fiber.memoizedProps?.actions?.refundItem === "function") return fiber.memoizedProps.actions;
    if (fiber.sibling) stack.push(fiber.sibling);
    if (fiber.child) stack.push(fiber.child);
  }
  return null;
}

function rowTransaction(row) {
  const key = Object.keys(row).find((k) => k.startsWith("__reactFiber"));
  let fiber = key ? row[key] : null;
  for (let depth = 0; fiber && depth < 6; depth++, fiber = fiber.return) {
    if (fiber.memoizedProps?.transaction) return fiber.memoizedProps.transaction;
  }
  return null;
}

async function loadChromaIds() {
  if (chromaIds) return chromaIds;
  try {
    const skins = await (await fetch(SKINS_URI)).json();
    const ids = new Set();
    for (const skin of Object.values(skins)) for (const chroma of skin.chromas ?? []) ids.add(chroma.id);
    chromaIds = ids;
  } catch {
    chromaIds = new Set();
  }
  return chromaIds;
}

function refundKind(tx) {
  if (tx.inventoryType === "CHAMPION") return "champions";
  if (tx.inventoryType === "CHAMPION_SKIN") return chromaIds?.has(tx.itemId) ? "chromas" : "skins";
  return "other";
}

function freeRefund(tx) {
  return tx.refundable === true && tx.requiresToken === false;
}

function refundTargets(state) {
  const list = state?.transactions?.transactions ?? [];
  return list.filter((tx) => {
    if (!freeRefund(tx)) return false;
    if (tx.currencyType === "RP" && !refundSettings.rp) return false;
    if (tx.currencyType !== "RP" && tx.currencyType !== "IP") return false;
    return refundSettings[refundKind(tx)] === true;
  });
}

function refundTotals(targets) {
  let be = 0;
  let rp = 0;
  for (const tx of targets) {
    if (tx.currencyType === "RP") rp += tx.amountSpent ?? 0;
    else be += tx.amountSpent ?? 0;
  }
  const parts = [];
  if (be) parts.push(`${be.toLocaleString("en-US")} BE`);
  if (rp) parts.push(`${rp.toLocaleString("en-US")} RP`);
  return parts.join(" + ") || "0 BE";
}

function refundSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function unstickRefund(store, doc) {
  store.dispatch({ type: "STOP_WAIT_FOR_RMS" });
  store.dispatch({ type: "REFUND_ITEM_FAILURE", errorMessage: "" });
  store.dispatch({ type: "CLOSE_LOADING_MODAL" });
  const frame = [...document.querySelectorAll("iframe")].find((f) => {
    try {
      return f.contentDocument === doc;
    } catch {
      return false;
    }
  });
  frame?.contentWindow?.postMessage({ type: "RClientWindowMessenger", messageType: "lcuPawModalSuccess", data: { transactionIds: [] } }, "*");
}

function refundBusy(state) {
  return state.refundModal?.refundInProgress === true || (state.waitForRms?.isWaitingForRms === true && !!state.waitForRms.refundData);
}

function watchStuck(store, doc) {
  const state = store.getState();
  if (!refundBusy(state)) {
    stuckSince = 0;
    return;
  }
  if (!stuckSince) stuckSince = Date.now();
  if (Date.now() - stuckSince > REFUND_STUCK_MS) {
    console.warn("[BetterLimits] A refund never settled; unlocking the store.");
    unstickRefund(store, doc);
    stuckSince = 0;
  }
}

async function runRefunds(doc, store, targets) {
  refundRunning = true;
  refundStop = false;
  refundTick();
  let done = 0;
  let failed = 0;
  try {
    for (let index = 0; index < targets.length; index++) {
      if (refundStop || !active) break;
      const actions = refundActions(doc);
      if (!actions) {
        setRefundStatus("Could not find the store's refund action. Open Purchase History again.", true);
        break;
      }
      const tx = targets[index];
      setRefundStatus(`Refunding ${index + 1} of ${targets.length}…`);
      if (refundBusy(store.getState())) unstickRefund(store, doc);
      actions.refundItem(tx.transactionId, tx.inventoryType, tx.source, tx.itemId);
      const started = Date.now();
      await refundSleep(300);
      while (Date.now() - started < REFUND_WAIT_MS && refundBusy(store.getState())) await refundSleep(250);
      const state = store.getState();
      if (refundBusy(state)) {
        unstickRefund(store, doc);
        failed++;
      } else if (state.purchaseFailModal?.modalIsOpen) {
        store.dispatch({ type: "CLOSE_PURCHASE_FAIL_MODAL" });
        failed++;
      } else {
        done++;
      }
      await refundSleep(REFUND_GAP_MS);
    }
  } finally {
    refundRunning = false;
  }
  const parts = [`Refunded ${done}.`];
  if (failed) parts.push(`${failed} failed.`);
  if (refundStop) parts.unshift("Stopped.");
  refundStop = false;
  setRefundStatus(parts.join(" "), failed > 0 && done === 0);
  refundTick();
}

function setRefundStatus(text, error = false) {
  refundStatus = { text, error };
  const node = refundFrameDoc()?.querySelector(`#${REFUND_PANEL_ID} .perf-blr-status`);
  if (node) {
    node.textContent = text;
    node.classList.toggle("is-error", error);
  }
}

function refundButton(doc, parent, text, onClick, className = "") {
  const node = doc.createElement("button");
  node.type = "button";
  node.textContent = text;
  if (className) node.className = className;
  node[REFUND_CLICK] = onClick;
  parent.append(node);
  return node;
}

function refundCheckbox(doc, id, text, checked, onChange) {
  const wrap = doc.createElement("div");
  wrap.className = "checkbox-wrapper";
  const input = doc.createElement("input");
  input.type = "checkbox";
  input.id = id;
  input.checked = checked;
  const label = doc.createElement("label");
  label.htmlFor = id;
  label.textContent = text;
  const span = doc.createElement("span");
  span.textContent = text;
  wrap.append(input, label, span);
  wrap[REFUND_CLICK] = () => {
    input.checked = !input.checked;
    onChange(input.checked);
  };
  return wrap;
}

function saveRefundSettings() {
  try {
    DataStore.set(REFUND_STORE_KEY, refundSettings);
  } catch {}
}

function cancelRefundConfirm() {
  refundConfirming = false;
  clearTimeout(refundConfirmTimer);
}

function buildRefundPanel(doc) {
  const panel = doc.createElement("div");
  panel.id = REFUND_PANEL_ID;
  const title = doc.createElement("div");
  title.className = "perf-blr-title";
  title.textContent = "Refund all";
  const note = doc.createElement("div");
  note.className = "perf-blr-note";
  note.textContent = "Refunds everything below that Riot refunds without a token: unused and bought in the last 14 days.";
  panel.append(title, note);
  for (const kind of REFUND_KINDS) {
    panel.append(
      refundCheckbox(doc, `perf-blr-${kind.key}`, kind.label, refundSettings[kind.key], (checked) => {
        refundSettings[kind.key] = checked;
        saveRefundSettings();
        cancelRefundConfirm();
        renderRefundPanel(doc, true);
      }),
    );
  }
  panel.append(
    refundCheckbox(doc, "perf-blr-rp", "Include RP purchases", refundSettings.rp, (checked) => {
      refundSettings.rp = checked;
      saveRefundSettings();
      cancelRefundConfirm();
      renderRefundPanel(doc, true);
    }),
  );
  const buttons = doc.createElement("div");
  buttons.className = "perf-blr-buttons";
  const status = doc.createElement("div");
  status.className = "perf-blr-status";
  panel.append(buttons, status);
  return panel;
}

function renderRefundPanel(doc, force = false) {
  const panel = doc.getElementById(REFUND_PANEL_ID);
  const store = refundRedux(doc);
  if (!panel || !store) return;
  const state = store.getState();
  const targets = refundTargets(state);
  const signature = [targets.map((t) => t.transactionId).join(","), refundRunning, refundConfirming, refundStop].join("|");
  if (!force && signature === refundSignature) return;
  refundSignature = signature;
  const buttons = panel.querySelector(".perf-blr-buttons");
  buttons.replaceChildren();
  if (refundRunning) {
    const stop = refundButton(doc, buttons, refundStop ? "Stopping…" : "Stop", () => {
      refundStop = true;
      setRefundStatus("Stopping after this refund…");
      renderRefundPanel(doc, true);
    });
    stop.disabled = refundStop;
  } else if (refundConfirming) {
    refundButton(doc, buttons, `Confirm ${targets.length}`, () => {
      cancelRefundConfirm();
      runRefunds(doc, store, targets);
    }, "perf-blr-confirm");
    refundButton(doc, buttons, "Cancel", () => {
      cancelRefundConfirm();
      renderRefundPanel(doc, true);
    });
  } else {
    const go = refundButton(doc, buttons, targets.length ? `Refund ${targets.length} · ${refundTotals(targets)}` : "Nothing to refund", () => {
      refundConfirming = true;
      clearTimeout(refundConfirmTimer);
      refundConfirmTimer = setTimeout(() => {
        refundConfirming = false;
        renderRefundPanel(doc, true);
      }, REFUND_CONFIRM_MS);
      renderRefundPanel(doc, true);
    });
    go.disabled = targets.length === 0;
  }
  const statusNode = panel.querySelector(".perf-blr-status");
  statusNode.textContent = refundStatus.text;
  statusNode.classList.toggle("is-error", refundStatus.error);
}

function usageOf(tx) {
  if (tx.requiresToken === false) return { text: "Unused", cls: "is-free", tip: "Unused: refunds without a token" };
  if (tx.requiresToken === true) return { text: "Used", cls: "is-token", tip: "Used or older than 14 days: refunding needs a token" };
  return null;
}

function tagRows(doc) {
  const table = doc.querySelector("table.purchase-history");
  if (!table) return;
  for (const row of table.querySelectorAll("tbody tr")) {
    const tx = rowTransaction(row);
    const cell = row.children[1];
    if (!tx || !cell) continue;
    const usage = usageOf(tx);
    let pill = cell.querySelector(`.${REFUND_TAG_CLASS}`);
    if (!usage) {
      pill?.remove();
      continue;
    }
    if (!pill) {
      pill = doc.createElement("span");
      cell.append(pill);
    }
    if (pill.textContent !== usage.text) pill.textContent = usage.text;
    pill.className = `${REFUND_TAG_CLASS} ${usage.cls}`;
    pill.title = usage.tip;
  }
}

function onRefundFrameClick(event) {
  let node = event.target;
  while (node && node.nodeType === 1) {
    if (node[REFUND_CLICK]) {
      event.preventDefault();
      event.stopPropagation();
      if (!node.disabled) node[REFUND_CLICK]();
      return;
    }
    node = node.parentElement;
  }
}

function onRefundFrameWheel(event) {
  const sidebar = event.target?.nodeType === 1 ? event.target.closest(".purchase-history-sidebar .sidebar-content") : null;
  if (!sidebar || sidebar.scrollHeight <= sidebar.clientHeight) return;
  event.preventDefault();
  event.stopPropagation();
  sidebar.scrollTop += event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
}

const REFUND_THUMB_PX = 36;
const REFUND_SCROLL_HOOKED = Symbol("perf-bl-scroll-hooked");
let refundThumbTimer = null;

function ensureRefundThumb(doc, host) {
  const sidebar = host.parentElement;
  if (!sidebar) return;
  let thumb = sidebar.querySelector(":scope > .perf-bl-thumb");
  if (!thumb) {
    thumb = doc.createElement("div");
    thumb.className = "perf-bl-thumb";
    sidebar.append(thumb);
  }
  if (!host[REFUND_SCROLL_HOOKED]) {
    host[REFUND_SCROLL_HOOKED] = true;
    host.addEventListener("scroll", () => showRefundThumb(host, sidebar.querySelector(":scope > .perf-bl-thumb")), { passive: true });
  }
}

function showRefundThumb(host, thumb) {
  if (!thumb) return;
  const { scrollTop, scrollHeight, clientHeight } = host;
  if (scrollHeight <= clientHeight) return;
  const top = host.offsetTop + (scrollTop / (scrollHeight - clientHeight)) * (clientHeight - REFUND_THUMB_PX);
  thumb.style.height = `${REFUND_THUMB_PX}px`;
  thumb.style.top = `${top}px`;
  thumb.classList.add("is-visible");
  clearTimeout(refundThumbTimer);
  refundThumbTimer = setTimeout(() => thumb.classList.remove("is-visible"), 700);
}

function hookRefundDoc(doc) {
  if (refundHookedDocs.has(doc)) return;
  refundHookedDocs.add(doc);
  doc.defaultView.addEventListener("click", onRefundFrameClick, true);
  doc.defaultView.addEventListener("wheel", onRefundFrameWheel, { capture: true, passive: false });
}

function refundTick() {
  const doc = refundFrameDoc();
  if (!doc) return;
  const store = refundRedux(doc);
  if (!store) return;
  watchStuck(store, doc);
  const onHistory = store.getState().navigation?.page === "history" && doc.querySelector(".purchase-history-sidebar .sidebar-content");
  if (!onHistory) {
    doc.getElementById(REFUND_PANEL_ID)?.remove();
    doc.querySelectorAll(".perf-bl-thumb").forEach((node) => node.remove());
    return;
  }
  if (!doc.getElementById(REFUND_STYLE_ID)) {
    const style = doc.createElement("style");
    style.id = REFUND_STYLE_ID;
    style.textContent = REFUND_CSS;
    doc.head.append(style);
  }
  hookRefundDoc(doc);
  const host = doc.querySelector(".purchase-history-sidebar .sidebar-content");
  if (!doc.getElementById(REFUND_PANEL_ID)) {
    host.append(buildRefundPanel(doc));
    refundSignature = "";
  }
  ensureRefundThumb(doc, host);
  renderRefundPanel(doc);
  tagRows(doc);
}

function cleanupRefunds() {
  clearInterval(refundTimer);
  refundTimer = null;
  cancelRefundConfirm();
  refundStop = true;
  for (const doc of refundHookedDocs) {
    try {
      doc.defaultView?.removeEventListener("click", onRefundFrameClick, true);
      doc.defaultView?.removeEventListener("wheel", onRefundFrameWheel, true);
      doc.getElementById(REFUND_PANEL_ID)?.remove();
      doc.getElementById(REFUND_STYLE_ID)?.remove();
      doc.querySelectorAll(`.${REFUND_TAG_CLASS}, .${REFUND_TAG_CLASS}-head, .${REFUND_TAG_CLASS}-cell, .perf-bl-thumb`).forEach((node) => node.remove());
    } catch {}
  }
  refundHookedDocs.clear();
  const doc = refundFrameDoc();
  doc?.getElementById(REFUND_PANEL_ID)?.remove();
  doc?.querySelectorAll(`.${REFUND_TAG_CLASS}, .${REFUND_TAG_CLASS}-head, .${REFUND_TAG_CLASS}-cell, .perf-bl-thumb`).forEach((node) => node.remove());
}

async function syncRefunds() {
  cleanupRefunds();
  if (!active) return;
  refundStop = false;
  try {
    const saved = DataStore.get(REFUND_STORE_KEY);
    refundSettings = { ...REFUND_DEFAULTS, ...(saved && typeof saved === "object" ? saved : {}) };
  } catch {
    refundSettings = { ...REFUND_DEFAULTS };
  }
  await loadChromaIds();
  if (!active) return;
  refundTimer = setInterval(refundTick, REFUND_CHECK_MS);
  refundTick();
}

function onEnable() {
  active = true;
  syncRefunds();
}

function onDisable() {
  active = false;
  cleanupRefunds();
}

export function init() {
  const registerWith = (utils) => {
    utils.registerPlugin({
      id: PLUGIN_ID,
      name: "Refund Helper",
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
