const PLUGIN_ID = "auto-claimer";
const version = "1.6.0";

const SWEEP_DEBOUNCE_MS = 400;
const CLAIM_COOLDOWN_MS = 5 * 60 * 1000;
const BUY_COOLDOWN_MS = 30 * 60 * 1000;
const SHOP_THROTTLE_MS = 60 * 1000;
const BUY_FALLBACK_MS = 15 * 60 * 1000;
const MAX_ACTIONS_PER_SWEEP = 25;

const EVENTS_URI = "/lol-event-hub/v1/events";
const MISSIONS_URI = "/lol-missions/v1/missions";
const TFT_PASS_URI = "/lol-tft-pass/v1/battle-pass";
const TFT_PASSES_URI = "/lol-tft-pass/v1/active-passes";
const TFT_EVENT_PASS_URI = "/lol-tft-pass/v1/event-pass";
const DAILY_LOGIN_PASS_URI = "/lol-tft-pass/v1/daily-login-pass";
const KEY_FRAGMENT_ID = "MATERIAL_key_fragment";
const KEY_FORGE_RECIPE = "MATERIAL_key_fragment_forge";
const KEY_FRAGMENTS_PER_KEY = 3;
const LOOT_URI = "/lol-loot/v1/player-loot";
const STORE_READY_URI = "/lol-store/v1/store-ready";
const CATALOG_URI = "/lol-store/v1/catalog";
const BUY_URI = "/lol-purchase-widget/v2/purchaseItems";
const OWNED_CHAMPIONS_URI = "/lol-champions/v1/owned-champions-minimal";
const GRANTS_URI = "/lol-rewards/v1/grants";
const LOOT_MILESTONE_COUNTERS_URI = "/lol-loot/v1/milestones/counters";
const SKILL_TREE_URI = "/lol-tft-skill-tree/v1/skill-tree";
// Champion shards (CHAMPION_RENTAL_<id>) and permanents (CHAMPION_<id>). Skins, wards and the rest never match.
const CHAMPION_LOOT = /^CHAMPION_(?:RENTAL_)?\d+$/;

let api = null;
let active = false;
let claimTimer = null;
let claimRunning = false;
let claimQueued = false;
let shopDebounce = null;
let shopInterval = null;
let shopRunning = false;
let shopQueued = false;
let unsubscribes = [];
const cooldowns = new Map();
const recipes = new Map();

function on(key) {
  try {
    return api?.getOption?.(PLUGIN_ID, key) === true;
  } catch {
    return false;
  }
}

function ready(key, wait) {
  return (cooldowns.get(key) ?? 0) + wait <= Date.now();
}

function stamp(key) {
  cooldowns.set(key, Date.now());
}

function getJson(path) {
  return fetch(path, { headers: { Accept: "application/json" } }).then((response) => {
    if (!response.ok) throw new Error(`${path} responded ${response.status}`);
    return response.json();
  });
}

function sendJson(method, path, body) {
  return fetch(path, {
    method,
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).then((response) => {
    if (!response.ok) throw new Error(`${method} ${path} responded ${response.status}`);
    return response.status === 204 ? null : response.json().catch(() => null);
  });
}

async function sweepEvents() {
  const events = await getJson(EVENTS_URI);
  if (!Array.isArray(events)) return;
  for (const entry of events) {
    const id = entry?.eventId;
    const unclaimed = entry?.eventInfo?.unclaimedRewardCount ?? 0;
    if (!id || unclaimed <= 0 || !ready(`event:${id}`, CLAIM_COOLDOWN_MS)) continue;
    stamp(`event:${id}`);
    await sendJson("POST", `${EVENTS_URI}/${id}/reward-track/claim-all`).catch(() => {});
  }
}

async function sweepMissions() {
  const missions = await getJson(MISSIONS_URI);
  if (!Array.isArray(missions)) return;
  for (const mission of missions) {
    if (mission?.status !== "SELECT_REWARDS") continue;
    const id = mission.id;
    if (!id || !ready(`mission:${id}`, CLAIM_COOLDOWN_MS)) continue;
    const rewards = Array.isArray(mission.rewards) ? mission.rewards : [];
    const groups = [...new Set(rewards.map((reward) => reward?.rewardGroup).filter((group) => group != null && group !== ""))];
    if (groups.length === 0) continue;
    if (groups.length > 1 && (mission.rewardStrategy?.selectMaxGroupCount ?? 0) > 0) continue;
    stamp(`mission:${id}`);
    await sendJson("PUT", `/lol-missions/v1/player/${id}`, { rewardGroups: [groups[0]] }).catch(() => {});
  }
}

async function sweepTftPasses() {
  const seen = new Set();
  for (const uri of [TFT_PASS_URI, TFT_PASSES_URI, TFT_EVENT_PASS_URI]) {
    const data = await getJson(uri).catch(() => null);
    const passes = Array.isArray(data) ? data : data ? [data] : [];
    for (const pass of passes) {
      const passId = pass?.info?.passId;
      if (!passId || seen.has(passId)) continue;
      seen.add(passId);
      const milestones = [...(Array.isArray(pass.milestones) ? pass.milestones : []), ...(Array.isArray(pass.bonuses) ? pass.bonuses : [])];
      const claimable = milestones.some(
        (m) => m && !m.isLocked && !m.isClaimRequestPending && (m.status === "REWARDABLE" || m.status === "CLAIMABLE"),
      );
      if (!claimable || !ready(`tftpass:${passId}`, CLAIM_COOLDOWN_MS)) continue;
      stamp(`tftpass:${passId}`);
      await sendJson("PUT", `/lol-tft-pass/v1/pass/${passId}/milestone/claimAllRewards`).catch(() => {});
    }
  }
}

// Event daily login rewards (the TFT event hub's "Day N" track). The TFT tab claims these one day at a time.
async function sweepDailyLogin() {
  const pass = await getJson(DAILY_LOGIN_PASS_URI).catch(() => null);
  const passId = pass?.info?.passId;
  const milestones = Array.isArray(pass?.milestones) ? pass.milestones : [];
  if (!passId) return;
  for (const milestone of milestones) {
    const id = milestone?.milestoneId;
    if (!id || milestone.status !== "CLAIMABLE" || milestone.isClaimRequestPending) continue;
    if (!ready(`daily:${id}`, CLAIM_COOLDOWN_MS)) continue;
    stamp(`daily:${id}`);
    await sendJson("PUT", `/lol-tft-pass/v1/pass/${passId}/milestone/${id}/reward`).catch(() => {});
  }
}

// Every 3 key fragments become a Hextech Key. Fragments have no other use.
async function sweepKeyFragments() {
  const loot = await getJson(LOOT_URI);
  if (!Array.isArray(loot)) return;
  const count = loot.find((item) => item?.lootId === KEY_FRAGMENT_ID)?.count ?? 0;
  const keys = Math.min(Math.floor(count / KEY_FRAGMENTS_PER_KEY), 50);
  if (keys <= 0 || !ready("keyforge", CLAIM_COOLDOWN_MS)) return;
  stamp("keyforge");
  await sendJson("POST", `/lol-loot/v1/recipes/${KEY_FORGE_RECIPE}/craft?repeat=${keys}`, [KEY_FRAGMENT_ID]).catch(() => {});
}

// Rewards that wait for a pick. Only claimed when there is nothing to choose:
// "ALL" groups, or "SELECTION" groups that allow taking every option. Random and real choices are left alone.
async function sweepGrants() {
  const grants = await getJson(GRANTS_URI);
  if (!Array.isArray(grants)) return;
  for (const grant of grants) {
    const info = grant?.info;
    const group = grant?.rewardGroup;
    if (!info?.id || info.status !== "PENDING_SELECTION" || !group) continue;
    const ids = (Array.isArray(group.rewards) ? group.rewards : []).map((reward) => reward?.id).filter(Boolean);
    if (ids.length === 0) continue;
    const config = group.selectionStrategyConfig ?? {};
    const noChoice =
      group.rewardStrategy === "ALL" ||
      (group.rewardStrategy === "SELECTION" && ids.length <= (config.maxSelectionsAllowed ?? 0) && ids.length >= (config.minSelectionsAllowed ?? 0));
    if (!noChoice || !ready(`grant:${info.id}`, CLAIM_COOLDOWN_MS)) continue;
    stamp(`grant:${info.id}`);
    await sendJson("POST", `${GRANTS_URI}/${info.id}/select`, {
      grantId: info.id,
      rewardGroupId: info.rewardGroupId ?? group.id,
      selections: ids,
    }).catch(() => {});
  }
}

// Bonus rewards for opening enough of one loot item. The claim takes no choice.
async function sweepLootMilestones() {
  const counters = await getJson(LOOT_MILESTONE_COUNTERS_URI);
  if (!Array.isArray(counters)) return;
  for (const counter of counters) {
    const id = counter?.lootMilestonesId;
    const pending = Array.isArray(counter?.readyToClaimMilestones) ? counter.readyToClaimMilestones.length : 0;
    if (!id || pending === 0 || !ready(`milestone:${id}`, CLAIM_COOLDOWN_MS)) continue;
    stamp(`milestone:${id}`);
    await sendJson("POST", `/lol-loot/v1/milestones/${encodeURIComponent(id)}/claim`).catch(() => {});
  }
}

// TFT event skill tree: each rank's reward is claimed by its 1-based rank number, as the TFT tab does.
async function sweepSkillTree() {
  const tree = await getJson(SKILL_TREE_URI).catch(() => null);
  const ranks = tree?.eventSkillTree?.ranks;
  if (!Array.isArray(ranks)) return;
  for (let index = 0; index < ranks.length; index += 1) {
    if (ranks[index]?.state !== "kClaimable") continue;
    const rank = index + 1;
    if (!ready(`skilltree:${rank}`, CLAIM_COOLDOWN_MS)) continue;
    stamp(`skilltree:${rank}`);
    await sendJson("PUT", `/lol-tft-skill-tree/v1/skill-tree-rank/${rank}/claim-rewards`).catch(() => {});
  }
}

function recipeFor(lootId) {
  if (!recipes.has(lootId)) {
    const promise = getJson(`/lol-loot/v1/recipes/initial-item/${encodeURIComponent(lootId)}`)
      .then((list) => (Array.isArray(list) ? (list.find((entry) => entry?.type === "OPEN" && entry.recipeName) ?? null) : null))
      .catch(() => {
        recipes.delete(lootId);
        return null;
      });
    recipes.set(lootId, promise);
  }
  return recipes.get(lootId);
}

async function sweepLoot() {
  const loot = await getJson(LOOT_URI);
  if (!Array.isArray(loot)) return;
  const owned = new Map();
  for (const item of loot) {
    if (item?.lootId) owned.set(item.lootId, item.count ?? 0);
  }
  let actions = 0;
  for (const item of loot) {
    if (actions >= MAX_ACTIONS_PER_SWEEP) break;
    const lootId = item?.lootId;
    const count = item?.count ?? 0;
    if (!lootId || count <= 0 || /^(CURRENCY|MATERIAL)_/.test(lootId)) continue;
    if (!ready(`loot:${lootId}`, CLAIM_COOLDOWN_MS)) continue;
    const recipe = await recipeFor(lootId);
    if (!recipe) continue;
    const isChest = item.type === "CHEST" || /CHEST/i.test(lootId) || /CHEST/i.test(recipe.displayCategories ?? "");
    if (!on("openLoot") || !(isChest ? on("openChests") : on("openMystery"))) continue;
    const slots = Array.isArray(recipe.slots) ? recipe.slots : [];
    const body = [];
    let repeat = count;
    let blocked = false;
    for (const slot of slots) {
      const candidates = Array.isArray(slot?.lootIds) ? slot.lootIds : [];
      const match = candidates.find((id) => (owned.get(id) ?? 0) > 0);
      if (!match) {
        blocked = true;
        break;
      }
      body.push(match);
      repeat = Math.min(repeat, Math.floor((owned.get(match) ?? 0) / Math.max(1, slot.quantity ?? 1)));
    }
    if (blocked || body.length === 0 || repeat <= 0) continue;
    repeat = Math.min(repeat, 25);
    stamp(`loot:${lootId}`);
    actions++;
    for (let i = 0; i < body.length; i++) {
      owned.set(body[i], (owned.get(body[i]) ?? 0) - repeat * (slots[i].quantity ?? 1));
    }
    await sendJson("POST", `/lol-loot/v1/recipes/${encodeURIComponent(recipe.recipeName)}/craft?repeat=${repeat}`, body).catch(() => {});
  }
}

// Champions you own for good (not rented, not free rotation), read from the champion inventory itself.
// Returns null when it can't be read, so nothing is disenchanted on a guess.
async function ownedChampionIds() {
  const list = await getJson(OWNED_CHAMPIONS_URI).catch(() => null);
  if (!Array.isArray(list) || list.length === 0) return null;
  const ids = new Set();
  for (const champion of list) {
    const ownership = champion?.ownership;
    if (typeof champion?.id === "number" && ownership?.owned === true && ownership.rental?.rented !== true) ids.add(champion.id);
  }
  return ids.size ? ids : null;
}

// Champion shards and permanents of champions you already own only turn into Blue Essence, so they are
// disenchanted. Both the loot entry and the champion inventory must agree that the champion is owned.
async function sweepDisenchant() {
  const [loot, owned] = await Promise.all([getJson(LOOT_URI), ownedChampionIds()]);
  if (!Array.isArray(loot) || !owned) return;
  let actions = 0;
  for (const item of loot) {
    if (!active || !on("disenchantOwned") || actions >= MAX_ACTIONS_PER_SWEEP) break;
    const lootId = item?.lootId;
    const count = Number(item?.count ?? 0);
    const championId = Number(item?.storeItemId ?? 0);
    if (!lootId || count <= 0 || !CHAMPION_LOOT.test(lootId)) continue;
    if (item.displayCategories !== "CHAMPION" || item.itemStatus !== "OWNED" || !owned.has(championId)) continue;
    const recipe = item.disenchantRecipeName;
    if (typeof recipe !== "string" || !/disenchant/i.test(recipe)) continue;
    if (!ready(`disenchant:${lootId}`, CLAIM_COOLDOWN_MS)) continue;
    stamp(`disenchant:${lootId}`);
    actions++;
    await sendJson("POST", `/lol-loot/v1/recipes/${encodeURIComponent(recipe)}/craft?repeat=${Math.min(count, 50)}`, [lootId]).catch(() => {});
  }
}

async function isOwned(inventoryType, itemId) {
  if (!inventoryType || itemId == null) return null;
  const list = await getJson(`/lol-inventory/v2/inventory/${encodeURIComponent(inventoryType)}`).catch(() => null);
  if (!Array.isArray(list)) return null;
  return list.some((entry) => entry?.itemId === itemId);
}

async function runShop() {
  if (!active || shopRunning) {
    if (shopRunning) shopQueued = true;
    return;
  }
  if (!on("buy1Be") || !ready("shop-catalog", SHOP_THROTTLE_MS)) return;
  shopRunning = true;
  stamp("shop-catalog");
  try {
    const catalog = await getJson(CATALOG_URI);
    if (!Array.isArray(catalog)) return;
    const cheap = catalog.filter(
      (item) =>
        item?.active === true &&
        Array.isArray(item.prices) &&
        item.prices.some((price) => price?.cost === 1 && price?.currency === "IP"),
    );
    for (const item of cheap) {
      const key = `buy:${item.inventoryType}:${item.itemId}`;
      if (!ready(key, BUY_COOLDOWN_MS)) continue;
      const owned = await isOwned(item.inventoryType, item.itemId);
      if (owned === null) continue;
      stamp(key);
      if (owned) continue;
      await sendJson("POST", BUY_URI, {
        items: [
          {
            itemKey: { itemId: item.itemId, inventoryType: item.inventoryType },
            purchaseCurrencyInfo: { currencyType: "IP", price: 1, purchasable: true },
            source: "store",
            featuredSection: "",
            quantity: 1,
          },
        ],
      }).catch(() => {});
    }
  } finally {
    shopRunning = false;
    if (shopQueued) {
      shopQueued = false;
      scheduleShop();
    }
  }
}

function scheduleClaims() {
  if (!active) return;
  clearTimeout(claimTimer);
  claimTimer = setTimeout(runClaims, SWEEP_DEBOUNCE_MS);
}

function scheduleShop() {
  if (!active || !on("buy1Be")) return;
  clearTimeout(shopDebounce);
  shopDebounce = setTimeout(runShop, SWEEP_DEBOUNCE_MS);
}

async function runClaims() {
  if (!active) return;
  if (claimRunning) {
    claimQueued = true;
    return;
  }
  claimRunning = true;
  try {
    await sweepEvents().catch(() => {});
    await sweepMissions().catch(() => {});
    await sweepTftPasses().catch(() => {});
    await sweepGrants().catch(() => {});
    await sweepLootMilestones().catch(() => {});
    await sweepSkillTree().catch(() => {});
    await sweepDailyLogin().catch(() => {});
    if (on("forgeKeys")) await sweepKeyFragments().catch(() => {});
    if (on("openLoot") && (on("openMystery") || on("openChests"))) await sweepLoot().catch(() => {});
    if (on("disenchantOwned")) await sweepDisenchant().catch(() => {});
  } finally {
    claimRunning = false;
    if (claimQueued) {
      claimQueued = false;
      scheduleClaims();
    }
  }
}

function syncShopTimer() {
  if (active && on("buy1Be")) {
    if (!shopInterval) shopInterval = setInterval(scheduleShop, BUY_FALLBACK_MS);
    scheduleShop();
    return;
  }
  clearInterval(shopInterval);
  clearTimeout(shopDebounce);
  shopInterval = null;
}

function onEnable(utils) {
  api = utils;
  active = true;
  cooldowns.clear();
  recipes.clear();
  const claimPush = () => scheduleClaims();
  const shopPush = () => {
    if (on("buy1Be")) scheduleShop();
  };
  for (const uri of [EVENTS_URI, MISSIONS_URI, TFT_PASS_URI, TFT_PASSES_URI, TFT_EVENT_PASS_URI, DAILY_LOGIN_PASS_URI, LOOT_URI, GRANTS_URI, LOOT_MILESTONE_COUNTERS_URI, SKILL_TREE_URI]) {
    try {
      const off = api.subscribe(uri, claimPush);
      if (off) unsubscribes.push(off);
    } catch {}
  }
  try {
    const off = api.subscribe(STORE_READY_URI, shopPush);
    if (off) unsubscribes.push(off);
  } catch {}
  scheduleClaims();
  syncShopTimer();
}

function onDisable() {
  active = false;
  clearTimeout(claimTimer);
  clearTimeout(shopDebounce);
  clearInterval(shopInterval);
  claimTimer = null;
  shopDebounce = null;
  shopInterval = null;
  claimRunning = false;
  claimQueued = false;
  shopRunning = false;
  shopQueued = false;
  for (const off of unsubscribes) {
    try {
      off();
    } catch {}
  }
  unsubscribes = [];
  cooldowns.clear();
  recipes.clear();
  api = null;
}

function onOptionChange(key) {
  if (!active) return;
  if (key === "buy1Be") {
    syncShopTimer();
    return;
  }
  scheduleClaims();
}

export function init() {
  const registerWith = (utils) => {
    utils.registerPlugin({
      id: PLUGIN_ID,
      name: "Auto Claimer",
      version,
      options: [
        {
          key: "buy1Be",
          label: "Auto-buy 1 BE shop items",
          description: "Buys shop items that cost 1 BE.",
          default: false,
        },
        {
          key: "forgeKeys",
          label: "Forge key fragments",
          description: "Turns every 3 key fragments into a Hextech Key.",
          default: true,
        },
        {
          key: "openLoot",
          label: "Auto-open loot",
          description: "Choose what to open below.",
          default: false,
          children: [
            {
              key: "openMystery",
              label: "Include mystery items",
              description: "Mystery icons, wards, emotes and skins.",
              default: false,
            },
            {
              key: "openChests",
              label: "Include Hextech Chests",
              description: "Uses your keys when a chest needs one.",
              default: false,
            },
          ],
        },
        {
          key: "disenchantOwned",
          label: "Disenchant owned champions",
          description: "Turns champions you already own into Blue Essence. Can't be undone.",
          default: false,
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