const PLUGIN_ID = "better-limits";
export const version = "1.0.0";

const ME_URI = "/lol-chat/v1/me";
const SETTINGS_URI = "/lol-chat/v1/settings";
const STATUS_INPUT_SELECTOR = ".social-status-change-input";
const STYLE_ID = "perf-better-limits-style";
const BUTTON_CLASS = "perf-bl-open";
const MODAL_ID = "perf-bl-status-modal";

// The client's own box stops at 25 characters on one line. The chat service takes much longer statuses with
// line breaks; this is the most the writer lets through.
const STATUS_LIMIT = 500;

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
}

function onDisable() {
  active = false;
  unwatchInput?.();
  unwatchInput = null;
  removeButtons();
  closeModal();
  removeStyle?.();
  removeStyle = null;
  api = null;
}

function onOptionChange(key) {
  if (key === "statusWriter") syncStatusWriter();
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
          description: `Adds a pen to the status box that opens a bigger editor: up to ${STATUS_LIMIT} characters, with line breaks.`,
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
