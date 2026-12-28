// Pack Rat's Inventories and Items tabs in the Mod Manager. Inventories saves to PackRat.Inventories.json, Items to
// PackRat.Items.json; both apply right away in a game, or when a save loads. Runs in Root.html and only once: the plugin sends it
// again whenever the web view lost it. Talks to the plugin through vuplex.postMessage("slmod|packrat|...") and is
// answered through window.__slpackrat. The names and icons of the game's inventories and items come once per page
// as window.__slpackratData; the game's live sizes and weights come with every load. Every word the tabs show comes from
// the plugin as window.__slpackratWords (Core/TabTexts.cs), and when the game uses a translation pack, the names from
// the pack come as window.__slpackratNames (Core/ShownNames.cs).
(function () {
  if (window.__slpackrat) return;

  const PREFIX = 'slmod|packrat|';
  const MM_PREFIX = 'slmod|modmanager|';
  const GUID = 'com.dev.survivallog.packrat';
  const STYLE_ID = 'slpackrat-css';
  const SAVE_MS = 500;
  const TOAST_MS = 2600;
  const RESET_MS = 3000;
  const SHOWN_STEP = 40;
  const SIDE_MAX = 30;
  // The item categories the tab treats apart: Food has groups of its own, 0 stands for every item.
  const FOOD = 1;
  const EVERYTHING = 0;
  // How many sizes the bar over the items shows.
  const SIZE_COLORS = 6;
  // Sizes in pixels: the room for the preview grid, a cell in the size buttons, an item's cells in the list, the backpack picture.
  const STAGE = { w: 780, h: 250 };
  const PICK_CELL = 6;
  const TILE_CELL = 28;
  const TILE_BOX = 56;
  const HOLDS = { w: 300, h: 130 };
  // The backpack picture is drawn at twice its size, so it stays sharp when the window is scaled up.
  const SHARP = 2;
  const FILES = { grids: 'PackRat.Inventories.json', items: 'PackRat.Items.json' };

  // Exiled's Toolkit's shared look for windows, sent ahead of this script.
  const L = window.ExiledLook;

  // Exiled's Toolkit's page API (window.ExiledToolkit). The game can run the Toolkit's script after this one, so this
  // stays null until the Toolkit's ready queue hands it over.
  let etk = null;

  (window.ExiledToolkitReady = window.ExiledToolkitReady || []).push(api => { etk = api; });

  const SIZE_CHOICES = [[1, 1], [1, 2], [2, 1], [2, 2], [2, 3], [3, 2], [3, 3], [4, 3]];

  // The same categories as the plugin's (Core/Inventories.cs): inventories of about the same size, so one size suits
  // the whole category. The plugin names each inventory's category with every load; categoryOf is only a fallback.
  const CATEGORIES = [
    { key: 'bags', grp: 'bag', en: 'Bags' },
    { key: 'vehicles', grp: 'vehicle', en: 'Vehicles' },
    { key: 'small', grp: 'storage', en: 'Small storage', cells: 24 },
    { key: 'medium', grp: 'storage', en: 'Medium storage', cells: 60 },
    { key: 'large', grp: 'storage', en: 'Large storage', cells: 140 },
    { key: 'xlarge', grp: 'storage', en: 'Extra large storage', cells: Infinity },
  ];
  const CATEGORY = {};
  CATEGORIES.forEach((c, i) => { c.order = i; CATEGORY[c.key] = c; });
  const VEHICLE_IDS = [3, 4, 1022, 1023, 115003];
  const KITTEN_BACKPACK = 1070;

  const LOADS = {
    haul: { en: 'Scavenging run', picks: [[1, 10], [9, 8], [2, 3], [3, 2], [6, 2], [19, 2], [13, 1], [14, 2]] },
    food: { en: 'Food run', picks: [[1, 30]] },
    build: { en: 'Furniture', picks: [[14, 8], [9, 10]] },
    none: { en: 'Empty', picks: [] },
  };

  // Pictures for the inventories the game has none for, by id, then by category. Paths are under Res.
  const FURNITURE = 'Furniture/UI_Item_Icon_';
  const CAR = 'Vehicle/UI_Item_Icon_Vehicle_M_600100101.png';
  const BASKET = FURNITURE + 'diaolan.png';
  const DRAWER = FURNITURE + 'zhiwujia_chouti.png';
  const BOX = FURNITURE + 'zhixiang1.png';
  const RACK = FURNITURE + 'daxingzhiwujia.png';
  const DRONE = FURNITURE + 'wurenji.png';
  const RAT_CAGE = FURNITURE + 'laoshulong_chaoda.png';
  const ROBOT = 'RobotModule/UI_Item_Icon_robotmodule_cargoexpand.png';
  const ALL_PICTURE = BOX;
  const PICTURES = {
    bags: FURNITURE + 'xiuxianbeibao.png', vehicles: CAR, small: BOX, medium: BOX, large: RACK, xlarge: RACK,
    3: BASKET, 1021: BASKET, 1061: ROBOT, 1063: ROBOT, 1064: ROBOT, 1065: FURNITURE + 'xiuxianbeibao.png', 1066: FURNITURE + 'xiuxianbeibao.png',
    1067: DRONE, 1068: DRONE, 5010: DRAWER, 5012: DRAWER, 5013: DRAWER, 5030: DRAWER, 5016: FURNITURE + 'fensuiji.png', 5018: FURNITURE + 'yazhiji.png',
    5019: RAT_CAGE, 5021: RAT_CAGE, 5022: RAT_CAGE, 5123: FURNITURE + 'jianyiqinshe.png', 5124: FURNITURE + 'tulong.png', 5224: FURNITURE + 'tulong.png',
    5125: FURNITURE + 'shuxiang.png', 5126: FURNITURE + 'yuchi.png', 110007: RACK, 110011: RACK,
  };

  const RES = (function () {
    const at = location.href.indexOf('/WebUI/');

    return at < 0 ? 'Res/' : location.href.slice(0, at + 7) + 'Res/';
  })();

  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const isNum = v => typeof v === 'number' && isFinite(v);

  // ===== State =====

  const st = {
    lang: 'en',
    loaded: false,
    asked: false,
    carry: 1,
    itemWeight: 1,
    grids: freshGrids(),
    items: freshItems(),
    tabs: { grids: { root: null, view: null, ctx: null }, items: { root: null, view: null, ctx: null } },
    shown: null,
    timers: {},
    status: { grids: null, items: null },
    resetArmed: null,
    // Counts up when the item settings change, and when the plugin sends its data, so what was worked out from them is dropped.
    rev: 0,
    dataRev: 0,
  };

  const ui = { entry: 'bag:Backpack', level: 0, gq: '', ggrp: 'all', load: 'haul', cat: EVERYTHING, sub: null, iq: '', only: false, shown: SHOWN_STEP, item: null };

  let ENTRIES = [];
  let ITEMS = [];
  let SUBS = {};
  let CATS = {};
  const bagById = new Map();
  const itemById = new Map();

  function freshGrids() {
    return { all: 1, cats: {}, rows: {} };
  }

  function freshItems() {
    return { allOne: false, allHalf: false, cats: {}, subs: {}, ids: {} };
  }

  // The words in one language, or in the language the tab shows. A line the plugin did not send shows in English.
  const wordIn = (lang, en) => window.ExiledText.tr((window.__slpackratWords || {})[lang], en);
  const words = () => (window.__slpackratWords || {})[st.lang];
  const tr = (en, ...args) => window.ExiledText.tr(words(), en, ...args);
  const counted = (one, many, n, ...more) => window.ExiledText.count(words(), one, many, n, ...more);

  // A name from the translation pack goes on top of data.js's English and Chinese (see build).
  const withOwn = (name, own) => own ? Object.assign({}, name, { own }) : name;
  const nameOf = n => n ? n.own || (st.lang === 'zh' ? n.zh : n.en) : '';
  const itemName = it => it.own || (st.lang === 'zh' ? it.zh : it.en);
  const kg = grams => (grams / 1000).toFixed(grams < 10000 ? 1 : 0);
  const limitKg = limit => limit > 0 ? (limit / 1000).toFixed(1) + ' kg' : tr('no limit');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  }

  function injectStyle() {
    L.dress(document);
    if (etk && typeof window.__slpackratCss === 'string') etk.addStyle(document, STYLE_ID, window.__slpackratCss);
  }

  // ===== Game data =====

  // The names and icons, with the game's live sizes and limits on top. Rows of the same player bag (backpack levels
  // 1-4) are one entry with levels.
  function build(live) {
    const D = window.__slpackratData;
    const N = window.__slpackratNames || {};
    const own = (list, id) => isObj(list) ? list[id] : undefined;
    const bags = isObj(live.bags) ? live.bags : {};
    const items = isObj(live.items) ? live.items : {};

    const cats = isObj(live.cats) ? live.cats : {};

    bagById.clear();
    itemById.clear();
    SUBS = overlay(D.subs, N.subs);
    CATS = overlay(D.cats, N.cats);

    const byName = new Map();
    ENTRIES = [];

    for (const src of D.bags) {
      const now = bags[src.id];
      const b = Object.assign({}, src);
      b.name = withOwn(src.name, own(N.bags, src.id));
      b.pieces = (src.pieces || []).map(p => withOwn(p, own(N.furniture, p.id)));

      if (Array.isArray(now) && now.length >= 3) {
        b.w = now[0];
        b.h = now[1];
        b.burden = now[2];
      }

      if (!(b.w > 0 && b.h > 0)) continue;

      b.cat = CATEGORY[cats[b.id]] ? cats[b.id] : categoryOf(b.id, b.w, b.h);
      b.grp = CATEGORY[b.cat].grp;
      bagById.set(b.id, b);

      const key = b.cat === 'bags' ? 'bag:' + b.name.en : 'row:' + b.id;

      if (!byName.has(key)) {
        const entry = { key, grp: b.grp, cat: b.cat, name: b.name, icon: b.icon || PICTURES[b.id] || PICTURES[b.cat], rows: [] };
        byName.set(key, entry);
        ENTRIES.push(entry);
      }

      byName.get(key).rows.push(b);
    }

    ENTRIES.forEach((e, i) => { e.index = i; });
    ENTRIES.sort((a, b) => CATEGORY[a.cat].order - CATEGORY[b.cat].order || a.index - b.index);

    ITEMS = D.items.map(a => {
      const now = items[a[0]];
      const it = { id: a[0], en: a[1], zh: a[2], own: own(N.items, a[0]), w: a[3], h: a[4], g: a[5], cat: a[6], sub: a[7], icon: a[8], stack: a[9] };

      if (Array.isArray(now) && now.length >= 3) {
        it.w = now[0];
        it.h = now[1];
        it.g = now[2];
      }

      // The game's stack limit right now, so a mod that raises it (Stacking) shows here too.
      if (Array.isArray(now) && now[3] > 0) it.stack = now[3];

      return it;
    }).filter(it => it.w > 0 && it.h > 0);

    for (const it of ITEMS) itemById.set(it.id, it);
  }

  // data.js's names by id, each with the pack's name on top when there is one.
  function overlay(names, own) {
    const out = {};

    if (!isObj(names)) return out;

    for (const id of Object.keys(names)) out[id] = withOwn(names[id], isObj(own) ? own[id] : undefined);

    return out;
  }

  // ===== The rules, the same as the plugin's =====

  function categoryOf(id, w, h) {
    if (VEHICLE_IDS.indexOf(id) >= 0) return 'vehicles';
    if (id < 1000 || id === KITTEN_BACKPACK) return 'bags';

    return CATEGORIES.find(c => c.cells && w * h <= c.cells).key;
  }

  const catRule = cat => st.grids.cats[cat] || {};

  // A category's own multiplier beats All.
  function gridScale(cat) {
    const x = catRule(cat).x;

    return isNum(x) && x !== 1 ? x : st.grids.all;
  }

  // What a row of the category gets with no size of its own: the category's size, side by side, else the multiplier.
  function baseOf(b) {
    const rule = catRule(b.cat);
    const scale = gridScale(b.cat);

    return { w: rule.w || scaledCells(b.w, scale), h: rule.h || scaledCells(b.h, scale) };
  }

  const scaledCells = (cells, scale) => Math.max(1, Math.round(cells * scale));

  function scaledLimit(limit) {
    return limit > 0 ? Math.max(1, Math.round(limit * st.carry)) : limit;
  }

  function gridOf(id) {
    const b = bagById.get(id);
    const own = st.grids.rows[id] || {};
    const base = baseOf(b);
    const w = own.w || base.w;
    const h = own.h || base.h;
    const limit = own.kg != null ? Math.round(own.kg * 1000) : scaledLimit(b.burden);

    return { w, h, limit, gameW: b.w, gameH: b.h, gameLimit: b.burden, hasOverride: !!(own.w || own.h || own.kg != null) };
  }

  function setRow(id, patch) {
    const base = baseOf(bagById.get(id));
    const cur = Object.assign({}, st.grids.rows[id], patch);

    if (cur.w === base.w) delete cur.w;
    if (cur.h === base.h) delete cur.h;
    if (cur.kg == null) delete cur.kg;

    if (Object.keys(cur).length) st.grids.rows[id] = cur;
    else delete st.grids.rows[id];

    changed('grids');
  }

  function setCat(cat, patch) {
    const cur = Object.assign({}, st.grids.cats[cat], patch);

    for (const k of Object.keys(cur)) if (cur[k] == null) delete cur[k];
    if (cur.x === 1) delete cur.x;

    if (Object.keys(cur).length) st.grids.cats[cat] = cur;
    else delete st.grids.cats[cat];

    changed('grids');
  }

  function isEntryChanged(e) {
    return e.rows.some(r => { const g = gridOf(r.id); return g.w !== g.gameW || g.h !== g.gameH || g.hasOverride; });
  }

  // Item setting beats food group, which beats category, which beats "All items 1x1", then "All items half size", then
  // the game.
  function sizeOf(it) {
    const s = st.items;
    const own = s.ids[it.id];
    if (own && own.size) return { w: own.size[0], h: own.size[1], from: 'item' };

    const sub = it.cat === 1 ? s.subs[it.sub] : null;
    if (sub && sub.size) return { w: sub.size[0], h: sub.size[1], from: 'sub' };

    const cat = s.cats[it.cat];
    if (cat && cat.size) return { w: cat.size[0], h: cat.size[1], from: 'cat' };
    if (s.allOne) return { w: 1, h: 1, from: 'all' };
    if (s.allHalf) return Object.assign(halfOf(it), { from: 'half' });

    return { w: it.w, h: it.h, from: 'game' };
  }

  // Each side halved and rounded down, never under 1; a long item whose halves would come out square stays long.
  function halfOf(it) {
    let w = Math.max(1, Math.floor(it.w / 2));
    let h = Math.max(1, Math.floor(it.h / 2));

    if (w === h && it.w > it.h) w = Math.ceil(it.w / 2);
    else if (w === h && it.h > it.w) h = Math.ceil(it.h / 2);

    return { w, h };
  }

  function gramsOf(it) {
    const s = st.items;
    const own = s.ids[it.id];
    if (own && own.g != null) return { g: own.g, from: 'item' };
    if (it.g <= 0) return { g: it.g, from: 'game' };

    const sub = it.cat === 1 ? s.subs[it.sub] : null;
    const cat = s.cats[it.cat];
    const scale = sub && sub.x != null ? sub.x : cat && cat.x != null ? cat.x : st.itemWeight;
    const from = sub && sub.x != null ? 'sub' : cat && cat.x != null ? 'cat' : st.itemWeight !== 1 ? 'all' : 'game';

    return { g: Math.round(it.g * scale), from };
  }

  function setRule(kind, key, patch) {
    const bucket = st.items[kind];
    const cur = Object.assign({}, bucket[key], patch);

    for (const k of Object.keys(cur)) if (cur[k] == null) delete cur[k];

    if (Object.keys(cur).length) bucket[key] = cur;
    else delete bucket[key];

    changed('items');
  }

  function sizeCounts(list) {
    const counts = new Map();

    for (const it of list) {
      const s = sizeOf(it);
      const k = s.w + 'x' + s.h;
      counts.set(k, (counts.get(k) || 0) + 1);
    }

    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }

  // A fixed pseudo-random pick, so the same load always holds the same items.
  function sampleLoad(name) {
    const out = [];
    let seed = 7;

    for (const [cat, n] of LOADS[name].picks) {
      const pool = ITEMS.filter(i => i.cat === cat && i.icon);

      for (let k = 0; k < n && pool.length; k++) {
        seed = (seed * 9301 + 49297) % 233280;
        out.push(pool[seed % pool.length]);
      }
    }

    return out;
  }

  // First fit, biggest items first. The game's packing may lay things out differently.
  function pack(w, h, list) {
    const used = Array.from({ length: h }, () => new Array(w).fill(false));
    const placed = [];
    const left = [];
    const sorted = list.map(it => ({ it, s: sizeOf(it) })).sort((a, b) => b.s.w * b.s.h - a.s.w * a.s.h);

    for (const { it, s } of sorted) {
      const at = findSpot(used, w, h, s.w, s.h);
      if (!at) { left.push(it); continue; }

      for (let y = at.y; y < at.y + s.h; y++) for (let x = at.x; x < at.x + s.w; x++) used[y][x] = true;

      placed.push({ it, x: at.x, y: at.y, w: s.w, h: s.h });
    }

    return { placed, left };
  }

  function findSpot(used, w, h, iw, ih) {
    for (let y = 0; y + ih <= h; y++) {
      for (let x = 0; x + iw <= w; x++) {
        if (isFree(used, x, y, iw, ih)) return { x, y };
      }
    }

    return null;
  }

  function isFree(used, x, y, iw, ih) {
    for (let yy = y; yy < y + ih; yy++) for (let xx = x; xx < x + iw; xx++) if (used[yy][xx]) return false;

    return true;
  }

  // ===== Files =====

  function gridsFromFile(f) {
    const g = freshGrids();
    if (!isObj(f)) return g;

    if (isObj(f.scale) && isNum(f.scale.all)) g.all = f.scale.all;

    if (isObj(f.cats)) {
      for (const key of Object.keys(f.cats)) {
        const c = f.cats[key];
        if (!CATEGORY[key] || !isObj(c)) continue;

        const rule = {};
        if (isNum(c.x) && c.x !== 1) rule.x = c.x;
        if (isNum(c.w)) rule.w = c.w;
        if (isNum(c.h)) rule.h = c.h;
        if (Object.keys(rule).length) g.cats[key] = rule;
      }
    }

    if (isObj(f.rows)) {
      for (const id of Object.keys(f.rows)) {
        const r = f.rows[id];
        if (!isObj(r)) continue;

        const row = {};
        if (isNum(r.w)) row.w = r.w;
        if (isNum(r.h)) row.h = r.h;
        if (isNum(r.kg)) row.kg = r.kg;
        if (Object.keys(row).length) g.rows[id] = row;
      }
    }

    return g;
  }

  function gridsToFile() {
    const g = st.grids;

    return { scale: g.all !== 1 ? { all: g.all } : {}, cats: g.cats, rows: g.rows };
  }

  function itemsFromFile(f) {
    const s = freshItems();
    if (!isObj(f)) return s;

    s.allOne = f.allOne === true;
    s.allHalf = f.allHalf === true;

    for (const kind of ['cats', 'subs', 'ids']) {
      if (!isObj(f[kind])) continue;

      for (const key of Object.keys(f[kind])) {
        const r = f[kind][key];
        if (!isObj(r)) continue;

        const rule = {};
        if (Array.isArray(r.size) && r.size.length === 2 && isNum(r.size[0]) && isNum(r.size[1])) rule.size = [r.size[0], r.size[1]];
        if (kind !== 'ids' && isNum(r.x)) rule.x = r.x;
        if (kind === 'ids' && isNum(r.g)) rule.g = r.g;
        if (Object.keys(rule).length) s[kind][key] = rule;
      }
    }

    return s;
  }

  // ===== Talking to the plugin =====

  function send(msg) {
    if (etk) etk.send(PREFIX, msg);
  }

  function askForData() {
    if (st.asked) return;

    st.asked = true;
    const verb = window.__slpackratData ? 'load' : 'load|data';

    if (window.vuplex) send(verb);
    else window.addEventListener('vuplexready', () => send(verb), { once: true });
  }

  // Each change is saved a moment after the last one, so a held + button sends one save.
  function changed(kind) {
    st.status[kind] = { pending: true };
    st.rev++;
    clearTimeout(st.timers[kind]);
    st.timers[kind] = setTimeout(() => flush(kind), SAVE_MS);
  }

  function flush(kind) {
    clearTimeout(st.timers[kind]);
    st.timers[kind] = null;

    if (kind === 'grids') send('grids|save|' + JSON.stringify(gridsToFile()));
    else if (kind === 'items') send('items|save|' + JSON.stringify(st.items));
    else if (kind === 'iw') sendModManager('set', [GUID, 'Weight', 'ItemWeight', String(Number(st.itemWeight.toFixed(2)))]);
  }

  // ItemWeight is an ordinary setting, so the Mod Manager writes it: then its own Mods screen shows the new value too.
  function sendModManager(verb, parts) {
    if (etk) etk.send(MM_PREFIX, [verb].concat(parts.map(encodeURIComponent)).join('|'));
  }

  function flushAll() {
    for (const kind of Object.keys(st.timers)) if (st.timers[kind]) flush(kind);
  }

  function setItemWeight(v) {
    st.itemWeight = v;
    st.rev++;
    clearTimeout(st.timers.iw);
    st.timers.iw = setTimeout(() => flush('iw'), SAVE_MS);
  }

  function data(d) {
    st.asked = false;

    if (!isObj(d) || !window.__slpackratData) return;

    build(d);
    st.rev++;
    st.dataRev++;
    st.carry = isNum(d.carryWeight) ? d.carryWeight : 1;
    st.itemWeight = isNum(d.itemWeight) ? d.itemWeight : 1;
    st.grids = gridsFromFile(d.grids);
    st.items = itemsFromFile(d.itemsFile);
    st.loaded = true;

    if (Array.isArray(d.problems) && d.problems.length) toast(d.problems.join(' '), true);

    rerender();
  }

  function saved(kind, ok, msg) {
    st.status[kind] = ok ? null : { error: String(msg || '') };

    if (!ok) toast(msg || tr('Not saved.'), true);

    rerender();
  }

  // ===== Shared drawing =====

  const el = (tag, cls, text) => L.el(document, tag, cls, text);

  function add(parent, ...nodes) {
    nodes.forEach(node => parent.appendChild(node));

    return parent;
  }

  function button(cls, act, text) {
    const node = el('button', cls, text);
    node.type = 'button';
    node.dataset.act = act;

    return node;
  }

  function setStyle(node, name, value) {
    const kept = node.__prStyle || (node.__prStyle = {});
    if (kept[name] === value) return;

    kept[name] = value;
    node.style[name] = value;
  }

  // Works a value out again only when its key is new.
  const known = {};

  function once(name, key, make) {
    if (!known[name] || known[name].key !== key) known[name] = { key, value: make() };

    return known[name].value;
  }

  // What a number box is set to by a typed text: a number inside the limits, null to follow again, or undefined for
  // no change. Only a box with a start can be blanked to follow; any other text with no number in it changes nothing.
  function typedValue(text, spec) {
    if (String(text).trim() === '' && spec.start) return null;

    const v = parseFloat(text);

    return isNum(v) ? inLimits(v, spec) : undefined;
  }

  function inLimits(v, spec) {
    return +Math.min(spec.max, Math.max(spec.min, Math.round(v / spec.step) * spec.step)).toFixed(2);
  }

  // What - (dir -1) and + (dir 1) set. A blank box steps from what is shown, then from its start.
  function steppedValue(text, shown, dir, spec) {
    const typed = parseFloat(text);
    const last = parseFloat(shown);
    const from = isNum(typed) ? typed : isNum(last) ? last : spec.start ? spec.start() : spec.min;

    return inLimits(from + spec.step * dir, spec);
  }

  // spec: step, min, max, set(value), and start() for a box that can be blank.
  function stepper(spec, unit) {
    const node = el('div', 'ex-step pr-step');
    const less = button('ex-btn', 'step', '\u2212');
    const more = button('ex-btn', 'step', '+');
    less.__arg = -1;
    more.__arg = 1;
    node.__spec = spec;
    node.__box = el('input', 'ex-in');
    node.__box.inputMode = 'decimal';
    if (spec.start) node.__box.placeholder = tr('auto');
    add(node, less, node.__box, more, el('span', 'pr-unit', unit || ''));

    return node;
  }

  // A box being typed in keeps its text until the setting itself changes.
  function drawStep(node, value) {
    const text = value == null ? '' : String(value);
    const box = node.__box;
    if (node.__shown === text && (box.value === text || box === document.activeElement)) return;

    node.__shown = text;
    box.value = text;
  }

  function setStep(node, value) {
    if (value !== undefined) node.__spec.set(value);

    rerender();
    node.__box.value = node.__shown;
  }

  // Every word typed has to be somewhere in the texts, in any order, so extra spaces change nothing.
  function matchesSearch(texts, query) {
    const words = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);

    return words.every(w => texts.some(s => s && String(s).toLowerCase().includes(w)));
  }

  function searchBox(name, set) {
    const box = el('input');
    box.type = 'text';
    box.__typed = set;

    return { root: add(el('div', 'ex-find'), box), box, name };
  }

  function drawSearch(find, value, placeholder) {
    L.attr(find.box, 'placeholder', placeholder);
    if (find.box.value !== value && find.box !== document.activeElement) find.box.value = value;
  }

  function toast(text, isWarn) {
    const tab = st.shown && st.tabs[st.shown];
    if (!tab || !tab.root) return;

    const node = el('div', 'pr-toast' + (isWarn ? ' warn' : ''), text);
    tab.root.appendChild(node);
    setTimeout(() => node.remove(), TOAST_MS);
  }

  function footer(kind) {
    const ctx = st.tabs[kind].ctx;
    if (!ctx || typeof ctx.footer !== 'function') return;

    const s = st.status[kind];

    try {
      if (s && s.error) ctx.footer('<b>' + FILES[kind] + '</b> &middot; ' + tr('not saved: {0}', esc(s.error)), true);
      else if (s && s.pending) ctx.footer('<b>' + FILES[kind] + '</b> &middot; ' + tr('saving'), false);
      else ctx.footer(tr('Saved to <b>{0}</b>. In a game, changes apply right away.', FILES[kind]), false);
    } catch (e) { /* Mod Manager's footer is gone; the tab still works */ }
  }

  // A reset asks for a second click instead of a dialog box.
  function drawReset(node, act, label) {
    L.text(node, st.resetArmed === act ? tr('Click again to reset') : label);
  }

  function reset(act) {
    if (st.resetArmed !== act) {
      st.resetArmed = act;
      setTimeout(() => { if (st.resetArmed === act) { st.resetArmed = null; rerender(); } }, RESET_MS);

      return;
    }

    st.resetArmed = null;

    if (act === 'reset-grids') {
      st.grids = freshGrids();
      changed('grids');
    } else {
      st.items = freshItems();
      changed('items');
      setItemWeight(1);
    }
  }

  // A picker of one thing: a chip with a name and a count or a size.
  function makeChip(act) {
    const chip = button('ex-chip', act);
    chip.__name = chip.appendChild(el('span'));
    chip.__count = chip.appendChild(el('b'));

    return chip;
  }

  function drawChip(chip, arg, name, count, isOn) {
    chip.__arg = arg;
    L.text(chip.__name, name);
    L.text(chip.__count, count);
    L.cls(chip, 'ex-chip' + (isOn ? ' on' : ''));
  }

  function rerender() {
    if (!st.shown) return;

    const kind = st.shown;
    const tab = st.tabs[kind];
    if (!tab.root) return;

    // The fixed words are written once, so another language builds the tab again.
    if (!tab.view || tab.view.lang !== st.lang) {
      tab.root.textContent = '';
      tab.view = kind === 'grids' ? buildGrids() : buildItems();
      tab.view.lang = st.lang;
      tab.view.note = el('div', 'ex-note pr-note');
      add(tab.root, tab.view.win, tab.view.note);
    }

    const view = tab.view;
    const isEmpty = st.loaded && kind === 'grids' && !ENTRIES.length;
    L.show(view.win, st.loaded && !isEmpty);
    L.show(view.note, !st.loaded || isEmpty);

    if (!st.loaded) {
      L.text(view.note, tr("Loading the game's inventories and items..."));
      askForData();

      return;
    }

    if (isEmpty) L.text(view.note, tr('No inventories found.'));
    else if (kind === 'grids') drawGrids(view);
    else drawItems(view);

    footer(kind);
  }

  // ===== Inventories =====

  // The inventory picked in the list, and the level of it.
  const pickedEntry = () => ENTRIES.find(e => e.key === ui.entry) || ENTRIES[0];
  const pickedRow = () => pickedEntry().rows[ui.level];

  function line(label, ...nodes) {
    return add(el('div', 'ex-line pr-line'), el('span', '', label), ...nodes);
  }

  function buildGrids() {
    const v = { win: el('div', 'pr-win') };
    const side = el('div', 'ex-side pr-side');

    v.scale = stepper({ step: 0.25, min: 0.5, max: 3, set: value => { st.grids.all = value; changed('grids'); } }, 'x');
    v.scaleBox = add(el('div', 'ex-grp pr-all'), add(el('div', 'ex-two'), el('b', '', tr('All inventories')), el('span', 'ex-soft', tr('Size multiplier'))), v.scale);
    v.find = searchBox('grids', text => { ui.gq = text; });
    v.chips = el('div', 'ex-chips');
    v.list = el('div', 'ex-scroll pr-list');
    v.none = el('div', 'ex-note', tr('Nothing matches.'));
    v.reset = button('ex-btn danger pr-reset', 'reset-grids');
    add(side, v.scaleBox, v.find.root, v.chips, v.list, v.none, v.reset);

    v.icon = el('img');
    v.name = el('div', 'ex-name');
    v.sub = el('div', 'ex-soft');
    v.levels = el('div', 'ex-chips pr-levels');
    const head = add(el('div', 'pr-head'), add(el('div', 'ex-plate'), v.icon), add(el('div', 'pr-names'), v.name, v.sub), v.levels);

    v.preview = el('div', 'ex-grp pr-preview');
    v.loads = el('div', 'ex-chips');
    v.cells = el('b');
    v.diff = el('span');
    v.fits = el('span', 'ex-pill');
    v.stage = el('div', 'pr-stage');
    v.grid = el('div', 'pr-cells');
    v.ghost = el('div', 'pr-ghost');
    v.ghostSize = v.ghost.appendChild(el('em'));
    v.tiles = el('div', 'pr-tiles');
    v.canvas = add(el('div', 'pr-canvas'), v.grid, v.tiles, v.ghost);
    v.verdict = el('b');
    v.verdictMore = el('span', 'ex-soft');
    v.load = el('span', 'pr-load');
    v.loadBar = add(el('div', 'ex-bar'), el('i'));
    v.loadBox = add(el('div', 'pr-loadbox'), v.load, v.loadBar);
    add(v.preview,
      add(el('div', 'ex-h pr-ph'), el('span', '', tr('Preview')), v.loads, el('span', 'pr-gap'), v.cells, v.diff, v.fits),
      add(v.stage, v.canvas),
      add(el('div', 'pr-verdict'), add(el('div', 'pr-says'), v.verdict, v.verdictMore), v.loadBox));

    add(v.win, side, add(el('div', 'ex-main pr-main'), head, add(el('div', 'pr-cards'), categoryCard(v), inventoryCard(v)), v.preview));

    return v;
  }

  // The size of every inventory in the category, and its own multiplier. A blank side follows the multiplier.
  function categoryCard(v) {
    const side = name => ({ step: 1, min: 1, max: SIDE_MAX, set: value => setCat(pickedRow().cat, { [name]: value }), start: () => baseOf(pickedRow())[name] });

    v.catName = el('span');
    v.catCount = el('em');
    v.catReset = button('ex-btn', 'clear-cat', tr('Reset'));
    v.catX = stepper({ step: 0.25, min: 0.5, max: 3, set: value => setCat(pickedRow().cat, { x: value }) }, 'x');
    v.catW = stepper(side('w'));
    v.catH = stepper(side('h'));
    v.catBox = el('div', 'ex-grp');

    return add(v.catBox, add(el('div', 'ex-h'), el('em', '', tr('Category')), v.catName, v.catCount, el('span', 'pr-gap'), v.catReset),
      line(tr('Multiplier'), v.catX), line(tr('Columns'), v.catW), line(tr('Rows'), v.catH));
  }

  function inventoryCard(v) {
    const own = (name, spec) => Object.assign(spec, { set: value => setRow(pickedRow().id, { [name]: value }) });
    const soft = () => el('i', 'ex-soft');

    v.source = el('em');
    v.rowReset = button('ex-btn', 'clear-row', tr('Reset'));
    v.w = stepper(own('w', { step: 1, min: 1, max: SIDE_MAX }));
    v.h = stepper(own('h', { step: 1, min: 1, max: SIDE_MAX }));
    v.kg = stepper(own('kg', { step: 0.5, min: 0.5, max: 9999 }), 'kg');
    v.wSoft = soft();
    v.hSoft = soft();
    v.kgSoft = soft();
    v.noLimit = el('i', 'pr-nolimit', tr('No limit'));
    v.rowBox = el('div', 'ex-grp');

    return add(v.rowBox, add(el('div', 'ex-h'), el('span', '', tr('This inventory')), v.source, el('span', 'pr-gap'), v.rowReset),
      line(tr('Columns'), v.wSoft, v.w), line(tr('Rows'), v.hSoft, v.h), line(tr('Weight limit'), v.kgSoft, v.noLimit, v.kg));
  }

  function drawGrids(v) {
    const entry = pickedEntry();
    ui.entry = entry.key;
    ui.level = Math.min(ui.level, entry.rows.length - 1);

    const r = entry.rows[ui.level];
    const g = gridOf(r.id);

    drawStep(v.scale, st.grids.all.toFixed(2));
    L.cls(v.scaleBox, 'ex-grp pr-all' + (st.grids.all !== 1 ? ' set' : ''));
    drawSearch(v.find, ui.gq, tr('Search'));
    drawFilters(v);
    drawEntries(v);
    drawReset(v.reset, 'reset-grids', tr('Reset all inventories'));

    L.img(v.icon, RES + entry.icon);
    L.text(v.name, nameOf(entry.name));
    L.text(v.sub, aboutRow(r));
    drawLevels(v, entry);
    drawCategory(v, r);
    drawInventory(v, r, g);
    drawPreview(v, r, g);
  }

  function categoryName(cat) {
    return tr(CATEGORY[cat].en);
  }

  // What the category is set to: its multiplier and its size.
  function catSummary(cat) {
    const rule = catRule(cat);
    const bits = [];

    if (isNum(rule.x) && rule.x !== 1) bits.push(rule.x.toFixed(2) + 'x');
    if (rule.w || rule.h) bits.push((rule.w || '-') + 'x' + (rule.h || '-'));

    return bits.join(' \u00b7 ');
  }

  function drawFilters(v) {
    const n = { all: ENTRIES.length, bag: 0, vehicle: 0, storage: 0, chg: 0 };

    for (const e of ENTRIES) {
      n[e.grp]++;
      if (isEntryChanged(e)) n.chg++;
    }

    const chips = [['all', tr('All')], ['bag', tr('Bags')], ['vehicle', tr('Vehicles')], ['storage', tr('Storage')], ['chg', tr('Changed')]];
    L.list(v.chips, chips, c => c[0], () => makeChip('filter'), (chip, c) => drawChip(chip, c[0], c[1], n[c[0]], ui.ggrp === c[0]));
  }

  function entryMatches(e) {
    if (ui.ggrp === 'chg' && !isEntryChanged(e)) return false;
    if (ui.ggrp !== 'all' && ui.ggrp !== 'chg' && e.grp !== ui.ggrp) return false;
    return matchesSearch(e.texts || (e.texts = entryTexts(e)), ui.gq);
  }

  // Every name a search looks in: the inventory's and its furniture's, in English, Chinese and the pack's language.
  const nameTexts = n => [n.en, n.zh, n.own];
  const entryTexts = e => [...nameTexts(e.name), ...e.rows.flatMap(r => (r.pieces || []).flatMap(nameTexts))];

  // Each category's name goes above its inventories.
  function drawEntries(v) {
    const rows = [];
    let cat = '';

    for (const e of ENTRIES) {
      if (!entryMatches(e)) continue;
      if (e.cat !== cat) rows.push({ key: 'cat:' + e.cat, cat: e.cat, first: e.key });

      cat = e.cat;
      rows.push({ key: e.key, entry: e });
    }

    L.show(v.list, rows.length > 0);
    L.show(v.none, !rows.length);
    L.list(v.list, rows, row => row.key, row => row.entry ? makeEntry() : makeGroup(), (node, row) => row.entry ? drawEntry(node, row.entry) : drawGroup(node, row));
  }

  function makeGroup() {
    const node = el('div', 'pr-group');
    node.dataset.act = 'entry';
    node.__name = node.appendChild(el('span'));
    node.__sum = node.appendChild(el('b'));

    return node;
  }

  function drawGroup(node, row) {
    node.__arg = row.first;
    L.text(node.__name, categoryName(row.cat));
    L.text(node.__sum, catSummary(row.cat));
  }

  function makeEntry() {
    const node = el('div');
    node.dataset.act = 'entry';
    node.__img = el('img');
    node.__img.loading = 'lazy';
    node.__name = el('b');
    node.__old = el('s');
    node.__size = el('span');
    node.__kg = el('span');
    node.__more = el('span');

    return add(node, node.__img, add(el('div', 'pr-names'), node.__name, add(el('div', 'pr-meta'), node.__old, node.__size, node.__kg, node.__more)));
  }

  function drawEntry(node, e) {
    const r = e.rows[0];
    const g = gridOf(r.id);
    const isResized = g.w !== g.gameW || g.h !== g.gameH;

    node.__arg = e.key;
    L.cls(node, 'ex-row act pr-entry' + (e.key === ui.entry ? ' on' : ''));
    L.img(node.__img, RES + e.icon);
    L.text(node.__name, nameOf(e.name));
    L.text(node.__old, isResized ? g.gameW + 'x' + g.gameH : '');
    L.text(node.__size, g.w + 'x' + g.h);
    L.cls(node.__size, isResized ? 'pr-new' : '');
    L.text(node.__kg, limitKg(g.limit));
    L.cls(node.__kg, g.limit !== g.gameLimit ? 'pr-new' : '');
    L.text(node.__more, e.rows.length > 1 ? counted('{0} level', '{0} levels', e.rows.length) : r.npieces > 1 ? counted('{0} piece', '{0} pieces', r.npieces) : r.npieces === 1 ? nameOf(r.pieces[0]) : '');
  }

  function aboutRow(r) {
    const some = r.pieces.slice(0, 4).map(nameOf).join(tr(', '));
    const bits = [categoryName(r.cat)];

    if (r.npieces) bits.push(tr('Used by {0}', r.npieces > 4 ? tr('{0} and {1} more', some, r.npieces - 4) : some));
    if (r.accept) bits.push(tr('{0} only', itemCatName(r.accept)));

    return bits.join(' \u00b7 ');
  }

  function drawLevels(v, entry) {
    const levels = entry.rows.length > 1 ? entry.rows : [];

    L.show(v.levels, levels.length > 0);
    L.list(v.levels, levels, r => r.id, () => makeChip('level'), (chip, r, i) => {
      const g = gridOf(r.id);
      drawChip(chip, i, tr('Level {0}', i + 1), g.w + 'x' + g.h, i === ui.level);
    });
  }

  function drawCategory(v, r) {
    const rule = catRule(r.cat);
    const isSet = Object.keys(rule).length > 0;

    L.cls(v.catBox, 'ex-grp' + (isSet ? ' set' : ''));
    L.text(v.catName, categoryName(r.cat));
    L.text(v.catCount, counted('{0} inventory', '{0} inventories', ENTRIES.filter(e => e.cat === r.cat).length));
    L.show(v.catReset, isSet);
    drawStep(v.catX, (isNum(rule.x) ? rule.x : 1).toFixed(2));
    drawStep(v.catW, rule.w || '');
    drawStep(v.catH, rule.h || '');
  }

  // Where the inventory's size comes from.
  function sourceOf(r) {
    const own = st.grids.rows[r.id] || {};
    const rule = catRule(r.cat);
    const scale = gridScale(r.cat);

    if (own.w || own.h) return tr('Custom');
    if (rule.w || rule.h) return tr('Category size');
    if (scale === 1) return tr('Default');

    return isNum(rule.x) && rule.x !== 1 ? tr('Category multiplier ({0}x)', scale.toFixed(2)) : tr('All multiplier ({0}x)', scale.toFixed(2));
  }

  function drawInventory(v, r, g) {
    const own = st.grids.rows[r.id] || {};
    const hasLimit = g.gameLimit > 0 || own.kg != null;
    const was = (now, game) => now === game ? '' : tr('default {0}', game);

    L.cls(v.rowBox, 'ex-grp' + (g.hasOverride ? ' set' : ''));
    L.text(v.source, sourceOf(r));
    L.show(v.rowReset, g.hasOverride);
    drawStep(v.w, g.w);
    drawStep(v.h, g.h);
    L.text(v.wSoft, was(g.w, g.gameW));
    L.text(v.hSoft, was(g.h, g.gameH));
    L.show(v.kg, hasLimit);
    L.show(v.noLimit, !hasLimit);
    if (hasLimit) drawStep(v.kg, (g.limit / 1000).toFixed(1));
    L.text(v.kgSoft, hasLimit && g.limit !== g.gameLimit ? tr('default {0}', limitKg(g.gameLimit)) : '');
  }

  function drawPreview(v, r, g) {
    L.list(v.loads, Object.keys(LOADS), k => k, () => makeChip('load'), (chip, k) => drawChip(chip, k, tr(LOADS[k].en), '', ui.load === k));

    const cells = g.w * g.h;
    const diff = Math.round((cells / (g.gameW * g.gameH) - 1) * 100);
    const fits = g.w <= 16 && g.h <= 12;

    L.text(v.cells, counted('{0} cell', '{0} cells', cells));
    L.text(v.diff, diff === 0 ? tr('(default)') : (diff > 0 ? '+' : '') + diff + '%');
    L.cls(v.diff, diff > 0 ? 'ex-good' : diff < 0 ? 'ex-bad' : 'ex-soft');
    L.text(v.fits, fits ? tr('Fits on a 1080p screen') : tr('May need scrolling at 1080p'));
    L.cls(v.fits, 'ex-pill ' + (fits ? 'good' : 'warn'));

    const cell = Math.max(8, Math.min(36, Math.floor(STAGE.w / Math.max(g.w, g.gameW)), Math.floor(STAGE.h / Math.max(g.h, g.gameH))));
    const packed = once('packed', [r.id, g.w, g.h, ui.load, st.rev].join(), () => {
      const load = sampleLoad(ui.load).filter(it => !r.accept || it.cat === r.accept);

      return Object.assign(pack(g.w, g.h, load), { count: load.length });
    });

    placeBox(v.canvas, 0, 0, Math.max(g.w, g.gameW) * cell, Math.max(g.h, g.gameH) * cell);
    placeBox(v.grid, 0, 0, g.w * cell, g.h * cell);
    setStyle(v.grid, 'backgroundSize', cell + 'px ' + cell + 'px');
    placeBox(v.ghost, 0, 0, g.gameW * cell, g.gameH * cell);
    L.text(v.ghostSize, tr('default {0}', g.gameW + 'x' + g.gameH));
    L.list(v.tiles, packed.placed, p => p.it.id, () => add(el('div', 'pr-it'), el('img')), (node, p) => {
      placeBox(node, p.x * cell, p.y * cell, p.w * cell, p.h * cell);
      L.img(node.firstChild, RES + p.it.icon);
    });

    drawVerdict(v, g, packed);
  }

  function placeBox(node, x, y, w, h) {
    setStyle(node, 'left', x + 'px');
    setStyle(node, 'top', y + 'px');
    setStyle(node, 'width', w + 'px');
    setStyle(node, 'height', h + 'px');
  }

  function drawVerdict(v, g, packed) {
    const grams = packed.placed.reduce((sum, p) => sum + gramsOf(p.it).g, 0);
    const free = g.w * g.h - packed.placed.reduce((sum, p) => sum + p.w * p.h, 0);
    const left = packed.left.length;
    const isShrunk = g.w < g.gameW || g.h < g.gameH;

    L.text(v.verdict, !packed.count ? tr('Empty.') : left ? counted("{0} of {1} items doesn't fit.", "{0} of {1} items don't fit.", left, packed.count) : counted('{0} item fits.', 'All {0} items fit.', packed.count));
    L.cls(v.verdict, !packed.count ? '' : left ? 'ex-warn' : 'ex-good');
    L.text(v.verdictMore, left ? (isShrunk ? tr('In a game, they go into the shopping bags in the living room.') : '') : counted('{0} cell free.', '{0} cells free.', free));

    L.show(v.loadBox, g.limit > 0);
    if (!(g.limit > 0)) return;

    const isOver = grams > g.limit;
    L.text(v.load, kg(grams) + ' / ' + (g.limit / 1000).toFixed(1) + ' kg');
    L.cls(v.load, 'pr-load' + (isOver ? ' ex-bad' : ''));
    L.cls(v.loadBar, 'ex-bar' + (isOver ? ' bad' : ''));
    L.bar(v.loadBar, grams / g.limit);
  }

  // ===== Items =====

  function buildItems() {
    const v = { win: el('div', 'pr-win') };

    v.cats = el('div', 'ex-scroll pr-list');
    v.reset = button('ex-btn danger pr-reset', 'reset-items');
    const side = add(el('div', 'ex-side pr-catside'), v.cats, v.reset);

    v.icon = el('img');
    v.name = el('div', 'ex-name');
    v.sub = el('div', 'ex-soft');
    v.legend = el('div', 'pr-legend');
    v.sizes = el('div', 'pr-sizes');
    v.ruleBox = el('div', 'ex-grp');
    v.sizeLabel = el('span');
    v.allPick = sizePicker('all-size', [['', tr('Default')], ['one', '1x1', 1, 1], ['half', tr('Half size')]]);
    v.rulePick = sizePicker('rule-size', itemSizes());
    v.allWeight = stepper({ step: 0.05, min: 0.1, max: 3, set: setItemWeight }, 'x');
    v.ruleWeight = stepper({ step: 0.05, min: 0, max: 5, set: value => setPickedRule({ x: value }) }, 'x');
    v.ruleReset = button('ex-btn', 'clear-weight', tr('Reset'));
    v.hint = el('div', 'ex-soft', tr('Category and item settings override these.'));
    add(v.ruleBox, add(el('div', 'ex-h'), v.sizeLabel), v.allPick, v.rulePick, line(tr('Weight'), v.ruleReset, v.allWeight, v.ruleWeight), v.hint);

    v.find = searchBox('items', text => { ui.iq = text; ui.shown = SHOWN_STEP; });
    v.chips = el('div', 'ex-chips');
    v.scroll = el('div', 'ex-scroll pr-scroll');
    v.items = v.scroll.appendChild(el('div', 'pr-items'));
    v.none = el('div', 'ex-note', tr('Nothing matches.'));

    if (window.IntersectionObserver) {
      v.more = L.grow(v.scroll, () => {
        if (ui.shown >= shownItems().length) return;

        ui.shown += SHOWN_STEP;
        rerender();
      });
    }

    const head = add(el('div', 'pr-head'), add(el('div', 'ex-plate'), v.icon), add(el('div', 'pr-names'), v.name, v.sub, v.sizes, v.legend));
    const main = add(el('div', 'ex-main pr-main'), head, v.ruleBox, add(el('div', 'pr-findrow'), v.find.root, v.chips), v.scroll, v.none);

    v.det = el('div', 'ex-det pr-det');
    v.pickOne = el('div', 'ex-note', tr('Click an item to change its size or weight.'));
    v.item = el('div', 'ex-scroll pr-item');
    add(v.det, v.pickOne, buildItem(v));
    add(v.win, side, main, v.det);

    return v;
  }

  function buildItem(v) {
    v.itIcon = el('img');
    v.itName = el('div', 'ex-name');
    v.itSub = el('div', 'ex-soft');
    v.itPick = sizePicker('item-size', itemSizes());
    v.chain = el('div', 'pr-chain');
    v.itWeight = stepper({ step: 0.1, min: 0, max: 500, set: value => setRule('ids', ui.item, { g: Math.round(value * 1000) }) }, 'kg');
    v.itReset = button('ex-btn', 'clear-item-weight', tr('Reset'));
    v.itGame = el('div', 'ex-soft');
    v.holds = el('div', 'pr-holds');
    v.holdsCount = el('b', 'ex-name');
    v.holdsWhy = el('span', 'ex-soft');
    v.holdsPicture = el('canvas');

    return add(v.item,
      add(el('div', 'ex-dtop'), add(el('div', 'ex-plate'), v.itIcon), add(el('div', 'pr-names'), v.itName, v.itSub)),
      el('div', 'ex-h', tr('Size')), v.itPick, el('div', 'ex-soft', tr('Size source')), v.chain,
      add(el('div', 'ex-h'), el('span', '', tr('Weight')), el('span', 'pr-gap'), v.itReset, v.itWeight), v.itGame,
      add(v.holds, el('div', 'ex-h', tr('Fits in a level 1 backpack')), add(el('div', 'pr-count'), v.holdsCount, v.holdsWhy), v.holdsPicture));
  }

  function itemSizes() {
    return [['', tr('Default')]].concat(SIZE_CHOICES.map(([w, h]) => [w + 'x' + h, w + 'x' + h, w, h]));
  }

  // One button for each size, with its cells drawn.
  function sizePicker(act, sizes) {
    const box = el('div', 'pr-szs');

    box.__sizes = sizes.map(([value, name, w, h]) => {
      const node = button('pr-sz', act);
      node.__arg = value;

      if (w) {
        const cells = node.appendChild(el('i'));
        cells.style.width = w * PICK_CELL + 'px';
        cells.style.height = h * PICK_CELL + 'px';
      }

      node.appendChild(el('span', '', name));
      box.appendChild(node);

      return node;
    });

    return box;
  }

  function drawPicker(box, value) {
    box.__sizes.forEach(node => L.cls(node, 'pr-sz' + (node.__arg === value ? ' on' : '')));
  }

  const sizeOfText = text => text ? text.split('x').map(Number) : null;

  // The rule of the category or food group picked on the left. All items has none; its settings are the switches.
  const pickedRule = () => (ui.sub == null ? st.items.cats[ui.cat] : st.items.subs[ui.sub]) || {};

  function setPickedRule(patch) {
    if (ui.sub == null) setRule('cats', ui.cat, patch);
    else setRule('subs', ui.sub, patch);
  }

  function itemCatName(cat) {
    return CATS[cat] ? nameOf(CATS[cat]) : tr('Category {0}', cat);
  }

  function subName(sub) {
    return SUBS[sub] ? nameOf(SUBS[sub]) : tr('Other');
  }

  const allItemsName = () => tr('All items');

  // How many items are in each category and food group, most first, with a picture of one of them.
  function itemGroups() {
    return once('groups', st.dataRev, () => {
      const cats = new Map();
      const subs = new Map();
      const count = (map, key, it) => {
        const seen = map.get(key);
        if (seen) seen.n++;
        else map.set(key, { n: 1, icon: it.icon });
      };

      for (const it of ITEMS) {
        count(cats, it.cat, it);
        if (it.cat === FOOD) count(subs, it.sub, it);
      }

      const list = map => [...map.entries()].sort((a, b) => b[1].n - a[1].n);

      return { cats: list(cats), subs: list(subs) };
    });
  }

  const pickedItems = () => once('picked', [ui.cat, ui.sub, st.dataRev].join(), () => ui.cat === EVERYTHING ? ITEMS : ITEMS.filter(it => it.cat === ui.cat && (ui.sub == null || it.sub === ui.sub)));

  const hasOwnRule = it => !!st.items.ids[it.id];

  const shownItems = () => once('shown', [ui.cat, ui.sub, ui.only, ui.iq.toLowerCase(), st.dataRev, ui.only ? st.rev : 0].join('|'), () =>
    pickedItems().filter(it => (!ui.only || hasOwnRule(it)) && (!ui.iq || matchesSearch([it.texts || (it.texts = nameTexts(it).filter(Boolean).join('\n').toLowerCase())], ui.iq))));

  function drawItems(v) {
    const item = ui.item != null ? itemById.get(ui.item) : null;
    if (!item) ui.item = null;

    drawCats(v);
    drawReset(v.reset, 'reset-items', tr('Reset all items'));
    drawPicked(v);
    drawTiles(v);
    L.show(v.pickOne, !item);
    L.show(v.item, !!item);
    if (item) drawItem(v, item);
  }

  const ruleText = rule => !rule ? '' : [rule.size ? rule.size.join('x') : '', rule.x != null ? rule.x.toFixed(2) + 'x kg' : ''].filter(Boolean).join(' \u00b7 ');

  function drawCats(v) {
    const groups = itemGroups();
    const rows = [{ cat: EVERYTHING, sub: null, name: allItemsName(), n: ITEMS.length, icon: ALL_PICTURE, rule: allText() }];

    for (const [cat, g] of groups.cats) {
      rows.push({ cat, sub: null, name: itemCatName(cat), n: g.n, icon: g.icon, rule: ruleText(st.items.cats[cat]) });
      if (cat === FOOD && ui.cat === FOOD) groups.subs.forEach(([sub, s]) => rows.push({ cat, sub, name: subName(sub), n: s.n, icon: s.icon, rule: ruleText(st.items.subs[sub]) }));
    }

    L.list(v.cats, rows, row => row.cat + '|' + row.sub, makeCat, drawCat);
    holdRow(v);
  }

  function allText() {
    const bits = [];

    if (st.items.allOne) bits.push('1x1');
    if (st.items.allHalf) bits.push(tr('Half size'));
    if (st.itemWeight !== 1) bits.push(st.itemWeight.toFixed(2) + 'x kg');

    return bits.join(' \u00b7 ');
  }

  function makeCat() {
    const node = el('div');
    node.dataset.act = 'cat';
    node.__img = el('img');
    node.__name = el('b');
    node.__rule = el('span', 'pr-new');
    node.__n = el('span', 'ex-soft');

    return add(node, node.__img, add(el('div', 'pr-names'), node.__name, node.__rule), node.__n);
  }

  function drawCat(node, row) {
    node.__arg = row;
    L.cls(node, 'ex-row act pr-cat' + (row.sub == null ? '' : ' sub') + (ui.cat === row.cat && ui.sub === row.sub ? ' on' : ''));
    L.img(node.__img, RES + row.icon);
    L.text(node.__name, row.name);
    L.text(node.__rule, row.rule);
    L.show(node.__rule, !!row.rule);
    L.text(node.__n, row.n.toLocaleString());
  }

  // Food's groups open under it only while Food is picked, so picking another category moves the rows below; the row
  // just clicked stays under the pointer.
  function holdRow(v) {
    const held = ui.held;
    ui.held = null;
    if (held && held.node.isConnected) v.cats.scrollTop += held.node.getBoundingClientRect().top - held.top;
  }

  function pickedName() {
    if (ui.cat === EVERYTHING) return allItemsName();
    if (ui.sub == null) return itemCatName(ui.cat);

    return itemCatName(ui.cat) + ' \u203a ' + subName(ui.sub);
  }

  function pickedIcon() {
    if (ui.cat === EVERYTHING) return ALL_PICTURE;

    const groups = itemGroups();
    const found = ui.sub == null ? groups.cats.find(([cat]) => cat === ui.cat) : groups.subs.find(([sub]) => sub === ui.sub);

    return found ? found[1].icon : ALL_PICTURE;
  }

  function drawPicked(v) {
    const isAll = ui.cat === EVERYTHING;
    const list = pickedItems();
    const counts = once('sizes', [ui.cat, ui.sub, st.dataRev, st.rev].join(), () => sizeCounts(list));
    const rule = pickedRule();

    L.img(v.icon, RES + pickedIcon());
    L.text(v.name, pickedName());
    L.text(v.sub, counted('{0} item', '{0} items', list.length));
    L.list(v.sizes, counts.slice(0, SIZE_COLORS), c => c[0], () => el('i'), (node, c, i) => { L.cls(node, 'c' + i); setStyle(node, 'flexGrow', String(c[1])); });
    L.list(v.legend, counts.slice(0, SIZE_COLORS), c => c[0], () => add(el('span'), el('i'), el('span'), el('b')), (node, c, i) => {
      L.cls(node.children[0], 'c' + i);
      L.text(node.children[1], c[0]);
      L.text(node.children[2], c[1].toLocaleString());
    });

    L.text(v.sizeLabel, isAll ? tr('Size for all items') : ui.sub == null ? tr('Size for the whole category') : tr('Size for the whole group'));
    L.cls(v.ruleBox, 'ex-grp' + ((isAll ? allText() : ruleText(rule)) ? ' set' : ''));
    L.show(v.allPick, isAll);
    L.show(v.rulePick, !isAll);
    L.show(v.allWeight, isAll);
    L.show(v.ruleWeight, !isAll);
    L.show(v.ruleReset, isAll ? st.itemWeight !== 1 : rule.x != null);
    L.show(v.hint, isAll);

    if (isAll) {
      drawPicker(v.allPick, st.items.allOne ? 'one' : st.items.allHalf ? 'half' : '');
      drawStep(v.allWeight, st.itemWeight.toFixed(2));
    } else {
      drawPicker(v.rulePick, rule.size ? rule.size.join('x') : '');
      drawStep(v.ruleWeight, (rule.x != null ? rule.x : st.itemWeight).toFixed(2));
    }

    drawSearch(v.find, ui.iq, isAll ? tr('Search items') : tr('Search {0}', pickedName()));

    const custom = list.filter(hasOwnRule).length;
    L.list(v.chips, [[false, tr('All'), list.length], [true, tr('Custom'), custom]], c => c[0], () => makeChip('only'), (chip, c) => drawChip(chip, c[0], c[1], c[2].toLocaleString(), ui.only === c[0]));
  }

  function drawTiles(v) {
    const items = shownItems();
    const key = [ui.cat, ui.sub, ui.only, ui.iq].join('|');

    if (v.listKey !== undefined && v.listKey !== key) v.scroll.scrollTop = 0;
    v.listKey = key;

    L.show(v.scroll, items.length > 0);
    L.show(v.none, !items.length);
    L.list(v.items, v.more ? items.slice(0, ui.shown) : items, it => it.id, makeTile, drawTile);
    if (v.more && v.grown !== ui.shown + key) v.more.again();
    v.grown = ui.shown + key;
  }

  function makeTile() {
    const node = el('div');
    node.dataset.act = 'item';
    node.__img = el('img');
    // A few items name a picture the game doesn't have.
    node.__img.onerror = () => setStyle(node.__img, 'visibility', 'hidden');
    node.__foot = add(el('div', 'pr-foot'), node.__img);
    node.__name = el('b');
    node.__old = el('s');
    node.__size = el('span');
    node.__kg = el('span');
    node.__mark = el('i', 'pr-mark', tr('Custom'));

    return add(node, add(el('div', 'pr-footbox'), node.__foot), add(el('div', 'pr-names'), node.__name, add(el('div', 'pr-meta'), node.__old, node.__size, node.__kg, node.__mark)));
  }

  // The picture sits on as many cells as the item takes.
  function drawTile(node, it) {
    const s = sizeOf(it);
    const g = gramsOf(it);
    const isResized = s.w !== it.w || s.h !== it.h;
    const cell = Math.min(TILE_CELL, Math.floor(TILE_BOX / Math.max(s.w, s.h)));

    node.__arg = it.id;
    L.cls(node, 'ex-row act pr-tile' + (ui.item === it.id ? ' on' : ''));
    setStyle(node.__foot, 'width', s.w * cell + 'px');
    setStyle(node.__foot, 'height', s.h * cell + 'px');
    setStyle(node.__foot, 'backgroundSize', cell + 'px ' + cell + 'px');
    L.img(node.__img, RES + it.icon);
    L.text(node.__name, itemName(it));
    L.text(node.__old, isResized ? it.w + 'x' + it.h : '');
    L.text(node.__size, s.w + 'x' + s.h);
    L.cls(node.__size, isResized ? 'pr-new' : '');
    L.text(node.__kg, kg(g.g) + ' kg');
    L.cls(node.__kg, g.g !== it.g ? 'pr-new' : '');
    L.show(node.__mark, hasOwnRule(it));
  }

  // How many of one item a level 1 backpack holds, by cells and by weight.
  function backpackHolds(it) {
    if (!bagById.has(1)) return null;

    const bp = gridOf(1);
    const s = sizeOf(it);
    const g = gramsOf(it).g;
    const byCells = Math.floor(bp.w / s.w) * Math.floor(bp.h / s.h) * Math.max(1, it.stack);
    const byWeight = g > 0 && bp.limit > 0 ? Math.floor(bp.limit / g) : Infinity;

    return { n: Math.min(byCells, byWeight), isByWeight: byWeight < byCells };
  }

  function drawItem(v, it) {
    const own = st.items.ids[it.id] || {};
    const g = gramsOf(it);
    const holds = backpackHolds(it);

    L.img(v.itIcon, RES + it.icon);
    L.text(v.itName, itemName(it));
    L.text(v.itSub, [itemCatName(it.cat), tr('stacks to {0}', it.stack), '#' + it.id].join(' \u00b7 '));
    drawPicker(v.itPick, own.size ? own.size.join('x') : '');
    drawChain(v, it, own);
    drawStep(v.itWeight, kg(g.g));
    L.show(v.itReset, own.g != null);
    L.text(v.itGame, g.from === 'all' ? tr('Default {0} kg (item weight multiplier applied)', kg(it.g))
      : g.from === 'cat' || g.from === 'sub' ? tr('Default {0} kg (category multiplier applied)', kg(it.g)) : tr('Default {0} kg', kg(it.g)));

    L.show(v.holds, !!holds);
    if (!holds) return;

    L.text(v.holdsCount, tr('{0} of these', holds.n.toLocaleString()));
    L.text(v.holdsWhy, holds.isByWeight ? tr('(limited by weight)') : tr('(limited by space)'));
    drawHolds(v.holdsPicture, it, Math.ceil(holds.n / Math.max(1, it.stack)));
  }

  // Every setting that can give the item its size, strongest first. The one in use is marked.
  function drawChain(v, it, own) {
    const from = sizeOf(it).from;
    const half = halfOf(it);
    const text = rule => rule && rule.size ? rule.size.join('x') : '';
    const rows = [['item', tr('This item'), text(own)]];

    if (it.cat === FOOD) rows.push(['sub', subName(it.sub), text(st.items.subs[it.sub])]);

    rows.push(['cat', itemCatName(it.cat), text(st.items.cats[it.cat])],
      ['all', tr('All items 1x1'), st.items.allOne ? '1x1' : ''],
      ['half', tr('All items half size'), st.items.allHalf ? half.w + 'x' + half.h : ''],
      ['game', tr('Default'), it.w + 'x' + it.h]);

    L.list(v.chain, rows, row => row[0], () => add(el('div'), el('span'), el('b')), (node, row) => {
      L.cls(node, row[0] === from ? 'on' : row[2] ? '' : 'off');
      L.text(node.children[0], row[1]);
      L.text(node.children[1], row[2] || '-');
    });
  }

  // A backpack full of the item, on one canvas: up to 900 pictures would be too many elements for the game.
  function drawHolds(canvas, it, stacks) {
    const bp = gridOf(1);
    const s = sizeOf(it);
    const key = [it.icon, bp.w, bp.h, s.w, s.h, stacks].join();
    if (canvas.__key === key) return;

    canvas.__key = key;

    const cell = Math.min(24, Math.floor(HOLDS.w / bp.w), Math.floor(HOLDS.h / bp.h));
    canvas.width = bp.w * cell * SHARP;
    canvas.height = bp.h * cell * SHARP;
    canvas.style.width = bp.w * cell + 'px';
    canvas.style.height = bp.h * cell + 'px';

    const picture = new Image();
    picture.onload = () => { if (canvas.__key === key) paintHolds(canvas, bp, s, stacks, cell * SHARP, picture); };
    picture.src = RES + it.icon;
    paintHolds(canvas, bp, s, stacks, cell * SHARP, null);
  }

  function paintHolds(canvas, bp, s, stacks, cell, picture) {
    const g = canvas.getContext('2d');
    g.fillStyle = '#0f0c0a';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.strokeStyle = '#352d25';
    g.lineWidth = 2;

    for (let y = 0; y < bp.h; y++) for (let x = 0; x < bp.w; x++) g.strokeRect(x * cell, y * cell, cell, cell);

    if (!picture) return;

    const w = s.w * cell;
    const h = s.h * cell;
    const fit = Math.min(w / picture.width, h / picture.height) * 0.9;
    let left = stacks;
    g.strokeStyle = '#8a6d33';

    for (let y = 0; y + s.h <= bp.h; y += s.h) {
      for (let x = 0; x + s.w <= bp.w && left > 0; x += s.w, left--) {
        g.fillStyle = '#2c251e';
        g.fillRect(x * cell, y * cell, w, h);
        g.strokeRect(x * cell + 1, y * cell + 1, w - 2, h - 2);
        g.drawImage(picture, x * cell + (w - picture.width * fit) / 2, y * cell + (h - picture.height * fit) / 2, picture.width * fit, picture.height * fit);
      }
    }
  }

  // ===== Clicks and typing =====

  const ACTS = {
    step: (dir, node) => {
      const box = node.closest('.pr-step');
      setStep(box, steppedValue(box.__box.value, box.__shown, dir, box.__spec));
    },
    filter: grp => { ui.ggrp = grp; },
    entry: key => { ui.entry = key; ui.level = 0; },
    level: i => { ui.level = i; },
    load: name => { ui.load = name; },
    'clear-row': () => { delete st.grids.rows[pickedRow().id]; changed('grids'); },
    'clear-cat': () => { delete st.grids.cats[pickedRow().cat]; changed('grids'); },
    'reset-grids': () => reset('reset-grids'),
    cat: (row, node) => {
      ui.held = { node, top: node.getBoundingClientRect().top };
      ui.cat = row.cat;
      ui.sub = row.sub;
      ui.shown = SHOWN_STEP;
      ui.iq = '';
      ui.only = false;
    },
    only: isOnly => { ui.only = isOnly; ui.shown = SHOWN_STEP; },
    item: id => { ui.item = id; },
    // The two are one choice: turning one on turns the other off.
    'all-size': value => { st.items.allOne = value === 'one'; st.items.allHalf = value === 'half'; changed('items'); },
    'rule-size': value => setPickedRule({ size: sizeOfText(value) }),
    'item-size': value => setRule('ids', ui.item, { size: sizeOfText(value) }),
    'clear-weight': () => { if (ui.cat === EVERYTHING) setItemWeight(1); else setPickedRule({ x: null }); },
    'clear-item-weight': () => setRule('ids', ui.item, { g: null }),
    'reset-items': () => reset('reset-items'),
  };

  function onClick(e) {
    const node = e.target.closest('[data-act]');
    if (!node) return;

    ACTS[node.dataset.act](node.__arg, node);
    rerender();
  }

  function onInput(e) {
    if (!e.target.__typed) return;

    e.target.__typed(e.target.value);
    rerender();
  }

  function onChange(e) {
    const box = e.target.closest('.pr-step');
    if (box) setStep(box, typedValue(box.__box.value, box.__spec));
  }

  function makeRoot() {
    const root = el('div', 'ex-ui pr-host');

    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    root.addEventListener('change', onChange);
    // Mod Manager listens for the same events on its window and must not read these as its own.
    ['click', 'input', 'change'].forEach(type => root.addEventListener(type, e => e.stopPropagation()));

    return root;
  }

  // ===== Mod Manager =====

  function show(kind, host, ctx) {
    injectStyle();

    const tab = st.tabs[kind];
    tab.ctx = ctx || null;
    st.lang = ctx && ctx.lang === 'zh' ? 'zh' : 'en';

    if (!tab.root) tab.root = makeRoot();
    if (tab.root.parentNode !== host) host.appendChild(tab.root);

    // Each time a tab opens it reads the files again, so an edit made by hand shows up.
    if (st.shown !== kind) st.loaded = st.loaded && !!window.__slpackratData;
    if (st.shown !== kind && st.loaded) askForData();

    st.shown = kind;
    rerender();
  }

  function hide(kind) {
    flushAll();
    if (st.shown === kind) st.shown = null;
  }

  // gridOf, categoryOf, gridsFile, matchesSearch, typedValue, steppedValue, bagNames and itemNames are read by the tests.
  window.__slpackrat = { data, saved, setItemWeight, gridOf, matchesSearch, typedValue, steppedValue, categoryOf: id => bagById.has(id) ? bagById.get(id).cat : '', sizeOf: id => { const s = sizeOf(itemById.get(id)); return s.w + 'x' + s.h; }, stackOf: id => (itemById.get(id) || {}).stack, gridsFile: () => JSON.stringify(gridsToFile()), bagNames, itemNames };

  // What the tabs show for an inventory (its name, then its furniture) or an item (its name, category and kind), and what a search looks in.
  function bagNames(id) {
    const b = bagById.get(id);
    if (!b) return null;

    const entry = ENTRIES.find(e => e.rows.indexOf(b) >= 0);

    return { shown: [nameOf(b.name), ...b.pieces.map(nameOf)], searched: entryTexts(entry).filter(Boolean) };
  }

  function itemNames(id) {
    const it = itemById.get(id);

    return it ? { shown: [itemName(it), itemCatName(it.cat), subName(it.sub)], searched: nameTexts(it).filter(Boolean) } : null;
  }

  // Mod Manager reads a tab's title in both languages, before the tab ever shows.
  const title = en => ({ get en() { return wordIn('en', en); }, get zh() { return wordIn('zh', en); } });
  const TITLES = { grids: title('Inventories'), items: title('Items') };

  if (!Array.isArray(window.__modmanagerTabs)) window.__modmanagerTabs = [];

  window.__modmanagerTabs.push(
    { guid: GUID, id: 'grids', title: TITLES.grids, show: (el, ctx) => show('grids', el, ctx), hide: () => hide('grids'), escape: () => false },
    { guid: GUID, id: 'items', title: TITLES.items, show: (el, ctx) => show('items', el, ctx), hide: () => hide('items'), escape: () => false });

  try {
    if (window.__modmanager && typeof window.__modmanager.tabsChanged === 'function') window.__modmanager.tabsChanged();
  } catch (err) { /* Mod Manager picks the tabs up when it opens */ }
})();
