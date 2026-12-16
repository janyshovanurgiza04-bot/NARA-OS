/** Animations on top of the browser's own animation engine. motion.div, motion.button and so on accept animate, initial, whileTap… */
import { tag, updateHooks, useEffect, useRef } from "./dom.js";

const calm = matchMedia("(prefers-reduced-motion: reduce)");

// ---------- Values ----------
const num = (v, unit) => (typeof v === "number" ? `${v}${unit}` : v);
const at = (v, i) => (Array.isArray(v) ? v[Math.min(i, v.length - 1)] : v);
/** Each group becomes one CSS property; x and y share "translate". */
const GROUPS = [
  { keys: ["x", "y"], css: "translate", rest: "none", make: (v) => `${num(v.x ?? 0, "px")} ${num(v.y ?? 0, "px")}`, still: (v) => !parseFloat(v.x ?? 0) && !parseFloat(v.y ?? 0) },
  { keys: ["scale", "scaleX", "scaleY"], css: "scale", rest: "none", make: (v) => `${v.scaleX ?? v.scale ?? 1} ${v.scaleY ?? v.scale ?? 1}`, still: (v) => (v.scaleX ?? v.scale ?? 1) === 1 && (v.scaleY ?? v.scale ?? 1) === 1 },
  { keys: ["rotate"], css: "rotate", rest: "none", make: (v) => num(v.rotate, "deg"), still: (v) => !v.rotate },
  { keys: ["opacity"], css: "opacity", make: (v) => String(v.opacity) },
  { keys: ["width"], css: "width", make: (v) => num(v.width, "px") },
  { keys: ["height"], css: "height", make: (v) => num(v.height, "px") },
  { keys: ["pathLength"], css: "strokeDasharray", make: (v) => `${v.pathLength} 1` },
];
const groupsOf = (target) => GROUPS.filter((g) => g.keys.some((k) => k in target));
/** The resting look. A transform that does nothing is removed, so it cannot trap fixed elements inside. */
const finish = (el, g, v) => { el.style[g.css] = g.still?.(v) ? "" : g.make(v); };

// ---------- Springs ----------
const springs = new Map();
/** Follows a spring from 0 to 1 and writes its path down as a CSS easing. */
function spring({ stiffness = 100, damping = 10 }) {
  const id = `${stiffness}/${damping}`;
  if (springs.has(id)) return springs.get(id);
  const points = [];
  let x = 0, v = 0, t = 0;
  for (; t < 3000; t++) {
    if (t % 20 === 0) points.push(x.toFixed(4));
    v += ((1 - x) * stiffness - v * damping) / 1000;
    x += v / 1000;
    if (Math.abs(1 - x) < 0.002 && Math.abs(v) < 0.02) break;
  }
  const easing = `linear(${points.join(", ")}, 1)`;
  const out = { duration: t, easing: CSS.supports("animation-timing-function", "linear(0, 1)") ? easing : "cubic-bezier(0.2, 0.9, 0.3, 1.1)" };
  springs.set(id, out);
  return out;
}
const EASE = { easeInOut: "ease-in-out", easeOut: "ease-out", easeIn: "ease-in", linear: "linear" };
function timing(t = {}) {
  const base = t.type === "spring" ? spring(t) : { duration: (t.duration ?? 0.3) * 1000, easing: EASE[t.ease] ?? "ease-out" };
  return { ...base, delay: (t.delay ?? 0) * 1000, iterations: t.repeat ?? 1, fill: "backwards" };
}

function run(el, target, from, transition) {
  for (const g of groupsOf(target)) {
    const own = Object.fromEntries(g.keys.filter((k) => k in target).map((k) => [k, target[k]]));
    const steps = Math.max(...Object.values(own).map((v) => (Array.isArray(v) ? v.length : 1)));
    const pick = (i) => Object.fromEntries(Object.entries(own).map(([k, v]) => [k, at(v, i)]));
    const before = getComputedStyle(el)[g.css];
    el.moves ??= {};
    el.moves[g.css]?.cancel();
    const last = pick(steps - 1);
    finish(el, g, last);
    if (calm.matches) continue;
    let frames;
    const { iterations, duration, easing, ...rest } = timing(transition);
    if (steps > 1) frames = Array.from({ length: steps }, (_, i) => ({ [g.css]: g.make(pick(i)), offset: transition?.times?.[i], easing }));
    else {
      const start = from && g.keys.some((k) => k in from) ? g.make({ ...own, ...from }) : before;
      frames = [{ [g.css]: start }, { [g.css]: g.make(last) }];
    }
    let length = duration;
    if (transition?.repeatDelay) { // the pause becomes part of every round
      length = duration + transition.repeatDelay * 1000;
      frames = [...frames.map((f, i) => ({ ...f, offset: ((f.offset ?? i / (frames.length - 1)) * duration) / length })), { ...frames.at(-1), offset: 1 }];
    }
    el.moves[g.css] = el.animate(frames, { ...rest, duration: length, iterations, easing: steps > 1 ? "linear" : easing });
  }
}

// ---------- Elements that slide to their next place ----------
const shared = new Map(); // layoutId → where that marker was before the update
const markers = new Set();
const sliding = new Set(); // list rows that glide when the order changes
const visible = (r) => r.width > 0 && r.height > 0;
updateHooks.before.add(() => {
  shared.clear();
  for (const m of markers) { const r = m.el.getBoundingClientRect(); if (visible(r)) shared.set(m.id, r); }
  for (const el of sliding) el.was = el.getBoundingClientRect();
});
updateHooks.after.add(() => {
  if (calm.matches) return;
  for (const el of sliding) {
    const was = el.was, now = was && el.getBoundingClientRect();
    if (!was || !visible(was) || !visible(now)) continue;
    const dy = was.top - now.top;
    if (Math.abs(dy) > 1 && Math.abs(dy) < 600) el.animate([{ translate: `0 ${dy}px` }, { translate: "0 0" }], timing({ type: "spring", stiffness: 300, damping: 28 }));
    el.was = null;
  }
});
function slideFrom(el, id, transition) {
  const from = shared.get(id), to = el.getBoundingClientRect();
  if (!from || !visible(to) || calm.matches || (Math.abs(from.left - to.left) < 1 && Math.abs(from.top - to.top) < 1)) return;
  // Position and size are animated instead of scale, so round corners stay round.
  const css = getComputedStyle(el);
  const left = parseFloat(css.left), top = parseFloat(css.top);
  el.animate([
    { left: `${left + from.left - to.left}px`, top: `${top + from.top - to.top}px`, width: `${from.width}px`, height: `${from.height}px`, right: "auto", bottom: "auto" },
    { left: `${left}px`, top: `${top}px`, width: `${to.width}px`, height: `${to.height}px`, right: "auto", bottom: "auto" },
  ], timing(transition));
}

// ---------- The component ----------
const sameTarget = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function Motion({ element, outerRef, initial, animate, transition, whileTap, whileHover, layoutId, layout, style, ...props }) {
  const ref = useRef(null);
  const done = useRef(undefined);
  useEffect(() => {
    const el = ref.current;
    if (!animate) { done.current = animate; return; }
    if (done.current !== undefined && sameTarget(done.current, animate)) return;
    const first = done.current === undefined;
    done.current = animate;
    if (first && initial === false) {
      for (const g of groupsOf(animate)) finish(el, g, Object.fromEntries(g.keys.filter((k) => k in animate).map((k) => [k, at(animate[k], 99)])));
      return;
    }
    const keep = groupsOf(animate).map((g) => g.css);
    for (const [css, move] of Object.entries(el.moves ?? {})) if (!keep.includes(css)) { move.cancel(); el.style[css] = ""; }
    run(el, animate, first && initial ? initial : null, transition);
  });
  useEffect(() => {
    const el = ref.current;
    if (layoutId) {
      const marker = { el, id: layoutId };
      slideFrom(el, layoutId, transition);
      markers.add(marker);
      return () => markers.delete(marker);
    }
    if (layout) { sliding.add(el); return () => sliding.delete(el); }
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!whileTap && !whileHover) return;
    const go = (to) => run(el, to, null, transition);
    let over = false, down = false;
    const settle = () => go(down && whileTap ? whileTap : over && whileHover ? whileHover : { scale: 1 });
    const press = (e) => { if (e.button || el.disabled) return; down = true; settle(); addEventListener("pointerup", lift); addEventListener("pointercancel", lift); };
    const lift = () => { removeEventListener("pointerup", lift); removeEventListener("pointercancel", lift); if (down) { down = false; settle(); } };
    const enter = (e) => { if (whileHover && e.pointerType === "mouse") { over = true; settle(); } };
    const leave = () => { if (over) { over = false; settle(); } };
    el.addEventListener("pointerdown", press);
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
    return () => { lift(); el.removeEventListener("pointerdown", press); el.removeEventListener("pointerenter", enter); el.removeEventListener("pointerleave", leave); };
  }, []);

  const { originX, originY, ...css } = style ?? {};
  const inner = /^(path|circle|g|rect|line)$/.test(element);
  if (originX !== undefined) css.transformOrigin = `${originX * 100}% ${originY * 100}%`;
  else if (inner) css.transformOrigin = "50% 50%";
  if (inner) { css.transformBox = "fill-box"; if (animate && "pathLength" in animate) props.pathLength = 1; }
  return tag(element, { ...props, style: css, ref: (el) => { ref.current = el; if (outerRef) { if (typeof outerRef === "function") outerRef(el); else outerRef.current = el; } } });
}

const tags = {};
export const motion = new Proxy(tags, { get: (_, element) => (tags[element] ??= (props) => tag(Motion, { element, ...props })) });
