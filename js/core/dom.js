/**
 * A small component renderer: the whole "framework" of this app, in plain JavaScript.
 *
 *   const Hello = ({ name }) => tag("p", { className: "text-lg" }, "Hello, ", name);
 *
 * tag() describes an element. render() builds the page from descriptions and later changes only what differs.
 * Components keep values between renders with useState, useEffect and the other hooks below.
 */
export const Fragment = Symbol("Fragment");
const Text = Symbol("Text");
const Empty = Symbol("Empty");

export function tag(type, props, ...children) {
  const { key = null, ref = null, ...rest } = props ?? {};
  if (children.length) rest.children = children.length === 1 ? children[0] : children;
  return { type, key, ref, props: rest };
}

const isBlank = (x) => x === null || x === undefined || typeof x === "boolean";
/** Every child keeps its place: a hidden one leaves an empty slot, and a list becomes a group of its own. */
function toNode(x) {
  if (isBlank(x)) return { type: Empty, key: null, props: {} };
  if (Array.isArray(x)) return { type: Fragment, key: null, props: { children: x } };
  if (typeof x === "object") return x;
  return { type: Text, key: null, props: { text: String(x) } };
}
const childNodes = (children) => (isBlank(children) ? [] : Array.isArray(children) ? children.map(toNode) : [toNode(children)]);

// ---------- Building and updating ----------
const SVG = "http://www.w3.org/2000/svg";
let effects = [];

function create(node, parent) {
  const it = { node, parent, kids: [], dom: null, hooks: null, dead: false, dirty: false, depth: parent ? parent.depth + 1 : 0 };
  if (node.type === Text) it.dom = document.createTextNode(node.props.text);
  else if (node.type === Fragment) reconcile(it, childNodes(node.props.children));
  else if (typeof node.type === "function") {
    it.hooks = [];
    if (node.type.context) { it.value = node.props.value; it.readers = new Set(); }
    renderComponent(it);
  } else if (typeof node.type === "string") {
    it.svg = node.type === "svg" || Boolean(hostOf(parent)?.svg);
    it.dom = it.svg ? document.createElementNS(SVG, node.type) : document.createElement(node.type);
    reconcile(it, childNodes(node.props.children));
    place(it);
    setProps(it.dom, {}, node.props, it.svg); // after the children, so a select already has its options
    if (node.props.autoFocus) { it.dom.setAttribute("autofocus", ""); effects.push({ focus: it.dom }); }
    if (node.ref) effects.push({ ref: node.ref, value: it.dom });
  }
  return it;
}

function update(it, node) {
  const old = it.node;
  if (old === node) return; // the very same description: nothing below it can have changed
  it.node = node;
  if (node.type === Text) { if (old.props.text !== node.props.text) it.dom.data = node.props.text; }
  else if (node.type === Fragment) reconcile(it, childNodes(node.props.children));
  else if (typeof node.type === "function") {
    if (node.type.context && !Object.is(it.value, node.props.value)) {
      it.value = node.props.value;
      it.readers.forEach(schedule);
    }
    renderComponent(it);
  } else if (typeof node.type === "string") {
    reconcile(it, childNodes(node.props.children));
    place(it);
    setProps(it.dom, old.props, node.props, it.svg);
    if (old.ref !== node.ref) {
      if (old.ref) setRef(old.ref, null);
      if (node.ref) effects.push({ ref: node.ref, value: it.dom });
    }
  }
}

/** Children with a key are matched by key, the others by position. */
function reconcile(it, nodes) {
  const old = it.kids;
  const keyed = new Map();
  old.forEach((k) => { if (k.node.key !== null) keyed.set(k.node.key, k); });
  const used = new Set();
  const matches = nodes.map((n, i) => {
    const k = n.key !== null ? keyed.get(n.key) : old[i]?.node.key === null ? old[i] : undefined;
    if (!k || k.node.type !== n.type || used.has(k)) return null;
    used.add(k);
    return k;
  });
  old.forEach((k) => { if (!used.has(k)) destroy(k, true); });
  it.kids = nodes.map((n, i) => {
    if (!matches[i]) return create(n, it);
    update(matches[i], n);
    return matches[i];
  });
}

function destroy(it, top) {
  it.dead = true;
  if (it.hooks) it.hooks.forEach((hook) => { hook.cleanup?.(); hook.leave?.(); });
  if (it.node.ref) setRef(it.node.ref, null);
  it.kids.forEach((k) => destroy(k, top && !it.dom));
  if (top && it.dom) it.dom.remove();
}

const hostOf = (it) => { while (it && !it.dom) it = it.parent; return it; };
function collect(it, out) {
  for (const k of it.kids) if (k.dom) out.push(k.dom); else collect(k, out);
  return out;
}
/** Puts the element's children in order, moving only what is out of place. */
function place(it) {
  let next = it.dom.firstChild;
  for (const el of collect(it, [])) {
    if (el === next) next = next.nextSibling;
    else it.dom.insertBefore(el, next);
  }
}

const setRef = (ref, value) => { if (typeof ref === "function") ref(value); else ref.current = value; };

// ---------- Attributes and events ----------
const RENAME = { className: "class", htmlFor: "for" };
const KEBAB = /^(stroke|fill|clip|text)[A-Z]/;
const UNITLESS = new Set(["opacity", "zIndex", "flex", "flexGrow", "fontWeight", "lineHeight", "order"]);
const SKIP = new Set(["children", "autoFocus"]);

function setProps(el, old, props, svg) {
  for (const k in old) if (!(k in props) && !SKIP.has(k)) setProp(el, k, undefined, old[k], svg);
  for (const k in props) if (!SKIP.has(k) && k !== "value" && k !== "checked" && old[k] !== props[k]) setProp(el, k, props[k], old[k], svg);
  // Compared with the field itself, because the user may have typed since the last render.
  if ("value" in props && "value" in el && el.tagName !== "BUTTON" && el.tagName !== "LI") { 
    const value = String(props.value ?? "");
    if (el.tagName === "OPTION" ? el.getAttribute("value") !== value : el.value !== value) el.value = value;
  }
  if ("checked" in props && el.checked !== Boolean(props.checked)) el.checked = Boolean(props.checked);
}

function setProp(el, k, value, old, svg) {
  if (/^on[A-Z]/.test(k)) return listen(el, k, value);
  if (k === "style") {
    for (const s in old ?? {}) if (!value || !(s in value)) el.style[s] = "";
    for (const s in value ?? {}) if (!old || old[s] !== value[s]) el.style[s] = typeof value[s] === "number" && !UNITLESS.has(s) ? `${value[s]}px` : value[s];
    return;
  }
  const name = RENAME[k] ?? (svg && KEBAB.test(k) ? k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`) : k);
  if (value === undefined || value === null || (value === false && !name.startsWith("aria-"))) el.removeAttribute(name);
  else el.setAttribute(name, value === true && !name.startsWith("aria-") ? "" : String(value));
}

/** "onChange" reports every keystroke in text fields, and the finished choice everywhere else. */
function eventName(el, k) {
  if (k !== "onChange") return k.slice(2).toLowerCase();
  return el.tagName === "SELECT" || (el.tagName === "INPUT" && /^(checkbox|radio|file)$/.test(el.type)) ? "change" : "input";
}
function listen(el, k, handler) {
  const all = (el.handlers ??= {});
  if (all[k]) { all[k].handler = handler; return; }
  if (!handler) return;
  const entry = (all[k] = { handler, since: performance.now() });
  // A handler added while an event is still travelling upwards must not receive that same event.
  const call = (e) => { if (entry.handler && e.timeStamp >= entry.since) entry.handler.call(el, e); };
  if (k !== "onChange") el.addEventListener(eventName(el, k), call);
  else for (const name of ["input", "change"]) el.addEventListener(name, (e) => { if (eventName(el, k) === name) call(e); });
}

// ---------- Components ----------
let current = null;
let cursor = 0;

function renderComponent(it) {
  it.dirty = false;
  const before = [current, cursor];
  current = it;
  cursor = 0;
  let out;
  try { out = it.node.type(it.node.props); }
  finally { [current, cursor] = before; }
  reconcile(it, [toNode(out)]);
  // Queued after the children's effects, so a parent always finds its children ready.
  for (const hook of it.hooks) if (hook.pending) { effects.push({ hook }); hook.pending = false; }
}

const queue = new Set();
let flushing = false;
/** Called around every update, so animations can compare positions before and after it. */
export const updateHooks = { before: new Set(), after: new Set() };

function schedule(it) {
  if (it.dead) return;
  it.dirty = true;
  if (!queue.size && !flushing) queueMicrotask(flush);
  queue.add(it);
}
function flush() {
  flushing = true;
  updateHooks.before.forEach((f) => f());
  try {
    for (let rounds = 0; queue.size; rounds++) {
      if (rounds > 100) { queue.clear(); throw new Error("Too many updates in a row"); }
      const list = [...queue].sort((a, b) => a.depth - b.depth); // parents first: they may update the children anyway
      queue.clear();
      for (const it of list) if (it.dirty && !it.dead) {
        renderComponent(it);
        const host = hostOf(it.parent);
        if (host) place(host);
      }
      runEffects();
    }
  } finally {
    flushing = false;
    updateHooks.after.forEach((f) => f());
  }
}
function runEffects() {
  const list = effects;
  effects = [];
  for (const e of list) if (e.ref) setRef(e.ref, e.value); else if (e.focus) e.focus.focus();
  for (const { hook } of list) if (hook) { hook.cleanup?.(); hook.cleanup = undefined; }
  for (const { hook } of list) if (hook) { const out = hook.run(); hook.cleanup = typeof out === "function" ? out : undefined; }
}

export function render(node, container) {
  const root = { node: { type: "root", key: null, props: {} }, parent: null, kids: [], dom: container, hooks: null, depth: 0 };
  container.textContent = "";
  root.kids = [create(toNode(node), root)];
  place(root);
  runEffects();
}

// ---------- Hooks ----------
function useHook(init) {
  const it = current;
  if (!it) throw new Error("Hooks work only inside a component");
  const i = cursor++;
  return (it.hooks[i] ??= init(it));
}
const changed = (a, b) => !a || !b || a.length !== b.length || a.some((x, i) => !Object.is(x, b[i]));

export function useState(initial) {
  const hook = useHook((it) => {
    const state = { value: typeof initial === "function" ? initial() : initial };
    state.set = (next) => {
      const value = typeof next === "function" ? next(state.value) : next;
      if (Object.is(value, state.value)) return;
      state.value = value;
      schedule(it);
    };
    return state;
  });
  return [hook.value, hook.set];
}
export function useEffect(run, deps) {
  const hook = useHook(() => ({ deps: null }));
  if (changed(hook.deps, deps)) { hook.deps = deps ?? null; hook.run = run; hook.pending = true; }
}
export const useRef = (initial) => useHook(() => ({ ref: { current: initial } })).ref;
export function useMemo(make, deps) {
  const hook = useHook(() => ({ deps: null }));
  if (changed(hook.deps, deps)) { hook.value = make(); hook.deps = deps ?? null; }
  return hook.value;
}
export const useCallback = (f, deps) => useMemo(() => f, deps);
let ids = 0;
export const useId = () => useHook(() => ({ id: `id-${++ids}` })).id;

export function createContext(fallback) {
  const Provider = ({ children }) => children;
  Provider.context = true;
  return { Provider, fallback };
}
export function useContext(context) {
  const hook = useHook((it) => {
    let p = it.parent;
    while (p && p.node.type !== context.Provider) p = p.parent;
    p?.readers.add(it);
    return { provider: p, leave: () => p?.readers.delete(it) };
  });
  return hook.provider ? hook.provider.value : context.fallback;
}
/** Reads a value kept outside components and renders again when it changes. */
export function useSyncExternalStore(subscribe, get) {
  const [, again] = useState(0);
  const value = get();
  const last = useRef(null);
  last.current = { value, get };
  useEffect(() => {
    const check = () => { if (!Object.is(last.current.get(), last.current.value)) again((n) => n + 1); };
    check();
    return subscribe(check);
  }, [subscribe]);
  return value;
}
