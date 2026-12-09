const PLUGIN_ID = "better-limits";
export const version = "1.2.0";

const ME_URI = "/lol-chat/v1/me";
const SETTINGS_URI = "/lol-chat/v1/settings";
const STATUS_INPUT_SELECTOR = ".social-status-change-input";
const STYLE_ID = "perf-better-limits-style";
const BUTTON_CLASS = "perf-bl-open";
const MODAL_ID = "perf-bl-status-modal";

// The client's own box stops at 25 characters on one line. The chat service takes much longer statuses with
// line breaks; this is the most the writer lets through.
const STATUS_LIMIT = 500;

// The chat box stops at 200 characters. Direct messages of 8,000 went through and came back from the chat
// server's history; 16,000 did not and dropped the conversation, so the limit sits between the two.
// Lobby, champ select and post-game rooms are left at 200: an oversized message there could drop you from the room.
const CHAT_LIMIT = 8000;
const CLIENT_CHAT_LIMIT = "200";
const CHAT_TEXTAREA_SELECTOR = "lol-social-chat-input textarea.chat-input";

// Riot's chat accepts 30 messages in any rolling 60 seconds. Past that it still answers "sent" and the
// message shows in your window, but it never reaches anyone. Measured by sending bursts to a friend.
const RATE_COUNT = 30;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MARGIN_MS = 1000;
const RATE_CLASS = "perf-bl-rate";

const PEN_SVG =
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'><path d='M2.5 13.5l.6-3 7.6-7.6 2.4 2.4-7.6 7.6z" +
  "M9.6 4l2.4 2.4' fill='none' stroke='%23c8aa6e' stroke-width='1.4' stroke-linejoin='round'/></svg>";

const CSS = `
.${BUTTON_CLASS} { position: absolute; width: 20px; height: 20px; cursor: pointer; z-index: 2;
  background: url("data:image/svg+xml,${PEN_SVG}") center / 13px 13px no-repeat; opacity: 0.8; }
.${BUTTON_CLASS}:hover { opacity: 1; filter: brightness(1.3); }

#${MODAL_ID} { position: fixed; inset: 0; z-index: 30000; display: flex; align-items: center; justify-content: center;
  background: rgba(1, 10, 19, 0.6); }
#${MODAL_ID} .perf-bl-frame { position: relative; width: 440px; box-sizing: border-box; padding: 26px 28px 22px;
  background: linear-gradient(to bottom, #0a1428, #010a13 60%); border: 2px solid #785a28;
  box-shadow: 0 0 0 1px rgba(1, 10, 19, 0.6), 0 8px 32px rgba(0, 0, 0, 0.7);
  font-family: var(--font-body, "LoL Body", Arial, sans-serif); color: #a09b8c; }
#${MODAL_ID} .perf-bl-frame::before { content: ""; position: absolute; inset: 3px; border: 1px solid #463714; pointer-events: none; }
#${MODAL_ID} .perf-bl-title { font-family: var(--font-display, "LoL Display", serif); font-size: 18px; font-weight: 700;
  letter-spacing: 0.05em; text-transform: uppercase; color: #f0e6d2; margin-bottom: 4px; }
#${MODAL_ID} .perf-bl-sub { font-size: 12px; letter-spacing: 0.3px; margin-bottom: 14px; }
#${MODAL_ID} textarea { display: block; width: 100%; height: 150px; box-sizing: border-box; resize: none; padding: 9px 10px;
  background: #010a13; border: 1px solid #463714; outline: none; color: #f0e6d2;
  font-family: var(--font-body, "LoL Body", Arial, sans-serif); font-size: 12px; line-height: 17px; letter-spacing: 0.3px; }
#${MODAL_ID} textarea:focus { border-color: #785a28; }
#${MODAL_ID} .perf-bl-count { margin-top: 6px; text-align: right; font-size: 10px; letter-spacing: 0.5px; color: #5b5a56; }
#${MODAL_ID} .perf-bl-count.perf-bl-full { color: #c89b3c; }
#${MODAL_ID} .perf-bl-error { min-height: 14px; margin-top: 4px; font-size: 11px; color: #be1e37; }
#${MODAL_ID} .perf-bl-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 10px; }
#${MODAL_ID} .perf-bl-actions > * { min-width: 110px; }
#${MODAL_ID} .perf-bl-actions lol-uikit-flat-button-secondary { text-transform: uppercase; letter-spacing: 0.05em; }
#${MODAL_ID} .perf-bl-close { position: absolute; top: 8px; right: 8px; width: 24px; height: 24px; cursor: pointer;
  border: 1px solid #785a28; border-radius: 50%; box-sizing: border-box; background: #010a13 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M3 3l6 6M9 3l-6 6' fill='none' stroke='%23cdbe91' stroke-width='1.6' stroke-linecap='round'/%3E%3C/svg%3E") center / 10px no-repeat; }
lol-social-chat-input { position: relative; }
.${RATE_CLASS} { position: absolute; inset: 0; z-index: 3; display: flex; align-items: center; box-sizing: border-box;
  padding: 0 10px; background: rgba(1, 10, 19, 0.96); border: 1px solid #be1e37; cursor: not-allowed;
  font-family: var(--font-body, "LoL Body", Arial, sans-serif); font-size: 12px; letter-spacing: 0.3px; color: #a09b8c;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.${RATE_CLASS} b { color: #e84057; font-weight: 700; }
#${MODAL_ID} .perf-bl-close:hover { border-color: #c8aa6e; filter: brightness(1.3); }
`;

let api = null;
let active = false;
let removeStyle = null;
let unwatchInput = null;

function option(key) {
  return api?.getOption?.(PLUGIN_ID, key) === true;
}

/* Status writer */

async function saveStatus(text) {
  const response = await fetch(ME_URI, {
    method: "PUT",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ statusMessage: text }),
  });
  if (!response.ok) throw new Error(`status responded ${response.status}`);
  // The client restores the status from this setting the next time it starts.
  await fetch(SETTINGS_URI, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ "chat-status-message": text }),
  }).catch(() => {});
}

function closeModal() {
  document.getElementById(MODAL_ID)?.remove();
  document.removeEventListener("keydown", onModalKey, true);
}

function onModalKey(event) {
  if (event.key === "Escape") {
    event.stopPropagation();
    closeModal();
  }
}

function button(tag, text, onClick) {
  const node = document.createElement(tag);
  node.textContent = text;
  node.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!node.hasAttribute("disabled")) onClick(node);
  });
  return node;
}

async function openModal() {
  closeModal();
  const overlay = document.createElement("div");
  overlay.id = MODAL_ID;
  const frame = document.createElement("div");
  frame.className = "perf-bl-frame";

  const close = document.createElement("div");
  close.className = "perf-bl-close";
  close.title = "Close";
  close.addEventListener("click", closeModal);

  const title = document.createElement("div");
  title.className = "perf-bl-title";
  title.textContent = "Custom Status";
  const sub = document.createElement("div");
  sub.className = "perf-bl-sub";
  sub.textContent = "Write a longer status. Line breaks are kept.";

  const area = document.createElement("textarea");
  area.maxLength = STATUS_LIMIT;
  area.placeholder = "Custom Status Message";
  area.spellcheck = false;
  const count = document.createElement("div");
  count.className = "perf-bl-count";
  const error = document.createElement("div");
  error.className = "perf-bl-error";
  const updateCount = () => {
    count.textContent = `${area.value.length} / ${STATUS_LIMIT}`;
    count.classList.toggle("perf-bl-full", area.value.length >= STATUS_LIMIT);
  };
  area.addEventListener("input", updateCount);
  // Keep typing inside the box: the client has global key handlers (chat, hotkeys).
  area.addEventListener("keydown", (event) => event.stopPropagation());

  const actions = document.createElement("div");
  actions.className = "perf-bl-actions";
  const clear = button("lol-uikit-flat-button-secondary", "Clear", () => {
    area.value = "";
    updateCount();
    area.focus();
  });
  const submit = button("lol-uikit-flat-button", "Submit", async (node) => {
    node.setAttribute("disabled", "true");
    error.textContent = "";
    try {
      await saveStatus(area.value.slice(0, STATUS_LIMIT));
      closeModal();
    } catch (failure) {
      error.textContent = "The status could not be saved. Try again.";
      console.warn("[BetterLimits] Could not save the status.", failure);
      node.removeAttribute("disabled");
    }
  });
  actions.append(clear, submit);

  frame.append(close, title, sub, area, count, error, actions);
  overlay.append(frame);
  overlay.addEventListener("pointerdown", (event) => {
    if (event.target === overlay) closeModal();
  });
  document.body.append(overlay);
  document.addEventListener("keydown", onModalKey, true);

  const me = await api?.lcu.get(ME_URI).catch(() => null);
  if (typeof me?.statusMessage === "string" && !area.value) area.value = me.statusMessage.slice(0, STATUS_LIMIT);
  updateCount();
  area.focus();
}

// The pen sits in the status menu's own positioned wrapper, over the right end of the input (which already
// keeps 30px free there), so the client's input element itself is never restyled.
function placeButton(open, input) {
  const wrapper = open.parentElement;
  if (!wrapper || !input.isConnected) return;
  const box = wrapper.getBoundingClientRect();
  const field = input.getBoundingClientRect();
  if (!field.width) return;
  open.style.top = `${Math.round(field.top - box.top + (field.height - 20) / 2)}px`;
  open.style.left = `${Math.round(field.right - box.left - 25)}px`;
}

function decorateInput(input) {
  if (!active || !option("statusWriter")) return;
  const wrapper = input.closest(".wrapper");
  if (!wrapper || wrapper.querySelector(`.${BUTTON_CLASS}`)) return;
  const open = document.createElement("div");
  open.className = BUTTON_CLASS;
  open.title = "Write a longer status";
  open.setAttribute("role", "button");
  // The status menu closes as soon as its input loses focus, which a normal mouse press would cause before the
  // click ever lands. Cancelling the press keeps the focus (and the menu) where it is.
  open.addEventListener("mousedown", (event) => {
    event.preventDefault();
    event.stopPropagation();
  });
  open.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    event.stopPropagation();
  });
  open.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    openModal();
  });
  wrapper.append(open);
  placeButton(open, input);
  requestAnimationFrame(() => placeButton(open, input));
}

function chatLimitFor(textarea) {
  const roomType = textarea.closest("lol-social-chat-input")?.getAttribute("room-type");
  return roomType === "chat" ? String(CHAT_LIMIT) : CLIENT_CHAT_LIMIT;
}

function applyChatLimit(textarea) {
  const limit = active && option("chatLimit") ? chatLimitFor(textarea) : CLIENT_CHAT_LIMIT;
  if (textarea.getAttribute("maxlength") !== limit) textarea.setAttribute("maxlength", limit);
}

// Checked again on focus, because the same box switches between conversations of different kinds.
function onChatFocus(event) {
  const target = event.target;
  if (target instanceof HTMLTextAreaElement && target.matches(CHAT_TEXTAREA_SELECTOR)) applyChatLimit(target);
}

let unwatchChat = null;

function syncChatLimit() {
  unwatchChat?.();
  unwatchChat = null;
  document.removeEventListener("focusin", onChatFocus, true);
  if (active && option("chatLimit")) {
    document.addEventListener("focusin", onChatFocus, true);
    unwatchChat = api.watch(CHAT_TEXTAREA_SELECTOR, applyChatLimit);
  }
  for (const textarea of document.querySelectorAll(CHAT_TEXTAREA_SELECTOR)) applyChatLimit(textarea);
}

/* Chat rate limit */

const sentAt = [];
let rateTimer = null;

function pruneSent(now = Date.now()) {
  while (sentAt.length > 0 && sentAt[0] <= now - RATE_WINDOW_MS) sentAt.shift();
}

function waitMs(now = Date.now()) {
  pruneSent(now);
  if (sentAt.length < RATE_COUNT) return 0;
  return sentAt[sentAt.length - RATE_COUNT] + RATE_WINDOW_MS + RATE_MARGIN_MS - now;
}

const lockedInputs = new Set();

function removeRateNotices() {
  for (const node of document.querySelectorAll(`.${RATE_CLASS}`)) node.remove();
  for (const textarea of lockedInputs) textarea.readOnly = false;
  lockedInputs.clear();
}

function renderRateNotices() {
  clearTimeout(rateTimer);
  rateTimer = null;
  const wait = active && option("rateGuard") ? waitMs() : 0;
  if (wait <= 0) {
    removeRateNotices();
    return;
  }
  const seconds = Math.ceil(wait / 1000);
  for (const host of document.querySelectorAll("lol-social-chat-input")) {
    let notice = host.querySelector(`:scope > .${RATE_CLASS}`);
    if (!notice) {
      notice = document.createElement("div");
      notice.className = RATE_CLASS;
      host.appendChild(notice);
    }
    const html = `<b>Rate limited.</b>&nbsp;Riot would drop it. Send again in&nbsp;<b>${seconds}s</b>`;
    if (notice.innerHTML !== html) notice.innerHTML = html;
    // Your text stays in the box underneath, untouched, until you can send it.
    const textarea = host.querySelector("textarea.chat-input");
    if (textarea && !textarea.readOnly) {
      textarea.readOnly = true;
      lockedInputs.add(textarea);
    }
  }
  rateTimer = setTimeout(renderRateNotices, Math.min(wait, ((wait - 1) % 1000) + 1));
}

// Runs before the chat box's own Enter handler. A message that would be dropped is kept in the box instead.
function onChatKeyDown(event) {
  if (event.key !== "Enter" || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
  const target = event.target;
  if (!(target instanceof HTMLTextAreaElement) || !target.matches(CHAT_TEXTAREA_SELECTOR)) return;
  if (!target.value.trim()) return;
  const now = Date.now();
  if (waitMs(now) > 0) {
    event.preventDefault();
    event.stopImmediatePropagation();
    renderRateNotices();
    return;
  }
  sentAt.push(now);
  if (waitMs(now) > 0) renderRateNotices();
}

function syncRateGuard() {
  document.removeEventListener("keydown", onChatKeyDown, true);
  if (active && option("rateGuard")) document.addEventListener("keydown", onChatKeyDown, true);
  renderRateNotices();
}

function removeButtons() {
  for (const node of document.querySelectorAll(`.${BUTTON_CLASS}`)) node.remove();
}

function syncStatusWriter() {
  unwatchInput?.();
  unwatchInput = null;
  removeButtons();
  if (!active || !option("statusWriter")) {
    closeModal();
    return;
  }
  unwatchInput = api.watch(STATUS_INPUT_SELECTOR, decorateInput);
}

function onEnable(utils) {
  api = utils;
  active = true;
  removeStyle = utils.addStyle(STYLE_ID, CSS);
  syncStatusWriter();
  syncChatLimit();
  syncRateGuard();
}

function onDisable() {
  active = false;
  unwatchInput?.();
  unwatchInput = null;
  removeButtons();
  closeModal();
  syncChatLimit();
  syncRateGuard();
  removeStyle?.();
  removeStyle = null;
  api = null;
}

function onOptionChange(key) {
  if (key === "statusWriter") syncStatusWriter();
  if (key === "chatLimit") syncChatLimit();
  if (key === "rateGuard") syncRateGuard();
}

export function init() {
  const registerWith = (utils) => {
    utils.registerPlugin({
      id: PLUGIN_ID,
      name: "BetterLimits",
      version,
      options: [
        {
          key: "statusWriter",
          label: "Custom status writer",
          description: "A pen in the status box opens a bigger editor with line breaks.",
          default: true,
        },
        {
          key: "chatLimit",
          label: "Longer chat messages",
          description: `Up to ${CHAT_LIMIT.toLocaleString("en-US")} characters in direct messages instead of 200.`,
          default: true,
        },
        {
          key: "rateGuard",
          label: "Rate limit warning",
          description: `Riot drops messages past ${RATE_COUNT} a minute. Keeps your message and counts down until you can send.`,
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
  addEventListener("perfectionist:utils-ready", (event) => registerWith(event.detail ?? window.PerfectionistUtils), { once: true });
}
