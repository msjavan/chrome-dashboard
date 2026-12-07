/*
 * تقویم شمسی صفحه کامل — از ابزارهای مشترک jalali.js استفاده میکند.
 */
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);

  let currentStart = null;
  let tasks = [];
  let meetings = [];

  function render() {
    if (!currentStart) return;
    const start = currentStart;
    const jalali = Jalali.toJalali(start);
    const monthName = Jalali.monthName(start);
    const length = Jalali.monthLength(start);

    $("#cal-title").textContent = `${monthName} ${Jalali.fa(jalali.jy)}`;
    const today = new Date();
    const todayJalali = Jalali.toJalali(today);
    const sameMonthAsToday =
      today.getFullYear() === start.getFullYear() &&
      today.getMonth() === start.getMonth() &&
      today.getDate() === start.getDate();
    $("#cal-subtitle").textContent = sameMonthAsToday
      ? "امروز"
      : `${Jalali.monthName(today)} ${Jalali.fa(todayJalali.jd)}`;

    const weekdays = $("#cal-weekdays");
    weekdays.replaceChildren();
    Jalali.weekdays.forEach((name) => {
      const cell = document.createElement("div");
      cell.className = "cal-weekday";
      cell.textContent = name;
      weekdays.append(cell);
    });

    const grid = $("#cal-grid");
    grid.replaceChildren();
    const blanks = (start.getDay() + 1) % 7;
    for (let i = 0; i < blanks; i += 1) {
      grid.append(Object.assign(document.createElement("div"), { className: "cal-day cal-blank" }));
    }

    const tasksByDate = new Map();
    tasks.forEach((task) => {
      if (!task.due) return;
      if (!tasksByDate.has(task.due)) tasksByDate.set(task.due, []);
      tasksByDate.get(task.due).push(task);
    });

    for (let day = 1; day <= length; day += 1) {
      const date = Jalali.addDays(start, day - 1);
      const cell = document.createElement("div");
      cell.className = "cal-day";
      if (dateKeyEquals(date, today)) cell.classList.add("cal-today");

      const number = document.createElement("div");
      number.className = "cal-day-number";
      number.textContent = Jalali.fa(day);
      cell.append(number);

      const dayTasks = tasksByDate.get(Jalali.dateKey(date)) || [];

      if (dayTasks.length) {
        const count = document.createElement("span");
        count.className = "cal-count";
        count.textContent = Jalali.fa(dayTasks.length);
        count.title = `${Jalali.fa(dayTasks.length)} تسک با این سررسید`;
        cell.append(count);
      }

      dayTasks.slice(0, 2).forEach((task) => {
        const pill = document.createElement("div");
        pill.className = "cal-task" + (task.done ? " done" : "");
        pill.textContent = task.title;
        pill.title = `${task.title}${task.project ? ` — ${task.project}` : ""}`;
        cell.append(pill);
      });
      if (dayTasks.length > 2) {
        const more = document.createElement("div");
        more.className = "cal-more";
        more.textContent = `+${Jalali.fa(dayTasks.length - 2)}`;
        cell.append(more);
      }

      const dayMeetings = meetings.filter(item => item.date === Jalali.dateKey(date));
      for (const meeting of dayMeetings) {
        const line = document.createElement("div");
        line.className = "cal-task";
        line.textContent = meeting.time + " · " + meeting.title;
        cell.append(line);
      }
      if (dayTasks.length || dayMeetings.length) {
        cell.classList.add("has-tasks");
        cell.tabIndex = 0;
        cell.addEventListener("click", () => showDayDetails(date, dayTasks, dayMeetings));
        cell.addEventListener("keydown", (event) => {
          if (event.key === "Enter") showDayDetails(date, dayTasks, dayMeetings);
        });
      }

      grid.append(cell);
    }
  }

  function dateKeyEquals(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }

  function showDayDetails(date, dayTasks, dayMeetings) {
    const details = $("#cal-day-details");
    const jalali = Jalali.toJalali(date);
    details.replaceChildren();
    const title = document.createElement("p");
    title.className = "scan-report-title";
    title.textContent = `${Jalali.monthName(date)} ${Jalali.fa(jalali.jd)}`;
    details.append(title);
    const list = document.createElement("ul");
    list.className = "cal-details-list";
    dayTasks.forEach((task) => {
      const li = document.createElement("li");
      li.textContent = `${task.done ? "✔ " : ""}${task.title}${
        task.project ? ` — پروژه ${task.project}` : ""
      }`;
      li.title = task.note || "";
      list.append(li);
    });
    for (const meeting of dayMeetings) {
      const li = document.createElement("li");
      li.textContent = [meeting.time, meeting.title, meeting.project].filter(Boolean).join(" · ");
      list.append(li);
    }
    details.append(list);
    details.hidden = false;
  }

  function goToday() {
    currentStart = Jalali.monthStartOf(new Date());
    render();
  }

  function shiftMonth(direction) {
    const anchor = Jalali.addDays(currentStart, 15);
    const jalali = Jalali.toJalali(anchor);
    let jy = jalali.jy;
    let jm = jalali.jm + direction;
    if (jm > 12) { jm = 1; jy += 1; }
    if (jm < 1) { jm = 12; jy -= 1; }
    const nextStart = Jalali.findMonthStart(jy, jm);
    if (nextStart) {
      currentStart = nextStart;
      render();
    }
  }

  async function init() {
    meetings = await Store.get("meetings", []);
    tasks = await Store.get("tasks", []);
    if (window.self !== window.top) {
      // داخل پنجره صفحه اصلی نمایش داده میشود؛ حالت فشرده و بدون کنترلهای پنجره
      document.body.classList.add("embedded");
      $("#cal-close").hidden = true;
      $("#cal-max").hidden = true;
    } else {
      $("#cal-max").addEventListener("click", () => {
        const full = !document.body.classList.contains("cal-full");
        document.body.classList.toggle("cal-full", full);
        $("#cal-max").setAttribute("aria-pressed", String(full));
      });
    }
    $("#cal-prev").addEventListener("click", () => shiftMonth(-1));
    $("#cal-next").addEventListener("click", () => shiftMonth(1));
    $("#cal-today").addEventListener("click", goToday);
    $("#cal-close").addEventListener("click", () => window.close());
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") window.close();
    });
    goToday();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
