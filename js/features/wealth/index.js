import { Plus } from "../../core/icons.js";
import { tag, Fragment, useState } from "../../core/dom.js";
import { useFeedback } from "../../ui/feedback.js";
import { FormDialog } from "../../ui/form.js";
import { Button, Empty, Loaded, Progress, RowActions, Section, Chips, cx, PageHeader, SearchBox, Tabs, useTab } from "../../ui/kit.js";
import { useT } from "../../i18n/index.js";
import { formatDayYear, formatDay, formatMonth } from "../../i18n/format.js";
import { useRemove, useRows, useSave, useUpsert } from "../../lib/data.js";
import { CURRENCIES, formatMoney, minorToInput } from "../../lib/money.js";
import * as schemas from "../../lib/schemas.js";
import { addSavings } from "../../core/database.js";
import { useAccount, useToday } from "../../shell/providers.js";
import { BarChart } from "../../ui/chart.js";
import { MonthNav } from "../tasks/index.js";
import { addMonths, monthStart } from "../../lib/dates.js";

export function Savings({ currency }) {
  const t = useT();
  const goals = useRows("savings_goals");
  const save = useSave("savings_goals");
  const remove = useRemove("savings_goals");
  const { run, confirmRemove } = useFeedback();
  const [edit, setEdit] = useState(null);
  const [deposit, setDeposit] = useState(null);
  const g = edit?.goal;
  const c = g?.currency ?? currency;
  return (tag(Fragment, null,
    tag(Button, { variant: "primary", icon: Plus, className: "mb-4", onClick: () => setEdit({}) }, t.wealth.newSaving),
    tag(Loaded, { of: [goals] }, () => !goals.data.length ? tag(Section, null,
      tag(Empty, null, t.wealth.emptySavings)) : (tag("ul", { className: "grid gap-4 lg:grid-cols-2" }, goals.data.map((x) => {
      const cur = x.currency;
      const rest = x.target_minor - x.saved_minor;
      return (tag("li", { key: x.id, className: "rounded-2xl border border-line bg-surface p-4 sm:p-5" },
        tag("div", { className: "flex items-start justify-between gap-3" },
          tag("div", { className: "min-w-0" },
            tag("h3", { className: "break-words text-lg font-semibold" }, x.name),
            x.target_date && tag("p", { className: "text-sm text-muted" }, t.vision.due(formatDayYear(x.target_date, t)))),
          tag(RowActions, { name: x.name, onEdit: () => setEdit({ goal: x }), onRemove: async () => { if (await confirmRemove(x.name))
              run(() => remove.mutateAsync({ id: x.id }), t.common.removed); } })),
        tag("p", { className: "nums my-3 text-xl" },
          formatMoney(x.saved_minor, cur),
          " ",
          tag("span", { className: "text-muted" },
            "/ ",
            formatMoney(x.target_minor, cur))),
        tag(Progress, { value: (x.saved_minor / x.target_minor) * 100, label: x.name }),
        tag("div", { className: "mt-4 flex flex-wrap items-center justify-between gap-2" },
          tag("span", { className: "nums text-muted" }, rest <= 0 ? t.wealth.reached : t.wealth.toGo(formatMoney(rest, cur))),
          tag(Button, { small: true, icon: Plus, onClick: () => setDeposit(x) }, t.wealth.deposit))));
    })))),
    edit && (tag(FormDialog, { title: g ? t.common.edit : t.wealth.newSaving, schema: schemas.savings, onClose: () => setEdit(null), defaults: { name: g?.name ?? "", currency: c, target: g ? minorToInput(g.target_minor, c) : "", saved: g ? minorToInput(g.saved_minor, c) : "", target_date: g?.target_date ?? "" }, fields: [
        { name: "name", label: t.wealth.savingName },
        { name: "target", label: t.wealth.target, type: "money", half: true },
        { name: "currency", label: t.wealth.currency, type: "select", half: true, options: CURRENCIES.map((x) => [x, x]) },
        { name: "saved", label: t.wealth.saved, type: "money", half: true, optional: true },
        { name: "target_date", label: t.vision.target, type: "date", half: true, optional: true },
      ], save: (v) => save.mutateAsync({ id: g?.id, ...v }) })),
    deposit && (tag(FormDialog, { title: `${t.wealth.deposit}: ${deposit.name}`, schema: schemas.amountOnly(deposit.currency), onClose: () => setDeposit(null), defaults: { amount: "" }, fields: [{ name: "amount", label: `${t.wealth.amount}, ${deposit.currency}`, type: "money" }], save: async (v) => {
        addSavings(deposit.id, v.amount_minor);
      } }))));
}

const sum = (list) => list.reduce((s, x) => s + x.amount_minor, 0);

/** All entries of one currency. Currencies are never added together. */
function useEntries(currency) {
  const filter = { eq: { currency }, order: [["entry_date", false], ["created_at", false]] };
  const income = useRows("income_entries", filter);
  const expense = useRows("expense_entries", filter);
  const all = [
    ...(income.data ?? []).map((x) => ({ ...x, kind: "income" })),
    ...(expense.data ?? []).map((x) => ({ ...x, kind: "expense" })),
  ].sort((a, b) => b.entry_date.localeCompare(a.entry_date) || b.created_at.localeCompare(a.created_at));
  return { queries: [income, expense], all };
}

function EntryDialog({ kind, entry, currency, onClose }) {
  const t = useT();
  const now = useToday();
  const save = useSave(`${kind}_entries`);
  const cats = kind === "income" ? t.wealth.incomeCats : t.wealth.expenseCats;
  return (tag(FormDialog, { title: entry ? t.common.edit : kind === "income" ? t.wealth.addIncome : t.wealth.addExpense, schema: schemas.moneyEntry, onClose: onClose, defaults: {
      amount: entry ? minorToInput(entry.amount_minor, entry.currency) : "", currency: entry?.currency ?? currency,
      category: entry?.category ?? Object.keys(cats)[0], entry_date: entry?.entry_date ?? now, note: entry?.note ?? "",
    }, fields: [
      { name: "amount", label: t.wealth.amount, type: "money", half: true },
      { name: "currency", label: t.wealth.currency, type: "select", half: true, options: CURRENCIES.map((c) => [c, c]) },
      { name: "category", label: t.wealth.category, type: "select", half: true, options: Object.entries(cats) },
      { name: "entry_date", label: t.common.date, type: "date", half: true },
      { name: "note", label: t.common.note, optional: true },
    ], save: (v) => save.mutateAsync({ id: entry?.id, ...v }) }));
}

function Figures({ list, currency }) {
  const t = useT();
  const income = sum(list.filter((x) => x.kind === "income"));
  const expense = sum(list.filter((x) => x.kind === "expense"));
  return (tag("dl", { className: "grid grid-cols-2 gap-4 border-y border-line py-4 sm:grid-cols-3" }, [[t.wealth.income, income], [t.wealth.expense, expense], [t.wealth.balance, income - expense]].map(([label, value], i) => (tag("div", { key: label, className: cx("min-w-0", i === 2 && "col-span-2 sm:col-span-1") },
    tag("dt", { className: "text-sm text-muted" }, label),
    tag("dd", { className: cx("nums break-words text-2xl font-semibold", i === 2 && "text-leaf") }, formatMoney(value, currency)))))));
}

function Overview({ currency, month }) {
  const t = useT();
  const { queries, all } = useEntries(currency);
  return (tag(Loaded, { of: queries }, () => {
    const list = all.filter((x) => monthStart(x.entry_date) === month);
    const expenses = list.filter((x) => x.kind === "expense");
    const total = sum(expenses);
    const cats = Object.keys(t.wealth.expenseCats)
      .map((k) => ({ k, value: sum(expenses.filter((x) => x.category === k)) })).filter((c) => c.value).sort((a, b) => b.value - a.value);
    const months = Array.from({ length: 6 }, (_, i) => addMonths(month, i - 5));
    return (tag(Fragment, null,
      tag(Figures, { list: list, currency: currency }),
      tag("div", { className: "mt-6 grid gap-4 lg:grid-cols-2" },
        tag(Section, null, all.length ? (tag(BarChart, { title: t.wealth.sixMonths, series: [t.wealth.income, t.wealth.expense], format: (n) => formatMoney(n, currency), data: months.map((m) => ({
            label: t.months[Number(m.slice(5, 7)) - 1].slice(0, 3), detail: formatMonth(m, t),
            values: ["income", "expense"].map((k) => sum(all.filter((x) => x.kind === k && monthStart(x.entry_date) === m))),
          })) })) : tag(Empty, null, t.wealth.empty)),
        tag(Section, { title: t.wealth.byCategory }, cats.length ? (tag("ul", { className: "space-y-3" }, cats.map((c) => (tag("li", { key: c.k },
          tag("p", { className: "mb-1 flex justify-between gap-3" },
            tag("span", null, t.wealth.expenseCats[c.k]),
            tag("span", { className: "nums" }, formatMoney(c.value, currency))),
          tag(Progress, { value: (c.value / total) * 100, label: t.wealth.expenseCats[c.k] })))))) : tag(Empty, null, t.wealth.empty)))));
  }));
}

function Entries({ currency, month }) {
  const t = useT();
  const { queries, all } = useEntries(currency);
  const removeIncome = useRemove("income_entries");
  const removeExpense = useRemove("expense_entries");
  const { run, confirmRemove } = useFeedback();
  const [kind, setKind] = useState("all");
  const [query, setQuery] = useState("");
  const [edit, setEdit] = useState(null);
  const cat = (x) => (x.kind === "income" ? t.wealth.incomeCats : t.wealth.expenseCats)[x.category];
  return (tag(Section, null,
    tag("div", { className: "mb-3 space-y-3" },
      tag(SearchBox, { value: query, onChange: setQuery, label: t.common.search }),
      tag(Chips, { label: t.wealth.category, value: kind, onChange: setKind, options: [["all", t.common.all], ["income", t.wealth.income], ["expense", t.wealth.expense]] })),
    tag(Loaded, { of: queries }, () => {
      const q = query.trim().toLowerCase();
      const list = all.filter((x) => monthStart(x.entry_date) === month && (kind === "all" || x.kind === kind) && `${x.note} ${cat(x)}`.toLowerCase().includes(q));
      if (!list.length)
        return tag(Empty, null, q ? t.common.notFound : t.wealth.empty);
      return (tag("ul", null, list.map((x) => {
        const name = x.note || cat(x);
        return (tag("li", { key: x.id, className: "flex items-center gap-3 border-t border-line py-3 first:border-t-0" },
          tag("div", { className: "min-w-0 flex-1" },
            tag("p", { className: "break-words" }, name),
            tag("p", { className: "text-sm text-muted" },
              formatDay(x.entry_date, t),
              x.note && `, ${cat(x)}`)),
          tag("span", { className: cx("nums shrink-0", x.kind === "income" && "text-ok") },
            x.kind === "income" ? "+" : "−",
            formatMoney(x.amount_minor, currency)),
          tag(RowActions, { name: name, onEdit: () => setEdit(x), onRemove: async () => {
              if (await confirmRemove(`${name}, ${formatMoney(x.amount_minor, currency)}`))
                run(() => (x.kind === "income" ? removeIncome : removeExpense).mutateAsync({ id: x.id }), t.common.removed);
            } })));
      })));
    }),
    edit && tag(EntryDialog, { kind: edit.kind, entry: edit, currency: currency, onClose: () => setEdit(null) })));
}

function Plan({ currency, month }) {
  const t = useT();
  const { queries, all } = useEntries(currency);
  const budgets = useRows("budgets", { eq: { currency, month } });
  const save = useUpsert("budgets", "user_id,kind,month,currency");
  const remove = useRemove("budgets");
  const { run, confirmRemove } = useFeedback();
  const [edit, setEdit] = useState(null);
  const find = (k) => budgets.data?.find((b) => b.kind === k);
  const texts = {
    expense: { title: t.wealth.budget, none: t.wealth.noBudget, set: t.wealth.setBudget },
    revenue: { title: t.wealth.revenue, none: t.wealth.noRevenue, set: t.wealth.setRevenue },
  };
  return (tag("div", { className: "grid gap-4 lg:grid-cols-2" },
    ["expense", "revenue"].map((kind) => {
      const { title, none, set } = texts[kind];
      const budget = find(kind);
      return (tag(Section, { key: kind, title: title, action: budget && tag(RowActions, { name: title, onEdit: () => setEdit(kind), onRemove: async () => { if (await confirmRemove(title))
            run(() => remove.mutateAsync({ id: budget.id }), t.common.removed); } }) },
        tag(Loaded, { of: [...queries, budgets], rows: 1 }, () => {
          if (!budget)
            return tag(Empty, { action: tag(Button, { icon: Plus, onClick: () => setEdit(kind) }, set) }, none);
          const actual = sum(all.filter((x) => x.kind === (kind === "expense" ? "expense" : "income") && monthStart(x.entry_date) === month));
          const rest = budget.amount_minor - actual;
          const over = kind === "expense" && rest < 0;
          const status = kind === "expense"
            ? over ? t.wealth.over(formatMoney(-rest, currency)) : t.wealth.left(formatMoney(rest, currency))
            : rest > 0 ? t.wealth.toGo(formatMoney(rest, currency)) : t.wealth.reached;
          return (tag(Fragment, null,
            tag("p", { className: "nums mb-3 text-xl" },
              formatMoney(actual, currency),
              " ",
              tag("span", { className: "text-muted" },
                "/ ",
                formatMoney(budget.amount_minor, currency))),
            tag(Progress, { value: (actual / budget.amount_minor) * 100, over: over, label: title }),
            tag("p", { className: cx("nums mt-3", over ? "text-danger" : "text-muted") }, status)));
        })));
    }),
    edit && (tag(FormDialog, { title: texts[edit].title, schema: schemas.amountOnly(currency), onClose: () => setEdit(null), defaults: { amount: find(edit) ? minorToInput(find(edit).amount_minor, currency) : "" }, fields: [{ name: "amount", label: `${t.wealth.amount}, ${currency}`, type: "money" }], save: (v) => save.mutateAsync({ kind: edit, month, currency, ...v }) }))));
}

export function Wealth() {
  const t = useT();
  const now = useToday();
  const { account } = useAccount();
  const [tab, setTab] = useTab(["overview", "entries", "plan", "savings"]);
  const { overview, entries, plan, savings } = t.wealth.tabs;
  const labels = { overview, entries, plan, savings };
  const [currency, setCurrency] = useState(account.currency);
  const [month, setMonth] = useState(monthStart(now));
  const [adding, setAdding] = useState(null);
  const monthly = tab === "overview" || tab === "entries" || tab === "plan";
  return (tag(Fragment, null,
    tag(PageHeader, { title: t.nav.wealth },
      tag(Button, { icon: Plus, onClick: () => setAdding("income") }, t.wealth.income),
      tag(Button, { variant: "primary", icon: Plus, onClick: () => setAdding("expense") }, t.wealth.expense)),
    tag(Tabs, { labels: labels, value: tab, onChange: setTab }),
    monthly && (tag("div", { className: "mb-5 flex flex-wrap items-center justify-between gap-3" },
      tag(MonthNav, { month: month, onChange: setMonth }),
      tag(Chips, { label: t.wealth.currency, options: CURRENCIES.map((c) => [c, c]), value: currency, onChange: setCurrency }))),
    tab === "overview" && tag(Fragment, null,
      tag(Overview, { currency: currency, month: month }),
      tag("p", { className: "mt-4 text-sm text-muted" }, t.wealth.currencyNote)),
    tab === "entries" && tag(Entries, { currency: currency, month: month }),
    tab === "plan" && tag(Plan, { currency: currency, month: month }),
    tab === "savings" && tag(Savings, { currency: currency }),
    adding && tag(EntryDialog, { key: adding, kind: adding, currency: currency, onClose: () => setAdding(null) })));
}
