import { collectWorkEvents } from "./work-report-history.js";

const dayMs = 86400000;
const tehran = new Intl.DateTimeFormat("en-CA", {timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit"});
const persianDay = new Intl.DateTimeFormat("en-u-ca-persian", {timeZone: "UTC", day: "numeric"});
const displayDay = new Intl.DateTimeFormat("fa-IR", {timeZone: "UTC", dateStyle: "full"});
const displayMonth = new Intl.DateTimeFormat("fa-IR", {timeZone: "UTC", month: "long", year: "numeric"});
const clock = new Intl.DateTimeFormat("fa-IR", {timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit"});
const count = new Intl.NumberFormat("fa-IR");
const labels = {
  created: "مسئلهٔ جدید", completed: "مسئلهٔ انجام‌شده", reopened: "بازگشایی مسئله", updated: "به‌روزرسانی مسئله",
  document: "انتقال سند کارتابل", scan: "اسکن پروژه", goal: "ثبت یا به‌روزرسانی هدف", meeting: "ثبت جلسه",
};

function civilDay(timestamp) {
  const parts = Object.fromEntries(tehran.formatToParts(timestamp).map(({type, value}) => [type, value]));
  return Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day));
}

function reportPeriod(anchor, grain) {
  if (grain === "week") {
    const from = anchor - ((new Date(anchor).getUTCDay() + 1) % 7) * dayMs;
    return {from, until: from + 7 * dayMs};
  }
  if (grain === "month") {
    const from = anchor - (Number(persianDay.format(anchor)) - 1) * dayMs;
    let until = from + 29 * dayMs;
    while (Number(persianDay.format(until)) !== 1) until += dayMs;
    return {from, until};
  }
  return {from: anchor, until: anchor + dayMs};
}

function periodEvents(events, period) {
  return events.filter(event => {
    if (!Number.isFinite(event.at)) return false;
    const day = civilDay(event.at);
    return period.from <= day && day < period.until;
  }).sort((a, b) => b.at - a.at);
}

function summarize(events) {
  const transitions = new Map();
  const created = events.filter(event => event.kind === "created");
  const reopened = events.filter(event => event.kind === "reopened");
  for (const event of events) {
    if ((event.kind === "completed" || event.kind === "reopened") && !transitions.has(event.taskId)) {
      transitions.set(event.taskId, event);
    }
  }
  const completed = [...transitions.values()].filter(event => event.kind === "completed");
  return {
    created, reopened, completed,
    priorityCompleted: completed.filter(event => event.urgent).length,
    days: new Set(events.map(event => civilDay(event.at))).size,
    projects: new Set(events.map(event => event.project).filter(Boolean)).size,
    other: events.filter(event => !["created", "completed", "reopened"].includes(event.kind)).length,
  };
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function recommendation(kind, summary) {
  const {created, completed, reopened, projects, priorityCompleted} = summary;
  if (kind === "tactical") {
    const next = created.find(event => event.urgent && !completed.some(done => done.taskId === event.taskId));
    if (next) return {text: "برای «" + next.title + "» یک گام کوچک با خروجی مشخص بنویسید و ابتدا همان گام را انجام دهید.", event: next};
    if (reopened.length) return {text: "برای اولین مسئلهٔ بازگشایی‌شده، شرط انجام و یک نمونهٔ خروجی قابل‌قبول را ثبت کنید.", event: reopened[0]};
    return {text: "در شروع نوبت بعدی، یک مسئلهٔ اولویت‌دار و خروجی قابل بررسی آن را مشخص کنید."};
  }
  if (kind === "strategic") {
    const linked = completed.find(event => event.goalId);
    if (linked) return {text: "خروجی یکی از مسائل انجام‌شده را با شاخص هدف مقایسه کنید و اثر قابل اندازه‌گیری را ثبت کنید.", event: linked};
    if (projects > 2 && !priorityCompleted) return {text: "فعالیت میان چند پروژه پخش شده است. برای دورهٔ بعد یک پروژه را بر اساس اثر بر هدف اصلی در اولویت بگذارید."};
    return {text: "یکی از مسائل مهم این دوره را به یک هدف قابل اندازه‌گیری وصل کنید تا در مرور بعدی اثر کار روشن باشد.", event: completed[0]};
  }
  if (reopened.length) return {text: "دلیل بازگشایی یک مسئله را ثبت کنید و با مسئول آن دربارهٔ معیار تحویل توافق کنید.", event: reopened[0]};
  if (created.length > completed.length) return {text: "ورودی مسائل از تعداد مسائل انجام‌شده بیشتر بوده است. در مرور بعدی موارد تکراری را ادغام و برای مسائل مهم مسئول مشخص کنید."};
  return {text: "در مرور بعدی، مسئول و گام بعدی مسائل باز را بررسی کنید و نتیجهٔ موارد انجام‌شده را به افراد مرتبط اطلاع دهید."};
}

export function bindWorkReport({read, available, follow}) {
  const dialog = document.getElementById("work-report");
  const grain = document.getElementById("work-report-grain");
  const periodLabel = document.getElementById("work-report-period");
  const details = document.getElementById("work-report-events");
  const advice = document.getElementById("work-report-advice");
  const adviceButtons = [...dialog.querySelectorAll("[data-work-advice]")];
  let anchor;
  let data;
  let revision = 0;
  let selectedAdvice = "";

  function links(event) {
    const group = element("div", "", "work-report-links");
    const targets = [
      ["task", event.taskId, "مسئله"],
      ["project", event.project, event.project],
      ["goal", event.goalId, "هدف OKR"],
      ["meeting", event.meetingDate, "تقویم"],
    ];
    for (const [kind, id, label] of targets) {
      if (!id || !available(kind, id)) continue;
      const button = element("button", label, "link-btn");
      button.type = "button";
      button.addEventListener("click", () => {
        dialog.close();
        follow(kind, id);
      });
      group.append(button);
    }
    return group;
  }

  function showAdvice(summary) {
    for (const button of adviceButtons) button.setAttribute("aria-pressed", String(button.dataset.workAdvice === selectedAdvice));
    advice.hidden = !selectedAdvice;
    if (!selectedAdvice) return;
    const button = adviceButtons.find(item => item.dataset.workAdvice === selectedAdvice);
    const tip = recommendation(selectedAdvice, summary);
    advice.replaceChildren(element("h3", button.getAttribute("aria-label")), element("p", tip.text));
    if (tip.event) advice.append(links(tip.event));
  }

  function render() {
    if (!data) return;
    const period = reportPeriod(anchor, grain.value);
    const today = civilDay(Date.now());
    periodLabel.textContent = grain.value === "month" ? displayMonth.format(period.from)
      : grain.value === "week" ? displayDay.format(period.from) + " تا " + displayDay.format(period.until - dayMs)
      : displayDay.format(period.from);
    dialog.querySelector("[data-work-step='1']").disabled = period.until > today;

    const events = periodEvents(data, period);
    const summary = summarize(events);
    const previous = reportPeriod(period.from - dayMs, grain.value);
    const duration = Math.min(period.until, today + dayMs) - period.from;
    const priorEvents = periodEvents(data, {...previous, until: Math.min(previous.until, previous.from + duration)});
    const prior = summarize(priorEvents);
    const metrics = [
      [summary.completed.length, "مسئلهٔ انجام‌شده"],
      [summary.priorityCompleted, "فوری یا مهمِ انجام‌شده"],
      [summary.created.length, "مسئلهٔ جدید"],
      [summary.other, "سایر فعالیت‌های کاری"],
    ];
    dialog.querySelector(".work-report-metrics").replaceChildren(...metrics.map(([value, label]) => {
      const metric = element("div");
      metric.append(element("dt", label), element("dd", count.format(value)));
      return metric;
    }));
    const insight = dialog.querySelector(".work-report-insight");
    const difference = summary.completed.length - prior.completed.length;
    const assisted = summary.created.filter(event => event.assisted).length;
    insight.textContent = !events.length ? "فعالیت کاری ثبت‌شده‌ای در این بازه وجود ندارد."
      : [
        summary.priorityCompleted ? count.format(summary.priorityCompleted) + " مسئلهٔ اولویت‌دار در این بازه به نتیجه رسید." :
          summary.completed.length ? "در این بازه مسئله انجام شد و پایان مسئلهٔ فوری یا مهم ثبت نشد." :
            "در این بازه فعالیت ثبت شده و پایان مسئله‌ای ثبت نشده است.",
        priorEvents.length && difference ? count.format(Math.abs(difference)) + " مسئله " + (difference > 0 ? "بیشتر" : "کمتر") + " از بازهٔ قبل انجام شد."
          : prior.completed.length ? "تعداد مسائل انجام‌شده برابر بازهٔ قبل بود." : "",
        summary.reopened.length ? count.format(summary.reopened.length) + " بار بازگشایی ثبت شد." : "",
        assisted ? count.format(assisted) + " مسئلهٔ جدید از کارتابل یا دستیار آمده است." : "",
        grain.value !== "day" ? "فعالیت در " + count.format(summary.days) + " روز ثبت شد." : "",
      ].filter(Boolean).join(" ");
    adviceButtons.forEach(button => { button.disabled = !events.length; });
    if (!events.length) selectedAdvice = "";
    showAdvice(summary);

    const groups = new Map();
    for (const event of events) {
      const day = civilDay(event.at);
      if (!groups.has(day)) groups.set(day, []);
      groups.get(day).push(event);
    }
    details.replaceChildren(...[...groups].map(([day, entries], index) => {
      const group = element("details", "", "work-report-day");
      group.open = grain.value === "day" || index === 0;
      const list = element("ul", "", "work-report-timeline");
      for (const event of entries) {
        const row = element("li");
        const info = element("div");
        info.append(element("strong", event.title || labels[event.kind]), element("small",
          [labels[event.kind], event.kind === "created" && event.assisted ? "کارتابل یا دستیار" : "", clock.format(event.at)].filter(Boolean).join(" · ")));
        row.append(info, links(event));
        list.append(row);
      }
      group.append(element("summary", displayDay.format(day) + " · " + count.format(entries.length) + " فعالیت"), list);
      return group;
    }));
  }

  async function reload() {
    const request = ++revision;
    const {records, tasks, activity} = await read();
    if (revision !== request || !dialog.open) return;
    data = collectWorkEvents(records, tasks, activity);
    render();
  }

  document.getElementById("cbi-work-report").addEventListener("click", () => {
    anchor = civilDay(Date.now());
    selectedAdvice = "";
    dialog.showModal();
    void reload().catch(() => { dialog.querySelector(".work-report-insight").textContent = "خواندن داده‌های گزارش انجام نشد."; });
  });
  dialog.querySelector("[data-work-close]").addEventListener("click", () => dialog.close());
  grain.addEventListener("change", render);
  for (const button of dialog.querySelectorAll("[data-work-step]")) {
    button.addEventListener("click", () => {
      const step = Number(button.dataset.workStep);
      const period = reportPeriod(anchor, grain.value);
      anchor = step < 0 ? period.from - dayMs : step > 0 ? period.until : civilDay(Date.now());
      render();
    });
  }
  for (const button of adviceButtons) {
    button.addEventListener("click", () => {
      selectedAdvice = selectedAdvice === button.dataset.workAdvice ? "" : button.dataset.workAdvice;
      showAdvice(summarize(periodEvents(data, reportPeriod(anchor, grain.value))));
    });
  }
  globalThis.chrome?.storage?.onChanged?.addListener((changes, area) => {
    if (area === "local" && dialog.open && (changes.workReportEvents || changes.tasks)) void reload().catch(() => {});
  });
}
