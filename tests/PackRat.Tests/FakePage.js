// Just enough of Root.html for tab.js and Exiled's Toolkit's page scripts to run in Jint: a page, the vuplex bridge, a
// Mod Manager to host the tabs, and clicks and other events that bubble. Test code only; nothing here ships.
var window = this;

var location = { protocol: 'https:', href: 'https://game/WebUI/Root.html' };

// Held until a test runs them.
var timers = {};
var nextTimer = 1;

function setTimeout(callback) {
  timers[nextTimer] = callback;

  return nextTimer++;
}

function clearTimeout(id) {
  delete timers[id];
}

function runTimers() {
  var due = timers;

  timers = {};
  Object.keys(due).forEach(function (id) { due[id](); });
}

// Lists grow when their end comes near; a test says when with reachEnds().
var observers = [];

var IntersectionObserver = class {
  constructor(callback) {
    this.callback = callback;
    this.targets = [];
    observers.push(this);
  }

  observe(target) { this.targets.push(target); }

  unobserve(target) { this.targets = this.targets.filter(function (other) { return other !== target; }); }

  disconnect() { this.targets = []; }
};

function reachEnds() {
  observers.forEach(function (observer) {
    if (observer.targets.length) observer.callback(observer.targets.map(function (target) { return { target: target, isIntersecting: true }; }), observer);
  });
}

var Image = class { };

var FakeElement = class {
  constructor(tagName) {
    var element = this;

    // Browsers report HTML tag names in capitals, and page.js checks them that way.
    this.tagName = tagName.charAt(0) === '#' ? tagName : tagName.toUpperCase();
    this.id = '';
    this.parentElement = null;
    this.children = [];
    this.text = '';
    this.attrs = {};
    this.classes = [];
    this.listeners = {};
    this.style = {};
    this.value = '';
    this.disabled = false;
    this.scrollTop = 0;
    this.dataset = new Proxy({}, {
      get: function (kept, name) { return element.hasAttribute('data-' + String(name)) ? element.getAttribute('data-' + String(name)) : undefined; },
      set: function (kept, name, value) { element.setAttribute('data-' + String(name), value); return true; }
    });
    this.classList = {
      contains: function (name) { return element.classes.indexOf(name) >= 0; },
      add: function (name) { if (element.classes.indexOf(name) < 0) element.classes.push(name); }
    };
  }

  // Nothing is laid out here.
  getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; }

  // A canvas nobody looks at.
  getContext() { return { fillRect: function () {}, strokeRect: function () {}, drawImage: function () {} }; }

  get parentNode() { return this.parentElement; }

  // Text nodes are elements here, so the two lists are the same.
  get childNodes() { return this.children; }

  get firstChild() { return this.children.length ? this.children[0] : null; }

  get lastChild() { return this.children.length ? this.children[this.children.length - 1] : null; }

  get nextSibling() {
    var siblings = this.parentElement ? this.parentElement.children : [];

    return siblings[siblings.indexOf(this) + 1] || null;
  }

  get ownerDocument() { return document; }

  // In the page while some ancestor is a document's head or body.
  get isConnected() {
    for (var element = this; element; element = element.parentElement) {
      if (element.isRoot) return true;
    }

    return false;
  }

  get nextElementSibling() {
    var siblings = this.parentElement ? this.parentElement.children : [];

    for (var i = siblings.indexOf(this) + 1; i > 0 && i < siblings.length; i++) {
      if (siblings[i].tagName !== '#text') return siblings[i];
    }

    return null;
  }

  get className() { return this.classes.join(' '); }

  set className(value) { this.classes = String(value).split(' ').filter(function (name) { return name !== ''; }); }

  // As in a browser: an element's text is all of its descendants' text, and setting it replaces the children.
  get textContent() {
    return this.text + this.children.map(function (child) { return child.textContent; }).join('');
  }

  set textContent(value) {
    this.children.slice().forEach(function (child) { this.removeChild(child); }, this);
    this.text = value == null ? '' : String(value);
  }

  hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name); }

  getAttribute(name) { return this.hasAttribute(name) ? this.attrs[name] : null; }

  setAttribute(name, value) { this.attrs[name] = String(value); }

  removeAttribute(name) { delete this.attrs[name]; }

  addEventListener(type, listener) {
    (this.listeners[type] = this.listeners[type] || []).push(listener);
  }

  // A fragment's children move into the parent, as in a browser.
  appendChild(child) {
    if (child.tagName === '#fragment') {
      child.children.slice().forEach(function (moved) { this.appendChild(moved); }, this);

      return child;
    }

    if (child.parentElement) child.parentElement.removeChild(child);

    child.parentElement = this;
    this.children.push(child);

    return child;
  }

  insertBefore(child, before) {
    if (!before) return this.appendChild(child);

    if (child.parentElement) child.parentElement.removeChild(child);

    child.parentElement = this;
    this.children.splice(this.children.indexOf(before), 0, child);

    return child;
  }

  replaceChild(child, old) {
    if (child.parentElement) child.parentElement.removeChild(child);

    this.children[this.children.indexOf(old)] = child;
    child.parentElement = this;
    old.parentElement = null;

    return old;
  }

  removeChild(child) {
    this.children = this.children.filter(function (c) { return c !== child; });
    child.parentElement = null;

    return child;
  }

  remove() {
    if (this.parentElement) this.parentElement.removeChild(this);
  }

  contains(other) {
    for (var element = other; element; element = element.parentElement) {
      if (element === this) return true;
    }

    return false;
  }

  matches(selector) {
    var element = this;

    return selectorSteps(selector).every(function (step) { return matchesStep(element, step); });
  }

  closest(selector) {
    for (var element = this; element; element = element.parentElement) {
      if (element.matches(selector)) return element;
    }

    return null;
  }

  querySelectorAll(selector) {
    return descendantsOf([this]).filter(function (element) { return element.matches(selector); });
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
};

// Compound selectors of a tag, classes, ids and attributes ("iframe", ".pr-win", "[data-act]"); the tests use
// nothing else.
function selectorSteps(selector) {
  var steps = selector.match(/^[a-z]+|\.[\w-]+|#[\w-]+|\[[\w-]+\]/g) || [];

  if (steps.join('') !== selector) throw new Error('the fake page does not know the selector "' + selector + '"');

  return steps;
}

function matchesStep(element, step) {
  switch (step.charAt(0)) {
    case '.':
      return element.classList.contains(step.slice(1));
    case '#':
      return element.id === step.slice(1);
    case '[':
      return element.hasAttribute(step.slice(1, -1));
    default:
      return element.tagName === step.toUpperCase();
  }
}

function descendantsOf(roots) {
  var found = [];

  roots.forEach(function (root) {
    root.children.forEach(function walk(child) {
      found.push(child);
      child.children.forEach(walk);
    });
  });

  return found;
}

// href is the page's address; the Toolkit's page check skips a document without one, as it skips the about:blank a new
// iframe holds first.
var FakeDocument = class {
  constructor(href) {
    this.head = new FakeElement('head');
    this.body = new FakeElement('body');
    this.head.isRoot = true;
    this.body.isRoot = true;
    this.defaultView = { location: { href: href || 'about:blank' } };
  }

  createElement(tagName) { return new FakeElement(tagName); }

  createElementNS(namespace, tagName) { return new FakeElement(tagName); }

  createTextNode(text) {
    var node = new FakeElement('#text');

    node.textContent = text;

    return node;
  }

  createDocumentFragment() { return new FakeElement('#fragment'); }

  getElementById(id) {
    return descendantsOf([this.head, this.body]).filter(function (element) { return element.id === id; })[0] || null;
  }

  querySelectorAll(selector) {
    return descendantsOf([this.head, this.body]).filter(function (element) { return element.matches(selector); });
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }

  getElementsByTagName(tagName) {
    var wanted = tagName.toUpperCase();

    return descendantsOf([this.head, this.body]).filter(function (element) { return element.tagName === wanted; });
  }
};

// Root.html's own document, which holds the page iframes.
var document = new FakeDocument();

// What the script posts to the plugin.
var posted = [];

window.vuplex = {
  postMessage: function (message) { posted.push(message); }
};

window.addEventListener = function () {};

function isShown(element) {
  for (var node = element; node; node = node.parentElement) {
    if (node.style.display === 'none') return false;
  }

  return true;
}

// The text of the element that the player can see.
function shownText(element) {
  if (element.style.display === 'none') return '';

  return element.text + element.children.map(shownText).join('');
}

// Mod Manager's side of a tab: the box a tab is drawn into, what its footer says, and the clicks that reach its window.
var modsScreen = document.createElement('div');
var host = document.createElement('div');
var footer = '';
var clicksOutside = 0;

document.body.appendChild(modsScreen);
modsScreen.appendChild(host);
modsScreen.addEventListener('click', function () { clicksOutside++; });

function openTab(id, lang) {
  window.__modmanagerTabs.forEach(function (tab) { if (tab.id !== id) tab.hide(); });
  host.textContent = '';
  window.__modmanagerTabs.filter(function (tab) { return tab.id === id; })[0].show(host, { lang: lang || 'en', footer: function (html) { footer = html; } });
}

// Everything the player can see in the open tab that a selector matches.
function all(selector) { return host.querySelectorAll(selector).filter(isShown); }

function fire(target, type) {
  var isStopped = false;
  var event = { type: type, target: target, stopPropagation: function () { isStopped = true; } };

  for (var node = target; node && !isStopped; node = node.parentElement) {
    (node.listeners[type] || []).slice().forEach(function (listener) { listener(event); });
  }
}

function click(target) {
  if (!target) throw new Error('nothing to click');

  fire(target, 'click');
}

// The button of one action whose text starts with the given words.
function button(action, text) {
  return all('[data-act]').filter(function (node) { return node.getAttribute('data-act') === action && shownText(node).indexOf(text || '') === 0; })[0];
}

// The number box on the line with a label, and the - and + beside it.
function lineOf(label) { return all('.pr-line').filter(function (line) { return shownText(line).indexOf(label) === 0; }); }

function boxOf(label, n) { return lineOf(label)[n || 0].querySelector('input'); }

function stepOf(label, n, dir) { return lineOf(label)[n || 0].querySelectorAll('.ex-btn').filter(function (node) { return shownText(node) === (dir > 0 ? '+' : '\u2212'); })[0]; }

function typeIn(input, text, type) {
  input.value = text;
  fire(input, type || 'input');
}
