import { tag } from "../core/dom.js";
import { motion } from "../core/motion.js";
import { cx } from "./kit.js";

/** Endless motion is limited to transforms, which MotionConfig turns off when the device asks for reduced motion. */
const float = (y, rotate, duration, x = 0) => ({
  animate: { y: [0, -y, y / 3, 0], x: [0, x, -x, 0], rotate: [0, rotate, -rotate / 2, 0] },
  transition: { duration, repeat: Infinity, ease: "easeInOut" },
});

/** Semicircles, rounded triangles and dots drifting behind the content. */
export function Shapes({ className }) {
  return (tag("div", { "aria-hidden": true, className: cx("pointer-events-none absolute inset-0 overflow-hidden", className) },
    tag(motion.svg, { ...float(34, 24, 5, 16), viewBox: "0 0 100 50", className: "absolute -left-4 top-[8%] w-[26%] max-w-44 text-charcoal" },
      tag("path", { d: "M0 50a50 50 0 0 1 100 0z", fill: "currentColor" })),
    tag(motion.svg, { ...float(40, -40, 6, -22), viewBox: "0 0 100 100", className: "absolute right-[6%] top-[6%] w-[20%] max-w-32 text-coral" },
      tag("path", { d: "M50 16 88 82H12z", fill: "currentColor", stroke: "currentColor", strokeWidth: "20", strokeLinejoin: "round" })),
    tag(motion.svg, { ...float(30, 26, 5.5, -20), viewBox: "0 0 100 50", className: "absolute bottom-[10%] right-[-3%] w-[30%] max-w-52 text-white" },
      tag("path", { d: "M0 0a50 50 0 0 0 100 0z", fill: "currentColor" })),
    tag(motion.svg, { ...float(38, 34, 6.5, 20), viewBox: "0 0 100 100", className: "absolute bottom-[14%] left-[7%] w-[16%] max-w-28 text-sage" },
      tag("path", { d: "M50 16 88 82H12z", fill: "currentColor", stroke: "currentColor", strokeWidth: "20", strokeLinejoin: "round" })),
    tag(motion.span, { ...float(46, 0, 3.6, 26), className: "absolute left-[22%] top-[26%] size-5 rounded-full bg-white" }),
    tag(motion.span, { ...float(40, 0, 3.2, -24), className: "absolute bottom-[30%] right-[18%] size-4 rounded-full bg-charcoal" })));
}

/** The NARA OS face. It winks now and then. */
export function WinkingFace({ className }) {
  return (tag(motion.svg, { viewBox: "0 0 200 200", "aria-hidden": true, className: className, fill: "none", stroke: "#141614", strokeWidth: "11", strokeLinecap: "round", animate: { y: ["0%", "-6%", "0%"], rotate: [-5, 5, -5] }, transition: { duration: 3, repeat: Infinity, ease: "easeInOut" } },
    tag("circle", { cx: "100", cy: "100", r: "92", fill: "#fff", stroke: "none" }),
    tag("circle", { cx: "68", cy: "82", r: "10", fill: "#141614", stroke: "none" }),
    tag(motion.path, { d: "M116 84q16-14 32 0", animate: { scaleY: [1, 1, 0.2, 1, 1] }, transition: { duration: 2.4, repeat: Infinity, times: [0, 0.6, 0.68, 0.76, 1] } }),
    tag("path", { d: "M62 118q38 42 76 0" }),
    tag("circle", { cx: "46", cy: "112", r: "9", fill: "#FF6B4A", stroke: "none", opacity: ".75" }),
    tag("circle", { cx: "154", cy: "112", r: "9", fill: "#FF6B4A", stroke: "none", opacity: ".75" })));
}

export function Flame({ lit, className }) {
  return (tag(motion.svg, { viewBox: "0 0 64 80", "aria-hidden": true, className: className, style: { originX: 0.5, originY: 1 }, animate: lit ? { scaleY: [1, 1.16, 0.94, 1.12, 1], rotate: [0, -5, 5, -3, 0] } : { rotate: [-3, 3, -3] }, transition: { duration: lit ? 1.1 : 3, repeat: Infinity, ease: "easeInOut" } },
    tag("path", { d: "M34 2c4 16 24 24 24 48a26 26 0 0 1-52 0c0-12 7-19 12-27 2 6 5 9 8 10 2-11 2-21 8-31z", fill: lit ? "#141614" : "#7F9069" }),
    tag(motion.path, { d: "M33 38c2 9 11 13 11 24a12 12 0 0 1-24 0c0-7 5-10 7-15 2 3 3 4 4 4 1-5 1-9 2-13z", fill: lit ? "#95C93D" : "#DCE8CE", style: { originX: 0.5, originY: 1 }, animate: lit ? { scale: [1, 0.78, 1.12, 1] } : undefined, transition: { duration: 0.8, repeat: Infinity, ease: "easeInOut" } })));
}

export function Trophy({ className }) {
  return (tag(motion.svg, { viewBox: "0 0 80 80", "aria-hidden": true, className: className, style: { originX: 0.5, originY: 1 }, animate: { rotate: [0, -12, 12, -8, 0], y: [0, -3, 0, -2, 0] }, transition: { duration: 2, repeat: Infinity, repeatDelay: 0.5, ease: "easeInOut" } },
    tag("path", { d: "M20 10h40v20a20 20 0 0 1-40 0z", fill: "#141614" }),
    tag("path", { d: "M20 16H8c0 14 5 20 14 21M60 16h12c0 14-5 20-14 21", fill: "none", stroke: "#141614", strokeWidth: "6", strokeLinecap: "round" }),
    tag("path", { d: "M36 48h8v12h-8zM24 60h32v10H24z", fill: "#141614" }),
    tag("path", { d: "m40 17 3 7 7 .5-5.500 4.500 2 7-6.500-4-6.500 4 2-7-5.500-4.500 7-.5z", fill: "#fff" })));
}
