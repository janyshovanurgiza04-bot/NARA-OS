import { tag, Fragment, useState } from "../core/dom.js";
import { useT } from "../i18n/index.js";
import { cx } from "./kit.js";

const COLORS = ["bg-series-1", "bg-series-2"];

/** Column chart for one or two series on one axis, with hover/focus values and a table view. */
export function BarChart({ title, data, series, format = String }) {
  const t = useT();
  const [active, setActive] = useState(null);
  const max = Math.max(1, ...data.flatMap((d) => d.values));
  const shown = active === null ? null : data[active];
  const every = Math.ceil(data.length / 10);
  return (tag("figure", null,
    tag("figcaption", { className: "mb-3 flex min-h-12 flex-wrap items-start justify-between gap-x-4 text-sm" },
      tag("span", { className: "text-muted" }, title),
      tag("span", { className: "nums", "aria-live": "polite" }, shown ? (tag(Fragment, null,
        shown.detail,
        ": ",
        shown.values.map((v, i) => (series.length > 1 ? `${series[i]} ${format(v)}` : format(v))).join(", "))) : series.length > 1 ? (tag("span", { className: "flex gap-4" }, series.map((s, i) => tag("span", { key: s, className: "flex items-center gap-1.5 text-muted" },
        tag("i", { className: cx("size-2.5 rounded-sm", COLORS[i]) }),
        s)))) : null)),
    tag("div", { className: "relative flex h-36 items-stretch border-b border-line-strong", onMouseLeave: () => setActive(null) },
      tag("span", { className: "nums pointer-events-none absolute -top-0.5 left-0 border-t border-line pr-2 text-xs text-muted" }, format(max)),
      data.map((d, i) => (tag("button", { key: d.detail, type: "button", onMouseEnter: () => setActive(i), onFocus: () => setActive(i), onBlur: () => setActive(null), onClick: () => setActive(i), "aria-label": `${d.detail}: ${d.values.map((v, j) => `${series[j]} ${format(v)}`).join(", ")}`, className: cx("flex min-w-0 flex-1 items-end justify-center gap-0.5 px-px pt-5", active === i && "bg-text/5") }, d.values.map((v, j) => (tag("span", { key: j, className: cx("w-full max-w-6 rounded-t", COLORS[j]), style: { height: v ? `max(2px, ${(v / max) * 100}%)` : 0 } }))))))),
    tag("div", { className: "flex", "aria-hidden": true }, data.map((d, i) => tag("span", { key: d.detail, className: "nums min-w-0 flex-1 overflow-visible whitespace-nowrap pt-1 text-center text-xs text-muted" }, i % every === 0 ? d.label : ""))),
    tag("details", { className: "mt-3 text-sm text-muted" },
      tag("summary", null, t.common.table),
      tag("table", { className: "nums mt-2 w-full text-left" },
        tag("thead", null,
          tag("tr", null,
            tag("th", { className: "py-1 font-normal" }, t.common.date),
            series.map((s) => tag("th", { key: s, className: "py-1 text-right font-normal" }, s)))),
        tag("tbody", null, data.map((d) => tag("tr", { key: d.detail, className: "border-t border-line" },
          tag("td", { className: "py-1" }, d.detail),
          d.values.map((v, j) => tag("td", { key: j, className: "py-1 text-right text-text" }, format(v))))))))));
}
