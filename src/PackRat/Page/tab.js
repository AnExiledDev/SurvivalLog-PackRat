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
  const SHOWN_STEP = 120;
  const FILES = { grids: 'PackRat.Inventories.json', items: 'PackRat.Items.json' };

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
    tabs: { grids: { root: null, ctx: null }, items: { root: null, ctx: null } },
    shown: null,
    timers: {},
    status: { grids: null, items: null },
    resetArmed: null,
  };

  const ui = { entry: 'bag:Backpack', level: 0, gq: '', ggrp: 'all', load: 'haul', cat: 1, sub: null, iq: '', shown: SHOWN_STEP, item: null };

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
  const img = file => file ? '<img src="' + esc(RES + file) + '" loading="lazy" alt="">' : glyph();

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  }

  function glyph() {
    return '<svg class="pr-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M7 7V5a5 5 0 0 1 10 0v2"/><rect x="4" y="7" width="16" height="15" rx="3"/><path d="M8 13h8"/></svg>';
  }

  function injectStyle() {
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
        const entry = { key, grp: b.grp, cat: b.cat, name: b.name, icon: b.icon, rows: [] };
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
    clearTimeout(st.timers.iw);
    st.timers.iw = setTimeout(() => flush('iw'), SAVE_MS);
  }

  function data(d) {
    st.asked = false;

    if (!isObj(d) || !window.__slpackratData) return;

    build(d);
    st.carry = isNum(d.carryWeight) ? d.carryWeight : 1;
    st.itemWeight = isNum(d.itemWeight) ? d.itemWeight : 1;
    st.grids = gridsFromFile(d.grids);
    st.items = itemsFromFile(d.itemsFile);
    st.loaded = true;

    if (Array.isArray(d.problems) && d.problems.length) toast(esc(d.problems.join(' ')), true);

    rerender();
  }

  function saved(kind, ok, msg) {
    st.status[kind] = ok ? null : { error: String(msg || '') };

    if (!ok) toast(esc(msg || tr('Not saved.')), true);

    rerender();
  }

  // ===== Shared drawing =====

  function stepper(act, value, unit, extra, placeholder) {
    return '<span class="stp" data-act="' + act + '"' + (extra || '') + '><b data-d="-1">&minus;</b><input value="' + esc(value) + '"' + (placeholder ? ' placeholder="' + esc(placeholder) + '"' : '') + '><b data-d="1">+</b>' + (unit ? '<i>' + unit + '</i>' : '') + '</span>';
  }

  // An empty box (a category side that follows the multiplier) steps from start(). Blanking a box that has a start
  // makes it follow again; any other box left blank or with no number in it changes nothing. The box then shows what
  // the setting is (defaultValue is the value the last redraw wrote), also after Enter, while it still has focus.
  function bindStepper(root, act, step, min, max, set, start) {
    root.querySelectorAll('.stp[data-act="' + act + '"]').forEach(el => {
      const input = el.querySelector('input');
      const clamp = v => Math.min(max, Math.max(min, Math.round(v / step) * step));
      const apply = v => { set(+clamp(v).toFixed(2), el); rerender(); };
      const shown = () => isNum(parseFloat(input.defaultValue)) ? parseFloat(input.defaultValue) : start ? start() : min;
      const now = () => isNum(parseFloat(input.value)) ? parseFloat(input.value) : shown();

      el.querySelectorAll('b').forEach(b => b.onclick = () => apply(now() + step * +b.dataset.d));
      input.onchange = () => {
        if (input.value.trim() === '' && start) { set(null, el); rerender(); }
        else if (isNum(parseFloat(input.value))) apply(parseFloat(input.value));
        else rerender();

        input.value = input.defaultValue;
      };
    });
  }

  // Every word typed has to be somewhere in the texts, in any order, so extra spaces change nothing.
  function matchesSearch(texts, query) {
    const words = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);

    return words.every(w => texts.some(s => s && String(s).toLowerCase().includes(w)));
  }

  function toast(html, isWarn) {
    const tab = st.shown && st.tabs[st.shown];
    if (!tab || !tab.root) return;

    const el = document.createElement('div');
    el.className = 'pr-toast' + (isWarn ? ' warn' : '');
    el.innerHTML = html;
    tab.root.appendChild(el);
    setTimeout(() => el.remove(), TOAST_MS);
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
  function resetButton(act, label) {
    const armed = st.resetArmed === act;

    return '<div class="pr-acts"><div class="key-btn danger" data-act="' + act + '">' + (armed ? tr('CLICK AGAIN TO RESET') : label) + '</div></div>';
  }

  function bindReset(root, act, reset) {
    const el = root.querySelector('[data-act="' + act + '"]');
    if (!el) return;

    el.onclick = () => {
      if (st.resetArmed !== act) {
        st.resetArmed = act;
        setTimeout(() => { if (st.resetArmed === act) { st.resetArmed = null; rerender(); } }, RESET_MS);
        rerender();

        return;
      }

      st.resetArmed = null;
      reset();
      rerender();
    };
  }

  // A redraw changes only the parts of the page that differ from what is shown: the lists keep their scroll, the box
  // being typed in keeps its focus, and the item pictures are not loaded again.
  function patch(body, html) {
    const tpl = document.createElement('template');
    tpl.innerHTML = html;

    const next = tpl.content.firstElementChild;
    const old = body.firstElementChild;

    if (old && old.tagName === next.tagName) morph(old, next);
    else { body.textContent = ''; body.appendChild(next); }
  }

  function morph(old, next) {
    for (const a of [...old.attributes]) if (!next.hasAttribute(a.name)) old.removeAttribute(a.name);

    let valueChanged = false;
    for (const a of next.attributes) {
      if (old.getAttribute(a.name) === a.value) continue;
      if (a.name === 'value') valueChanged = true;
      old.setAttribute(a.name, a.value);
    }

    // The bind functions set the handlers again after each redraw; a node now doing another job must not keep the old ones.
    if (old.onclick) old.onclick = null;
    if (old.onchange) old.onchange = null;
    if (old.oninput) old.oninput = null;

    if (old.tagName === 'INPUT') {
      const value = next.getAttribute('value') || '';
      if (old.value !== value && (valueChanged || old !== document.activeElement)) old.value = value;
      if (old.type === 'checkbox') old.checked = next.hasAttribute('checked');

      return;
    }

    let o = old.firstChild;
    let n = next.firstChild;

    while (n) {
      const after = n.nextSibling;

      if (!o) old.appendChild(n);
      else if (o.nodeType === n.nodeType && (o.nodeType !== 1 || o.tagName === n.tagName)) {
        if (o.nodeType === 1) morph(o, n);
        else if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue;
        o = o.nextSibling;
      } else {
        const gone = o;
        o = o.nextSibling;
        old.replaceChild(n, gone);
      }

      n = after;
    }

    while (o) {
      const gone = o;
      o = o.nextSibling;
      old.removeChild(gone);
    }
  }

  // The editor scrolls back to the top only when it shows something else; a list only when it is filtered another way.
  function keepScroll(body, sel, key) {
    const el = body.querySelector(sel);
    if (!el) return;

    if (el.__prKey !== undefined && el.__prKey !== key) el.scrollTop = 0;
    el.__prKey = key;
  }

  function rerender() {
    if (!st.shown) return;

    const tab = st.tabs[st.shown];
    if (!tab.root) return;

    const body = tab.root;

    if (!st.loaded) {
      patch(body, '<div class="pr"><div class="pr-loading">' + tr("Loading the game's inventories and items...") + '</div></div>');
      askForData();

      return;
    }

    if (st.shown === 'grids') renderGrids(body);
    else renderItems(body);

    footer(st.shown);
  }

  // ===== Inventories =====

  function renderGrids(body) {
    const entry = ENTRIES.find(e => e.key === ui.entry) || ENTRIES[0];

    if (!entry) {
      patch(body, '<div class="pr"><div class="gv-empty">' + tr('No inventories found.') + '</div></div>');
      return;
    }

    ui.entry = entry.key;
    ui.level = Math.min(ui.level, entry.rows.length - 1);

    patch(body, '<div class="pr">' + gridsTop() + '<div class="pr-main"><div class="pr-side">' + entryFinder() + '<div class="lr-list pr-list">' + entryList() + '</div></div>'
      + '<div class="pr-ed">' + entryEditor(entry) + '</div></div>' + resetButton('reset-grids', tr('RESET ALL INVENTORIES')) + '</div>');
    keepScroll(body, '.pr-list', ui.ggrp);
    keepScroll(body, '.pr-ed', entry.key);
    bindGrids(body, entry);
  }

  function categoryName(cat) {
    return tr(CATEGORY[cat].en);
  }

  function catSummary(cat) {
    const rule = catRule(cat);
    const bits = [];

    if (isNum(rule.x) && rule.x !== 1) bits.push(rule.x.toFixed(2) + 'x');
    if (rule.w || rule.h) bits.push((rule.w || '-') + 'x' + (rule.h || '-'));

    return bits.join(' &middot; ');
  }

  function gridsTop() {
    const g = st.grids;

    return '<div class="pr-top"><div class="pr-top-l"><div class="pr-top-t">' + tr('SIZE MULTIPLIER') + '</div>'
      + '<div class="pr-scale' + (g.all !== 1 ? ' chg' : '') + '"><span>' + tr('All inventories') + '</span>' + stepper('scale', g.all.toFixed(2), 'x') + '</div>'
      + '<em>' + tr('Each category below can have its own multiplier.') + '</em></div><div class="pr-top-r"><span>' + tr('Preview') + '</span><div class="pr-seg">'
      + Object.keys(LOADS).map(k => '<span data-load="' + k + '"' + (ui.load === k ? ' class="on"' : '') + '>' + tr(LOADS[k].en) + '</span>').join('') + '</div></div></div>';
  }

  function entryFinder() {
    const count = grp => ENTRIES.filter(e => grp === 'all' || (grp === 'chg' ? isEntryChanged(e) : e.grp === grp)).length;
    const chip = (k, label) => '<span data-grp="' + k + '"' + (ui.ggrp === k ? ' class="on"' : '') + '>' + label + ' <i>' + count(k) + '</i></span>';

    return '<input class="q pr-q" placeholder="' + tr('Search') + '" value="' + esc(ui.gq) + '">'
      + '<div class="lr-chips pr-chips">' + chip('all', tr('All')) + chip('bag', tr('Bags')) + chip('vehicle', tr('Vehicles')) + chip('storage', tr('Storage')) + chip('chg', tr('Changed')) + '</div>';
  }

  function entryMatches(e) {
    if (ui.ggrp === 'chg' && !isEntryChanged(e)) return false;
    if (ui.ggrp !== 'all' && ui.ggrp !== 'chg' && e.grp !== ui.ggrp) return false;
    return matchesSearch(entryTexts(e), ui.gq);
  }

  // Every name a search looks in: the inventory's and its furniture's, in English, Chinese and the pack's language.
  const nameTexts = n => [n.en, n.zh, n.own];
  const entryTexts = e => [...nameTexts(e.name), ...e.rows.flatMap(r => (r.pieces || []).flatMap(nameTexts))];

  function entryList() {
    let out = '';
    let grp = '';

    for (const e of ENTRIES.filter(entryMatches)) {
      if (e.cat !== grp) {
        const sum = catSummary(e.cat);
        out += '<div class="pr-grp" data-entry="' + esc(e.key) + '">' + categoryName(e.cat) + (sum ? '<i>' + sum + '</i>' : '') + '</div>';
      }

      grp = e.cat;
      const r = e.rows[0];
      const g = gridOf(r.id);
      const isChanged = isEntryChanged(e);
      const size = g.w === g.gameW && g.h === g.gameH ? g.w + 'x' + g.h : '<s>' + g.gameW + 'x' + g.gameH + '</s> ' + g.w + 'x' + g.h;
      const sub = e.rows.length > 1 ? counted('{0} level', '{0} levels', e.rows.length) : r.npieces > 1 ? counted('{0} piece', '{0} pieces', r.npieces) : r.npieces === 1 ? nameOf(r.pieces[0]) : '';

      out += '<div class="ab pr-ab' + (e.key === ui.entry ? ' sel' : '') + '" data-entry="' + esc(e.key) + '">' + img(e.icon)
        + '<div><div class="nm">' + esc(nameOf(e.name)) + '</div><div class="mt"><span class="lvn">' + size + '</span><span>' + limitKg(g.limit) + '</span><span class="pr-sub">' + esc(sub) + '</span></div></div>'
        + (isChanged ? '<span class="pip chg">' + tr('CHANGED') + '</span>' : '<span></span>') + '</div>';
    }

    return out || '<div class="gv-empty">' + tr('Nothing matches.') + '</div>';
  }

  function entryEditor(e) {
    const r = e.rows[ui.level];
    const g = gridOf(r.id);
    const own = st.grids.rows[r.id] || {};
    const scale = gridScale(r.cat);
    const rule = catRule(r.cat);
    const cells = g.w * g.h;
    const gameCells = g.gameW * g.gameH;
    const diff = Math.round((cells / gameCells - 1) * 100);
    const fits = g.w <= 16 && g.h <= 12;
    const shownPieces = r.pieces.slice(0, 4).map(nameOf).join(tr(', '));
    const pieces = !r.npieces ? '' : r.npieces > 4 ? tr('{0} and {1} more', shownPieces, r.npieces - 4) : shownPieces;
    const levels = e.rows.length > 1 ? '<div class="pr-levels">' + e.rows.map((x, i) => { const xg = gridOf(x.id); return '<span data-level="' + i + '"' + (i === ui.level ? ' class="on"' : '') + '>' + tr('Level {0}', i + 1) + ' <i>' + xg.w + 'x' + xg.h + '</i></span>'; }).join('') + '</div>' : '';
    const ownCat = isNum(rule.x) && rule.x !== 1;
    const from = own.w || own.h ? tr('Custom') : rule.w || rule.h ? tr('Category size')
      : scale !== 1 ? (ownCat ? tr('Category multiplier ({0}x)', scale.toFixed(2)) : tr('All multiplier ({0}x)', scale.toFixed(2))) : tr('Default');
    const accept = r.accept ? itemCatName(r.accept) : null;

    return '<div class="pr-ed-h">' + img(e.icon) + '<div><div class="pr-ed-t">' + esc(nameOf(e.name)) + '</div><div class="pr-ed-s">' + categoryName(r.cat) + (pieces ? ' &middot; ' + tr('Used by {0}', esc(pieces)) : '')
      + (accept ? ' &middot; ' + tr('{0} only', esc(accept)) : '') + '</div></div>' + levels + '</div>'
      + inventoryCatEditor(r)
      + '<div class="pr-ctl"><div class="pr-ctl-t">' + tr('This inventory') + '</div><div><label>' + tr('Columns') + '</label>' + stepper('w', g.w, '', ' data-id="' + r.id + '"') + '</div>'
      + '<div><label>' + tr('Rows') + '</label>' + stepper('h', g.h, '', ' data-id="' + r.id + '"') + '</div>'
      + '<div><label>' + tr('Weight limit') + '</label>' + (g.gameLimit > 0 || own.kg != null ? stepper('kg', (g.limit / 1000).toFixed(1), 'kg', ' data-id="' + r.id + '"') : '<span class="pr-nolimit">' + tr('No limit') + '</span>') + '</div>'
      + '<div class="pr-from"><label>' + tr('Source') + '</label><b>' + from + '</b>' + (g.hasOverride ? '<a data-act="clear-row" data-id="' + r.id + '">' + tr('Reset') + '</a>' : '') + '</div>'
      + '<div class="pr-stat">' + counted('<b>{0}</b> cell', '<b>{0}</b> cells', cells) + ' <span class="' + (diff > 0 ? 'up' : diff < 0 ? 'down' : '') + '">' + (diff === 0 ? tr('(default)') : (diff > 0 ? '+' : '') + diff + '%') + '</span>'
      + '<div class="pr-fit ' + (fits ? 'ok' : 'warn') + '">' + (fits ? tr('Fits on a 1080p screen') : tr('May need scrolling at 1080p')) + '</div></div></div>'
      + gridPreview(r, g);
  }

  // The category's own size for every inventory in it, and its own multiplier. A blank side follows the multiplier.
  function inventoryCatEditor(r) {
    const rule = catRule(r.cat);
    const n = ENTRIES.filter(e => e.cat === r.cat).length;
    const isSet = Object.keys(rule).length > 0;
    const auto = tr('auto');

    return '<div class="pr-ctl pr-catctl' + (isSet ? ' chg' : '') + '"><div class="pr-ctl-t">' + tr('Category') + '<b>' + categoryName(r.cat) + '</b><i>' + counted('{0} inventory', '{0} inventories', n) + '</i></div>'
      + '<div><label>' + tr('Multiplier') + '</label>' + stepper('cx', (isNum(rule.x) ? rule.x : 1).toFixed(2), 'x') + '</div>'
      + '<div><label>' + tr('Columns') + '</label>' + stepper('cw', rule.w || '', '', '', auto) + '</div>'
      + '<div><label>' + tr('Rows') + '</label>' + stepper('ch', rule.h || '', '', '', auto) + '</div>'
      + (isSet ? '<div class="pr-from"><label>&nbsp;</label><a data-act="clear-cat">' + tr('Reset') + '</a></div>' : '') + '</div>';
  }

  // A fixed box, like the Items tab: the editor never needs its own scrollbar and the grid is never shrunk by a guess at the window.
  function gridPreview(r, g) {
    const box = { w: 700, h: 240 };
    const cell = Math.max(8, Math.min(36, Math.floor(box.w / Math.max(g.w, g.gameW)), Math.floor(box.h / Math.max(g.h, g.gameH))));
    const load = sampleLoad(ui.load).filter(it => !r.accept || it.cat === r.accept);
    const { placed, left } = pack(g.w, g.h, load);
    const grams = placed.reduce((sum, p) => sum + gramsOf(p.it).g, 0);
    const shrunk = g.w < g.gameW || g.h < g.gameH;
    const free = g.w * g.h - placed.reduce((s, p) => s + p.w * p.h, 0);
    let tiles = '';

    for (const p of placed) {
      tiles += '<div class="pr-it" style="left:' + p.x * cell + 'px;top:' + p.y * cell + 'px;width:' + p.w * cell + 'px;height:' + p.h * cell + 'px" title="' + esc(itemName(p.it)) + ' ' + p.w + 'x' + p.h + '">' + img(p.it.icon) + '</div>';
    }

    const ghost = '<div class="pr-ghost" style="width:' + g.gameW * cell + 'px;height:' + g.gameH * cell + 'px"><em>' + tr('default {0}', g.gameW + 'x' + g.gameH) + '</em></div>';
    const weightBar = g.limit > 0 ? '<div class="pr-wbar"><span>' + kg(grams) + ' / ' + (g.limit / 1000).toFixed(1) + ' kg</span><i style="width:' + Math.min(100, grams / g.limit * 100) + '%"' + (grams > g.limit ? ' class="over"' : '') + '></i></div>' : '';
    const verdict = !load.length ? tr('Empty.')
      : left.length ? '<b class="warn">' + counted("{0} of {1} items doesn't fit.", "{0} of {1} items don't fit.", left.length, load.length) + '</b> ' + (shrunk ? tr('In a game, they go into the shopping bags in the living room.') : '')
      : '<b class="ok">' + counted('{0} item fits.', 'All {0} items fit.', load.length) + '</b> ' + counted('{0} cell free.', '{0} cells free.', free);

    return '<div class="pr-pv"><div class="pr-pv-c" style="max-height:' + (box.h + 24) + 'px"><div class="pr-canvas" style="width:' + Math.max(g.w, g.gameW) * cell + 'px;height:' + Math.max(g.h, g.gameH) * cell + 'px">'
      + '<div class="pr-cells" style="width:' + g.w * cell + 'px;height:' + g.h * cell + 'px;background-size:' + cell + 'px ' + cell + 'px"></div>' + ghost + tiles + '</div></div>'
      + '<div class="pr-pv-f"><div>' + verdict + '</div>' + weightBar + '</div></div>';
  }

  function bindGrids(body, entry) {
    const r = entry.rows[ui.level];
    const q = body.querySelector('.pr-q');

    q.oninput = () => { ui.gq = q.value; body.querySelector('.pr-list').innerHTML = entryList(); bindEntries(body); };
    body.querySelectorAll('[data-grp]').forEach(el => el.onclick = () => { ui.ggrp = el.dataset.grp; rerender(); });
    body.querySelectorAll('[data-load]').forEach(el => el.onclick = () => { ui.load = el.dataset.load; rerender(); });
    body.querySelectorAll('[data-level]').forEach(el => el.onclick = () => { ui.level = +el.dataset.level; rerender(); });
    bindEntries(body);
    bindStepper(body, 'scale', 0.25, 0.5, 3, v => { st.grids.all = v; changed('grids'); });
    bindStepper(body, 'cx', 0.25, 0.5, 3, v => setCat(r.cat, { x: v }));
    bindStepper(body, 'cw', 1, 1, 30, v => setCat(r.cat, { w: v }), () => baseOf(r).w);
    bindStepper(body, 'ch', 1, 1, 30, v => setCat(r.cat, { h: v }), () => baseOf(r).h);
    bindStepper(body, 'w', 1, 1, 30, v => setRow(r.id, { w: v }));
    bindStepper(body, 'h', 1, 1, 30, v => setRow(r.id, { h: v }));
    bindStepper(body, 'kg', 0.5, 0.5, 9999, v => setRow(r.id, { kg: v }));

    const clear = body.querySelector('[data-act=clear-row]');
    if (clear) clear.onclick = () => { delete st.grids.rows[r.id]; changed('grids'); rerender(); };

    const clearCat = body.querySelector('[data-act=clear-cat]');
    if (clearCat) clearCat.onclick = () => { delete st.grids.cats[r.cat]; changed('grids'); rerender(); };

    bindReset(body, 'reset-grids', () => { st.grids = freshGrids(); changed('grids'); });
  }

  function bindEntries(body) {
    body.querySelectorAll('[data-entry]').forEach(el => el.onclick = () => { ui.entry = el.dataset.entry; ui.level = 0; rerender(); });
  }

  // ===== Items =====

  function catItems() {
    return ITEMS.filter(it => it.cat === ui.cat && (ui.sub == null || it.sub === ui.sub));
  }

  function renderItems(body) {
    const item = ui.item != null ? itemById.get(ui.item) : null;
    if (!item) ui.item = null;

    patch(body, '<div class="pr">' + itemsTop() + '<div class="pr-main items"><div class="pr-side"><div class="lr-list pr-cats">' + catList() + '</div></div><div class="pr-ed">' + catEditor() + '</div></div>'
      + resetButton('reset-items', tr('RESET ALL ITEMS')) + (item ? itemEditor(item) : '') + '</div>');
    keepScroll(body, '.pr-ed', ui.cat + '|' + ui.sub);
    keepScroll(body, '.pr-tiles', ui.cat + '|' + ui.sub + '|' + ui.iq);
    holdRow(body);
    bindItems(body, item);
  }

  function itemsTop() {
    const s = st.items;
    const counts = sizeCounts(ITEMS);
    const total = ITEMS.length;
    const bar = counts.slice(0, 6).map(([k, n], i) => '<i class="c' + i + '" style="width:' + (n / total * 100) + '%" title="' + k + ': ' + n + '"></i>').join('');
    const legend = counts.slice(0, 5).map(([k, n], i) => '<span><u class="c' + i + '"></u>' + k + ' <b>' + n.toLocaleString() + '</b></span>').join('');

    const toggle = (act, on) => '<label class="setting-toggle"><input type="checkbox" data-act="' + act + '"' + (on ? ' checked' : '') + '><span class="track"></span><span class="knob"></span></label>';

    return '<div class="pr-top"><div class="pr-top-l"><div class="pr-big' + (s.allOne || s.allHalf ? ' on' : '') + '"><div><div class="pr-sws"><b>' + tr('All items 1x1') + '</b>' + toggle('all-one', s.allOne)
      + '<b>' + tr('All items half size') + '</b>' + toggle('all-half', s.allHalf) + '</div><span>' + tr('Category and item settings below override these.') + '</span></div></div>'
      + '<div class="pr-scale' + (st.itemWeight !== 1 ? ' chg' : '') + '"><span>' + tr('Item weight') + '</span>' + stepper('iw', st.itemWeight.toFixed(2), 'x') + '</div></div>'
      + '<div class="pr-dist"><div class="pr-dist-t">' + counted('Item sizes ({0} item)', 'Item sizes ({0} items)', total) + '</div><div class="pr-dist-bar">' + bar + '</div><div class="pr-dist-l">' + legend + '</div></div></div>';
  }

  function ruleChip(rule) {
    const bits = [];
    if (rule && rule.size) bits.push(rule.size[0] + 'x' + rule.size[1]);
    if (rule && rule.x != null) bits.push(rule.x.toFixed(2) + 'x kg');

    return bits.length ? '<span class="pip chg">' + bits.join(' &middot; ') + '</span>' : '<span></span>';
  }

  function itemCatName(cat) {
    return CATS[cat] ? nameOf(CATS[cat]) : tr('Category {0}', cat);
  }

  function subName(sub) {
    return SUBS[sub] ? nameOf(SUBS[sub]) : tr('Other');
  }

  function catList() {
    const byCat = new Map();
    for (const it of ITEMS) byCat.set(it.cat, (byCat.get(it.cat) || 0) + 1);

    let out = '';

    for (const [cat, n] of [...byCat.entries()].sort((a, b) => b[1] - a[1])) {
      out += '<div class="pr-cat' + (ui.cat === cat && ui.sub == null ? ' sel' : '') + '" data-cat="' + cat + '"><span class="nm">' + esc(itemCatName(cat)) + '</span><span class="n">' + n.toLocaleString() + '</span>' + ruleChip(st.items.cats[cat]) + '</div>';

      if (cat === 1 && ui.cat === 1) out += foodSubs();
    }

    return out;
  }

  function foodSubs() {
    const bySub = new Map();
    for (const it of ITEMS) if (it.cat === 1) bySub.set(it.sub, (bySub.get(it.sub) || 0) + 1);

    return [...bySub.entries()].sort((a, b) => b[1] - a[1]).map(([sub, n]) => {
      return '<div class="pr-cat sub' + (ui.sub === sub ? ' sel' : '') + '" data-cat="1" data-sub="' + sub + '"><span class="nm">' + esc(subName(sub)) + '</span><span class="n">' + n.toLocaleString() + '</span>' + ruleChip(st.items.subs[sub]) + '</div>';
    }).join('');
  }

  function catTitle() {
    if (ui.sub == null) return esc(itemCatName(ui.cat));

    return esc(itemCatName(ui.cat)) + ' &rsaquo; ' + esc(subName(ui.sub));
  }

  function currentRule() {
    return ui.sub == null ? st.items.cats[ui.cat] : st.items.subs[ui.sub];
  }

  function sizePicker(rule, act) {
    const cur = rule && rule.size ? rule.size.join('x') : '';
    const chips = SIZE_CHOICES.map(([w, hh]) => '<span data-size="' + w + 'x' + hh + '" class="pr-sz' + (cur === w + 'x' + hh ? ' on' : '') + '" title="' + w + 'x' + hh + '"><em style="grid-template-columns:repeat(' + w + ',9px);grid-template-rows:repeat(' + hh + ',9px)">' + '<u></u>'.repeat(w * hh) + '</em><b>' + w + 'x' + hh + '</b></span>').join('');

    return '<div class="pr-szs" data-act="' + act + '"><span data-size="" class="pr-sz own' + (cur ? '' : ' on') + '"><b>' + tr('Default') + '</b></span>' + chips + '</div>';
  }

  function catEditor() {
    const list = catItems();
    const rule = currentRule() || {};
    const shown = list.filter(it => matchesSearch(nameTexts(it), ui.iq));
    const counts = sizeCounts(list).slice(0, 4).map(([k, n]) => k + ' <b>' + n + '</b>').join(' &middot; ');
    const overrides = list.filter(it => st.items.ids[it.id]).length;
    let tiles = '';

    for (const it of shown.slice(0, ui.shown)) tiles += itemTile(it);

    const more = shown.length > ui.shown ? '<div class="pr-more" data-act="more">' + tr('Show more ({0} left)', shown.length - ui.shown) + '</div>' : '';

    return '<div class="pr-ce-h"><div><div class="pr-ed-t">' + catTitle() + '</div><div class="pr-ed-s">' + counted('{0} item: {1}', '{0} items: {1}', list.length, counts) + (overrides ? ' &middot; <span class="hl">' + tr('{0} custom', overrides) + '</span>' : '') + '</div></div>'
      + '<div class="pr-scale' + (rule.x != null ? ' chg' : '') + '"><span>' + tr('Weight') + '</span>' + stepper('cx', (rule.x != null ? rule.x : st.itemWeight).toFixed(2), 'x') + (rule.x != null ? '<a data-act="clear-cx">' + tr('Reset') + '</a>' : '') + '</div></div>'
      + '<div class="pr-ce-sz"><label>' + (ui.sub == null ? tr('Size for the whole category') : tr('Size for the whole group')) + '</label>' + sizePicker(rule, 'cat-size') + '</div>'
      + '<div class="pr-ce-f"><input class="q pr-iq" placeholder="' + tr('Search {0}', catTitle().replace(/&rsaquo;/, '>')) + '" value="' + esc(ui.iq) + '"><span>' + tr('Click an item to change its size or weight.') + '</span></div>'
      + '<div class="pr-tiles">' + (tiles || '<div class="gv-empty">' + tr('Nothing matches.') + '</div>') + more + '</div>';
  }

  function itemTile(it) {
    const s = sizeOf(it);
    const g = gramsOf(it);
    const cell = 30;
    const isChanged = s.w !== it.w || s.h !== it.h;
    const mark = st.items.ids[it.id] ? '<span class="pr-own" title="' + tr('Custom') + '">&#9679;</span>' : '';

    return '<div class="pr-tile' + (ui.item === it.id ? ' sel' : '') + '" data-item="' + it.id + '"><div class="pr-fp" style="width:' + s.w * cell + 'px;height:' + s.h * cell + 'px;background-size:' + cell + 'px ' + cell + 'px">' + img(it.icon) + '</div>'
      + '<div class="pr-tile-t"><div class="nm">' + mark + esc(itemName(it)) + '</div><div class="mt"><span class="' + (isChanged ? 'hl' : '') + '">' + (isChanged ? '<s>' + it.w + 'x' + it.h + '</s> ' : '') + s.w + 'x' + s.h + '</span><span' + (g.g !== it.g ? ' class="hl"' : '') + '>' + kg(g.g) + ' kg</span></div></div></div>';
  }

  // How many of one item a level 1 backpack holds, by cells and by weight.
  function backpackHolds(it) {
    if (!bagById.has(1)) return null;

    const bp = gridOf(1);
    const s = sizeOf(it);
    const g = gramsOf(it).g;
    const byCells = Math.floor(bp.w / s.w) * Math.floor(bp.h / s.h) * Math.max(1, it.stack);
    const byWeight = g > 0 && bp.limit > 0 ? Math.floor(bp.limit / g) : Infinity;

    return { n: Math.min(byCells, byWeight), limitedBy: byWeight < byCells ? 'weight' : 'cells' };
  }

  function itemEditor(it) {
    const own = st.items.ids[it.id] || {};
    const s = sizeOf(it);
    const g = gramsOf(it);
    const holds = backpackHolds(it);
    const cat = st.items.cats[it.cat];
    const sub = it.cat === 1 ? st.items.subs[it.sub] : null;
    const catName = esc(itemCatName(it.cat));
    const step = (label, val, on) => '<li class="' + (on ? 'on' : val ? '' : 'off') + '"><span>' + label + '</span><b>' + (val || '-') + '</b></li>';
    const chain = '<ol class="pr-chain">'
      + step(tr('This item'), own.size ? own.size.join('x') : '', s.from === 'item')
      + (it.cat === 1 ? step(esc(subName(it.sub)), sub && sub.size ? sub.size.join('x') : '', s.from === 'sub') : '')
      + step(catName, cat && cat.size ? cat.size.join('x') : '', s.from === 'cat')
      + step(tr('All items 1x1'), st.items.allOne ? '1x1' : '', s.from === 'all')
      + step(tr('All items half size'), st.items.allHalf ? halfOf(it).w + 'x' + halfOf(it).h : '', s.from === 'half')
      + step(tr('Default'), it.w + 'x' + it.h, s.from === 'game') + '</ol>';
    const gameWeight = g.from === 'all' ? tr('Default {0} kg (item weight multiplier applied)', kg(it.g))
      : g.from === 'cat' || g.from === 'sub' ? tr('Default {0} kg (category multiplier applied)', kg(it.g)) : tr('Default {0} kg', kg(it.g));
    const holdsHtml = holds ? '<label>' + tr('Fits in a level 1 backpack') + '</label><div class="pr-holds">' + tr('<b>{0}</b> of these', holds.n.toLocaleString()) + '<span>' + (holds.limitedBy === 'weight' ? tr('(limited by weight)') : tr('(limited by space)')) + '</span></div>'
      + '<div class="pr-m-pv">' + holdsPreview(it) + '</div>' : '';

    return '<div class="pr-modal"><div class="pr-mcard"><div class="pr-m-h"><div class="pr-m-icon">' + img(it.icon) + '</div><div><div class="pr-ed-t">' + esc(itemName(it)) + '</div><div class="pr-ed-s">' + catName + ' &middot; ' + tr('stacks to {0}', it.stack) + ' &middot; #' + it.id + '</div></div><span class="close-btn" data-act="close-item">&#x2715;</span></div>'
      + '<div class="pr-m-b"><div><label>' + tr('Size') + '</label>' + sizePicker(own, 'item-size') + '<label>' + tr('Size source') + '</label>' + chain + '</div>'
      + '<div><label>' + tr('Weight') + '</label><div class="pr-m-w">' + stepper('ig', kg(g.g), 'kg') + (own.g != null ? '<a data-act="clear-ig">' + tr('Reset') + '</a>' : '') + '<span>' + gameWeight + '</span></div>'
      + holdsHtml + '</div></div></div></div>';
  }

  function holdsPreview(it) {
    const bp = gridOf(1);
    const s = sizeOf(it);
    const cell = Math.min(24, Math.floor(300 / bp.w), Math.floor(220 / bp.h));
    let tiles = '';

    for (let y = 0; y + s.h <= bp.h; y += s.h) for (let x = 0; x + s.w <= bp.w; x += s.w) tiles += '<div class="pr-it" style="left:' + x * cell + 'px;top:' + y * cell + 'px;width:' + s.w * cell + 'px;height:' + s.h * cell + 'px">' + img(it.icon) + '</div>';

    return '<div class="pr-canvas" style="width:' + bp.w * cell + 'px;height:' + bp.h * cell + 'px"><div class="pr-cells" style="width:100%;height:100%;background-size:' + cell + 'px ' + cell + 'px"></div>' + tiles + '</div>';
  }

  function catRow(cat, sub) {
    return '[data-cat="' + cat + '"]' + (sub == null ? ':not([data-sub])' : '[data-sub="' + sub + '"]');
  }

  // Food's groups open under it only while Food is picked, so picking another category moves the rows below; the row
  // just clicked stays under the pointer.
  function holdRow(body) {
    const held = ui.held;
    ui.held = null;

    const list = body.querySelector('.pr-cats');
    const row = held && list && list.querySelector(held.sel);
    if (row) list.scrollTop += row.getBoundingClientRect().top - held.top;
  }

  function bindSizes(root, act, set) {
    const box = root.querySelector('.pr-szs[data-act="' + act + '"]');
    if (!box) return;

    box.querySelectorAll('[data-size]').forEach(el => el.onclick = () => { set(el.dataset.size ? el.dataset.size.split('x').map(Number) : null); rerender(); });
  }

  function bindItems(body, item) {
    const iq = body.querySelector('.pr-iq');
    const ruleKind = ui.sub == null ? 'cats' : 'subs';
    const ruleKey = ui.sub == null ? ui.cat : ui.sub;

    // The two switches are one choice: turning one on turns the other off.
    body.querySelector('[data-act=all-one]').onchange = e => { st.items.allOne = e.target.checked; if (st.items.allOne) st.items.allHalf = false; changed('items'); rerender(); };
    body.querySelector('[data-act=all-half]').onchange = e => { st.items.allHalf = e.target.checked; if (st.items.allHalf) st.items.allOne = false; changed('items'); rerender(); };
    body.querySelectorAll('[data-cat]').forEach(el => el.onclick = () => {
      ui.cat = +el.dataset.cat;
      ui.sub = el.dataset.sub != null ? +el.dataset.sub : null;
      ui.shown = SHOWN_STEP;
      ui.iq = '';
      ui.held = { sel: catRow(ui.cat, ui.sub), top: el.getBoundingClientRect().top };
      rerender();
    });
    body.querySelectorAll('[data-item]').forEach(el => el.onclick = () => { ui.item = +el.dataset.item; rerender(); });
    iq.oninput = () => {
      ui.iq = iq.value;
      ui.shown = SHOWN_STEP;
      rerender();

      const again = body.querySelector('.pr-iq');
      if (again && document.activeElement !== again) { again.focus(); again.setSelectionRange(again.value.length, again.value.length); }
    };

    const more = body.querySelector('[data-act=more]');
    if (more) more.onclick = () => { ui.shown += SHOWN_STEP; rerender(); };

    bindStepper(body, 'iw', 0.05, 0.1, 3, v => setItemWeight(v));
    bindStepper(body, 'cx', 0.05, 0, 5, v => setRule(ruleKind, ruleKey, { x: v }));
    bindSizes(body, 'cat-size', size => setRule(ruleKind, ruleKey, { size }));

    const clearCx = body.querySelector('[data-act=clear-cx]');
    if (clearCx) clearCx.onclick = () => { setRule(ruleKind, ruleKey, { x: null }); rerender(); };

    bindReset(body, 'reset-items', () => { st.items = freshItems(); changed('items'); setItemWeight(1); });

    if (item) bindItemEditor(body, item);
  }

  function bindItemEditor(body, it) {
    body.querySelector('[data-act=close-item]').onclick = () => { ui.item = null; rerender(); };
    body.querySelector('.pr-modal').onclick = e => { if (e.target.classList.contains('pr-modal')) { ui.item = null; rerender(); } };
    bindSizes(body, 'item-size', size => setRule('ids', it.id, { size }));
    bindStepper(body, 'ig', 0.1, 0, 500, v => setRule('ids', it.id, { g: Math.round(v * 1000) }));

    const clear = body.querySelector('[data-act=clear-ig]');
    if (clear) clear.onclick = () => { setRule('ids', it.id, { g: null }); rerender(); };
  }

  // ===== Mod Manager =====

  function show(kind, el, ctx) {
    injectStyle();

    const tab = st.tabs[kind];
    tab.ctx = ctx || null;
    st.lang = ctx && ctx.lang === 'zh' ? 'zh' : 'en';

    if (!tab.root) {
      tab.root = document.createElement('div');
      tab.root.className = 'pr-host';
    }

    if (tab.root.parentNode !== el) el.appendChild(tab.root);

    // Each time a tab opens it reads the files again, so an edit made by hand shows up.
    if (st.shown !== kind) st.loaded = st.loaded && !!window.__slpackratData;
    if (st.shown !== kind && st.loaded) askForData();

    st.shown = kind;
    rerender();
  }

  function hide(kind) {
    flushAll();
    if (kind === 'items') ui.item = null;
    if (st.shown === kind) st.shown = null;
  }

  function escape(kind) {
    if (kind === 'items' && ui.item != null) {
      ui.item = null;
      rerender();

      return true;
    }

    return false;
  }

  // gridOf, categoryOf, gridsFile, matchesSearch, bindStepper, bagNames and itemNames are read by the tests.
  window.__slpackrat = { data, saved, setItemWeight, gridOf, matchesSearch, bindStepper, categoryOf: id => bagById.has(id) ? bagById.get(id).cat : '', sizeOf: id => { const s = sizeOf(itemById.get(id)); return s.w + 'x' + s.h; }, stackOf: id => (itemById.get(id) || {}).stack, gridsFile: () => JSON.stringify(gridsToFile()), bagNames, itemNames };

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
    { guid: GUID, id: 'grids', title: TITLES.grids, show: (el, ctx) => show('grids', el, ctx), hide: () => hide('grids'), escape: () => escape('grids') },
    { guid: GUID, id: 'items', title: TITLES.items, show: (el, ctx) => show('items', el, ctx), hide: () => hide('items'), escape: () => escape('items') });

  try {
    if (window.__modmanager && typeof window.__modmanager.tabsChanged === 'function') window.__modmanager.tabsChanged();
  } catch (err) { /* Mod Manager picks the tabs up when it opens */ }
})();
