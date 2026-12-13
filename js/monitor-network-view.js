import { readNetworkHistory } from "./monitor-traffic.js";

const byId = id => document.getElementById(id);
const number = new Intl.NumberFormat("fa-IR");
const time = new Intl.DateTimeFormat("fa-IR", {dateStyle:"short",timeStyle:"medium"});
const RESULT = {
  success:"موفق", "http-error":"خطای HTTP", "network-error":"خطای شبکه",
  timeout:"مهلت تمام شد", aborted:"لغو", opaque:"غیرقابل مشاهده",
};
const errors = new Set(["http-error","network-error","timeout"]);
const PAGE_SIZE = 60;

function formatBytes(value) {
  if (value == null) return "—";
  return value < 1024 ? number.format(value) + " بایت" : number.format(Math.round(value / 102.4) / 10) + " KiB";
}

function cell(value, ltr = false) {
  const td = document.createElement("td");
  if (ltr) {
    const text = document.createElement("bdi");
    text.dir = "ltr";
    text.textContent = value;
    td.append(text);
  } else td.textContent = value;
  return td;
}

export function bindNetworkView(activeView) {
  const rows = byId("monitor-traffic-rows");
  const search = byId("monitor-traffic-query");
  const service = byId("monitor-traffic-service");
  const result = byId("monitor-traffic-result");
  const empty = byId("monitor-traffic-empty");
  const more = byId("monitor-traffic-more");
  let entries = [];
  let count = PAGE_SIZE;
  let loading = false;
  let failed = false;

  function sum() {
    const durations = entries.filter(item => item.status && Number.isFinite(item.duration))
      .map(item => item.duration).sort((a,b) => a-b);
    const middle = Math.floor(durations.length / 2);
    const median = durations.length % 2 ? durations[middle] : (durations[middle - 1] + durations[middle]) / 2;
    byId("monitor-traffic-count").textContent = failed ? "—" : number.format(entries.length);
    byId("monitor-traffic-errors").textContent = failed ? "—" : number.format(entries.filter(item => errors.has(item.result)).length);
    byId("monitor-traffic-median").textContent = failed || !durations.length ? "—" : number.format(median) + " ms";
  }

  function render() {
    if (activeView() !== "traffic") return;
    const selected = service.value;
    const services = [...new Set(entries.map(item => item.service))].sort((a,b) => a.localeCompare(b,"fa"));
    if (services.join("|") !== Array.from(service.options).slice(1).map(option => option.value).join("|")) {
      service.replaceChildren(new Option("همهٔ سرویس‌ها",""), ...services.map(name => new Option(name,name)));
      if (services.includes(selected)) service.value = selected;
    }
    const query = search.value.trim().toLocaleLowerCase("fa");
    const visible = entries.filter(item => (!service.value || service.value === item.service) &&
      (!result.value || (result.value === "error" ? errors.has(item.result) : item.result === result.value)) &&
      (!query || `${item.origin} ${item.operation}`.toLocaleLowerCase("fa").includes(query)));
    rows.replaceChildren(...visible.slice(0,count).map(item => {
      const row = document.createElement("tr");
      const renderedResult = [item.status, RESULT[item.result],item.redirected ? "تغییر مسیر" : ""].filter(Boolean).join(" · ");
      const target = cell(item.origin,true);
      const operation = document.createElement("small");
      operation.textContent = item.operation;
      target.append(operation);
      const outcome = cell(renderedResult);
      outcome.dataset.result = item.result;
      row.append(cell(time.format(item.at)), cell(item.service), target, cell(item.method,true), outcome,
        cell(number.format(item.duration) + " ms"), cell(formatBytes(item.sent) + " / " + formatBytes(item.received)));
      return row;
    }));
    empty.hidden = !failed && visible.length > 0;
    empty.textContent = failed ? "تاریخچهٔ ترافیک خوانده نشد." :
      entries.length ? "درخواستی با این فیلترها پیدا نشد." : "درخواست ثبت‌شده‌ای در ۲۴ ساعت اخیر وجود ندارد.";
    more.hidden = visible.length <= count;
  }

  function refilter() {
    count = PAGE_SIZE;
    render();
  }
  search.addEventListener("input", refilter);
  service.addEventListener("change", refilter);
  result.addEventListener("change", refilter);
  more.addEventListener("click", () => { count += PAGE_SIZE; render(); });

  return {
    render,
    async refresh() {
      if (loading) return;
      loading = true;
      try { entries = await readNetworkHistory(); failed = false; }
      catch { failed = true; entries = []; }
      finally { loading = false; }
      sum();
      render();
    },
  };
}
