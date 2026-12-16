import { tag, Fragment } from "../../core/dom.js";
import { PageHeader, Tabs, useTab } from "../../ui/kit.js";
import { useT } from "../../i18n/index.js";
import { Cards } from "./cards.js";
import { Quiz } from "./quiz.js";
import { Scan } from "./scan.js";
import { Words } from "./words.js";

export function LindMind() {
  const t = useT();
  const [tab, setTab] = useTab(["words", "scan", "cards", "quiz"]);
  return (tag(Fragment, null,
    tag(PageHeader, { title: t.nav.lindmind }),
    tag(Tabs, { labels: t.lindmind.tabs, value: tab, onChange: setTab }),
    tab === "words" && tag(Words, null),
    tab === "scan" && tag(Scan, null),
    tab === "cards" && tag(Cards, null),
    tab === "quiz" && tag(Quiz, null)));
}
