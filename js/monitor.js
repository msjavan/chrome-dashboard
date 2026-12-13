import { isExternalShortcut, shortcutHistory } from "./shortcut-health.js";
import { monitorBuckets, monitorCutoff, recentMonitorSamples } from "./monitor-window.js";
import { monitoredFetch } from "./monitor-traffic.js";
import { bindNetworkView } from "./monitor-network-view.js";
import { bindHostSecurityView } from "./host-security.js";

const STORAGE_KEY = "nocSocMonitor";
const LOCK = "addon-noc-soc";
const SEVERITY = {critical:"بحرانی", high:"بالا", medium:"متوسط", low:"پایین"};
const STATUS = {open:"باز", review:"در بررسی", resolved:"بسته"};
const MAX_ALERTS = 500;
const MAX_FILE_BYTES = 1024 * 1024;
const SLOW_OPENCODE_MS = 1500;
const IMPAIRED = ["offline", "limited", "slow"];
const clock = new Intl.DateTimeFormat("fa-IR", {dateStyle:"short", timeStyle:"short"});
const numbers = new Intl.NumberFormat("fa-IR");
const byId = id => document.getElementById(id);
const stamp = value => value ? clock.format(value) : "—";
const SHORTCUT_STATUS = {
  up:{label:"پاسخ دریافت شد", tone:"online"},
  down:{label:"پاسخ دریافت نشد", tone:"offline"},
  pending:{label:"در حال بررسی…", tone:"checking"},
  unknown:{label:"هنوز بررسی نشده", tone:"idle"},
};

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

const HEATMAP_LABEL = {idle:"بدون نمونه", online:"سالم", limited:"محدود", slow:"کند", offline:"مختل"};

function makeHeatmap() {
  const track = element("div","","monitor-heatmap");
  track.setAttribute("role","img");
  return track;
}

function paintHeatmap(track, samples) {
  const buckets = monitorBuckets(samples);
  const count = buckets.reduce((total,bucket) => total + bucket.count,0);
  const impaired = buckets.filter(bucket => IMPAIRED.includes(bucket.state)).length;
  track.setAttribute("aria-label", `۲۴ ساعت گذشته، ${numbers.format(count)} بررسی، ${numbers.format(impaired)} ساعت با اختلال یا محدودیت`);
  track.replaceChildren(...buckets.map(bucket => {
    const mark = element("span");
    mark.dataset.state = bucket.state;
    mark.title = `${stamp(bucket.from)} تا ${stamp(bucket.to)} · ${HEATMAP_LABEL[bucket.state]} · ${numbers.format(bucket.count)} بررسی`;
    mark.setAttribute("aria-hidden","true");
    return mark;
  }));
}

function retainMonitorData(current, now = Date.now()) {
  const cutoff = monitorCutoff(now);
  let changed = false;
  current.health ||= {};
  for (const [id, readings] of Object.entries(current.health)) {
    const recent = recentMonitorSamples(readings, now);
    if (recent.length === readings.length) continue;
    if (recent.length) current.health[id] = recent;
    else delete current.health[id];
    changed = true;
  }
  const before = current.incidents.length;
  current.incidents = current.incidents.filter(item => {
    const recent = item.timeline.filter(event => event.time >= cutoff);
    if (recent.length !== item.timeline.length) {
      item.timeline = recent;
      changed = true;
    }
    return item.time >= cutoff || recent.length > 0;
  });
  if (current.importedAt && current.importedAt < cutoff) {
    current.importedAt = 0;
    changed = true;
  }
  return changed || current.incidents.length !== before;
}

function storeHealth(current, service) {
  if (service.state === "checking" || service.state === "idle") return false;
  const rows = current.health[service.id] ||= [];
  const previous = rows.at(-1);
  if (previous?.state === service.state && previous.label === service.label &&
      Math.abs(service.time - previous.at) < 1000) return false;
  rows.push({state:service.state, label:service.label, at:service.time});
  return true;
}

function localFeedUrl(value) {
  if (!value) return "";
  const url = new URL(value);
  if (url.protocol !== "http:" || !["localhost", "127.0.0.1"].includes(url.hostname) ||
      url.username || url.password || url.hash) throw new Error("نشانی باید HTTP روی localhost یا 127.0.0.1 باشد.");
  return url.href;
}

export function parseSocAlerts(text, now = Date.now()) {
  if (new TextEncoder().encode(text).length > MAX_FILE_BYTES) throw new Error("حجم داده از یک مگابایت بیشتر است.");
  let payload;
  try { payload = JSON.parse(text.replace(/^\uFEFF/, "")); }
  catch { throw new Error("دادهٔ هشدارها JSON معتبر نیست."); }
  const alerts = Array.isArray(payload) ? payload : payload?.alerts;
  if (!Array.isArray(alerts) || alerts.length > MAX_ALERTS) {
    throw new Error("داده باید فهرستی با حداکثر ۵۰۰ هشدار باشد.");
  }
  return alerts.map((alert, index) => {
    const source = typeof alert?.source === "string" ? alert.source.trim() : "";
    const foreignId = typeof alert?.id === "string" ? alert.id.trim() : "";
    const title = typeof alert?.title === "string" ? alert.title.trim() : "";
    const severity = alert?.severity;
    const time = alert?.time == null ? now :
      typeof alert.time === "number" ? alert.time :
        typeof alert.time === "string" ? Date.parse(alert.time) : NaN;
    if (!source || !foreignId || !title || source.length > 100 || foreignId.length > 160 ||
        title.length > 200 || !Object.hasOwn(SEVERITY, severity) || !Number.isFinite(new Date(time).getTime())) {
      throw new Error(`شناسه، عنوان، منبع، شدت یا زمان هشدار ${numbers.format(index + 1)} معتبر نیست.`);
    }
    return {
      id:"soc:" + JSON.stringify([source, foreignId]), kind:"soc", source, title, severity,
      detail:typeof alert.detail === "string" ? alert.detail.slice(0, 4000) : "",
      time, status:"open", timeline:[{time, text:"ثبت هشدار از " + source}],
    };
  });
}

function appendHistory(incident, text, time = Date.now()) {
  incident.timeline.push({time, text});
}

function incidentTitle(service) {
  const action = {offline:"اختلال اتصال به ", limited:"محدودیت سرویس ", slow:"افزایش زمان پاسخ "};
  return action[service.state] + service.name;
}

function syncNoc(records, samples) {
  let changed = false;
  for (const service of samples) {
    const related = records.filter(item => item.kind === "noc" && item.serviceId === service.id);
    const latest = related.at(-1);
    const active = related.find(item => item.status !== "resolved");
    if (latest && service.state === "online" && latest.observed !== "online") {
      latest.observed = "online";
      changed = true;
    }
    if (active && service.state === "online") {
      active.status = "resolved";
      active.observed = "online";
      appendHistory(active, "اتصال برقرار شد.", service.time);
      changed = true;
    } else if (active && IMPAIRED.includes(service.state) && active.observed !== service.state) {
      active.detail = service.label;
      active.observed = service.state;
      active.severity = service.state === "offline" ? "high" : "medium";
      appendHistory(active, service.label, service.time);
      changed = true;
    } else if (!active && IMPAIRED.includes(service.state) && latest?.observed !== service.state) {
      records.push({
        id: "noc:" + crypto.randomUUID(), kind:"noc", serviceId:service.id, source:service.name,
        title: incidentTitle(service),
        detail:service.label, severity:service.state === "offline" ? "high" : "medium",
        time:service.time, status:"open", observed:service.state, timeline:[{time:service.time, text:service.label}],
      });
      changed = true;
    }
  }
  return changed;
}

function shortcutStatus(node, state) {
  const status = Object.hasOwn(SHORTCUT_STATUS, state) ? SHORTCUT_STATUS[state] : SHORTCUT_STATUS.unknown;
  node.textContent = status.label;
  node.dataset.state = status.tone;
}

function makeShortcutHistoryRow() {
  const details = element("details","","monitor-shortcut");
  const summary = element("summary");
  const title = element("bdi","","monitor-shortcut-title");
  const state = element("span","","monitor-service-state");
  const time = element("time","","monitor-shortcut-time");
  const heatmap = makeHeatmap();
  summary.append(title, state, time, heatmap);
  const history = element("ol","","monitor-shortcut-readings");
  const empty = element("p","هنوز نتیجه‌ای برای این سرویس ثبت نشده است.","muted small");
  details.append(summary, history, empty);
  let samples = [];
  let displayed;
  function renderReadings() {
    if (!details.open || samples === displayed) return;
    const scrollTop = history.scrollTop;
    history.replaceChildren(...Array.from(samples).reverse().map(sample => {
      const row = element("li");
      const date = element("time", stamp(sample.at));
      date.dateTime = new Date(sample.at).toISOString();
      const result = element("span","","monitor-service-state");
      shortcutStatus(result, sample.state);
      row.append(date,result);
      return row;
    }));
    history.scrollTop = scrollTop;
    empty.hidden = samples.length > 0;
    history.hidden = !samples.length;
    displayed = samples;
  }
  details.addEventListener("toggle", renderReadings);
  return {
    details,
    update(shortcut, entry) {
      title.textContent = shortcut.title || new URL(shortcut.url).hostname;
      shortcutStatus(state, entry?.state);
      time.textContent = stamp(entry?.at);
      if (entry?.at) time.dateTime = new Date(entry.at).toISOString();
      else time.removeAttribute("datetime");
      samples = shortcutHistory(entry);
      paintHeatmap(heatmap, samples);
      renderReadings();
    },
  };
}

export function bindNocSocPanel({store, checkServices, createTask, openTask, getShortcuts, getShortcutHealth}) {
  const panel = byId("monitor-panel");
  const opener = byId("open-monitor-panel");
  const queue = byId("monitor-queue");
  const details = byId("monitor-detail");
  const refresh = byId("monitor-refresh");
  const feedback = byId("monitor-feedback");
  const feedForm = byId("monitor-feed-form");
  const feedInput = byId("monitor-feed-url");
  const fileInput = byId("monitor-import");
  const shortcutContainer = byId("monitor-shortcut-history");
  const shortcutEmpty = element("p","برای دیدن تاریخچه، یک میانبر وب در Quick Launch اضافه کنید.","muted small");
  let shortcutRows = new Map();
  const samples = new Map();
  const sources = [
    {id:"opencode", name:"OpenCode", button:byId("status-pill"), label:byId("status-text"), prefix:"OpenCode · "},
    {id:"borna", name:"پورتال برنا", button:byId("borna-status"), label:byId("borna-state"), prefix:"برنا · "},
    {id:"market", name:"ChatOne", button:byId("market-status"), label:byId("market-state"), prefix:"اتصال چت وان · "},
  ];
  let data = {incidents:[], feedUrl:"", importedAt:0, health:{}};
  let selected = "";
  let view = "overview";
  const network = bindNetworkView(() => panel.open ? view : "");
  const hostSecurity = bindHostSecurityView();
  let feedHealth = null;
  let refreshing = false;
  let mutating = false;
  let interval;
  let networkInterval;

  async function update(change) {
    return navigator.locks.request(LOCK, async () => {
      const current = await store.get(STORAGE_KEY, {incidents:[], feedUrl:"", importedAt:0, health:{}});
      const expired = retainMonitorData(current);
      if (await change(current) || expired) await store.set(STORAGE_KEY, current);
      data = current;
      render();
    });
  }

  function readHealth(source) {
    let state = source.button.hidden ? "idle" :
      ["limited","offline","checking","online"].find(value => source.button.classList.contains(value)) || "idle";
    let label = source.button.hidden ? "پایش غیرفعال است" :
      source.label.textContent.replace(source.prefix, "") || "در انتظار بررسی";
    const latency = source.id === "opencode" && state === "online" ? Number(source.button.dataset.latency) : NaN;
    if (Number.isFinite(latency)) {
      if (latency > SLOW_OPENCODE_MS) { state = "slow"; label = "زمان پاسخ بالاست"; }
      label += ` · ${numbers.format(latency)} میلی‌ثانیه`;
    }
    const prior = samples.get(source.id);
    if (prior?.state === state && prior.label === label) return false;
    samples.set(source.id, {...source, state, label, time:Date.now()});
    return true;
  }

  async function sampleHealth() {
    const changed = sources.filter(readHealth).map(source => samples.get(source.id));
    if (!changed.length) return;
    try {
      await update(current => {
        const recorded = changed.map(service => storeHealth(current, service)).some(Boolean);
        return syncNoc(current.incidents, changed) || recorded;
      });
    }
    catch { feedback.textContent = "ثبت وضعیت سرویس‌ها انجام نشد."; }
  }

  function renderedHealth() {
    const health = [...samples.values()];
    const prior = data.health["soc-feed"]?.at(-1);
    health.push({id:"soc-feed",name:"منبع هشدارهای SOC", ...(feedHealth || (data.feedUrl && prior
      ? {state:prior.state,label:prior.label,time:prior.at} : data.feedUrl
      ? {state:"idle", label:"در انتظار بازخوانی"}
      : data.importedAt
        ? {state:"idle", label:"آخرین ورود از فایل", time:data.importedAt}
        : {state:"idle", label:"منبع متصل نیست"}))});
    return health;
  }

  function renderHealth(health) {
    byId("monitor-connections").replaceChildren(...health.map(service => {
      const row = element("div");
      const name = element("dt", service.name);
      const result = element("dd", service.label, "monitor-service-state");
      result.dataset.state = service.state;
      const readings = recentMonitorSamples(data.health[service.id] || []);
      const time = element("dd", stamp(readings.at(-1)?.at), "monitor-service-time");
      const history = element("dd","","monitor-readings");
      const track = makeHeatmap();
      paintHeatmap(track, readings);
      history.append(track);
      row.append(name, result, time, history);
      return row;
    }));
  }

  function renderShortcutHistory() {
    if (!panel.open || view !== "health") return;
    const current = getShortcutHealth();
    const rows = new Map();
    for (const shortcut of getShortcuts()) {
      if (!isExternalShortcut(shortcut) || rows.has(shortcut.url)) continue;
      const row = shortcutRows.get(shortcut.url) || makeShortcutHistoryRow();
      row.update(shortcut, current[shortcut.url]);
      rows.set(shortcut.url,row);
    }
    const children = rows.size ? Array.from(rows.values(), row => row.details) : [shortcutEmpty];
    if (shortcutContainer.children.length !== children.length ||
        children.some((child,index) => child !== shortcutContainer.children[index])) {
      const focused = document.activeElement;
      shortcutContainer.replaceChildren(...children);
      if (shortcutContainer.contains(focused)) focused.focus({preventScroll:true});
    }
    shortcutRows = rows;
  }

  function filterQueue() {
    const query = byId("monitor-query").value.trim().toLocaleLowerCase("fa");
    const severity = byId("monitor-severity").value;
    const status = byId("monitor-status").value;
    const category = byId("monitor-category").value;
    return data.incidents.filter(item => (!category || item.kind === category) &&
      (!severity || item.severity === severity) && (!status || item.status === status) &&
      (!query || [item.title,item.source,item.detail].join(" ").toLocaleLowerCase("fa").includes(query)))
      .sort((a,b) => (a.status === "resolved") - (b.status === "resolved") || b.time - a.time);
  }

  function pill(text, tone) {
    const span = element("span", text, "monitor-pill");
    span.dataset.tone = tone;
    return span;
  }

  function renderQueue(incidents) {
    const focused = document.activeElement?.dataset.incident;
    queue.replaceChildren(...incidents.map(item => {
      const row = element("tr");
      row.classList.toggle("monitor-row-selected", item.id === selected);
      const title = element("button", item.title, "monitor-incident-button");
      title.type = "button";
      title.dataset.incident = item.id;
      title.setAttribute("aria-pressed", String(item.id === selected));
      title.addEventListener("click", () => { selected = item.id; render(); });
      for (const content of [
        title, element("bdi", item.kind.toUpperCase() + " · " + item.source),
        pill(SEVERITY[item.severity],item.severity), element("time",stamp(item.time)),
        pill(STATUS[item.status],item.status),
      ]) {
        const cell = element("td");
        cell.append(content);
        row.append(cell);
      }
      return row;
    }));
    if (focused) [...queue.querySelectorAll("button")].find(button => button.dataset.incident === focused)?.focus({preventScroll:true});
    const empty = byId("monitor-empty");
    empty.hidden = incidents.length > 0;
    empty.textContent = byId("monitor-category").value === "soc" && !data.incidents.some(item => item.kind === "soc")
      ? "برای دیدن هشدارها، فایل JSON وارد کنید یا نشانی جمع‌آورندهٔ محلی را ثبت کنید."
      : "رخدادی برای این نما و فیلترها وجود ندارد.";
  }

  function renderDetails(item) {
    const focused = details.contains(document.activeElement) && document.activeElement.dataset.action;
    details.replaceChildren();
    if (!item) {
      details.append(element("p","برای دیدن جزئیات، یک رخداد را انتخاب کنید.","muted"));
      return;
    }
    const title = element("h4", item.title);
    const info = element("p", item.detail || item.source, "monitor-detail-text");
    const history = element("ol","","monitor-timeline");
    for (const event of item.timeline) {
      const row = element("li");
      row.append(element("span",event.text), element("time",stamp(event.time)));
      history.append(row);
    }
    const actions = element("div","","monitor-actions");
    const status = element("select");
    status.dataset.action = "status";
    status.setAttribute("aria-label","وضعیت رخداد");
    for (const [value,name] of Object.entries(STATUS)) status.add(new Option(name,value));
    status.value = item.status;
    status.disabled = mutating;
    status.addEventListener("change", () => changeStatus(item.id, status.value));
    const task = element("button", item.taskId ? "باز کردن مسئله" : "ایجاد مسئله","primary-btn");
    task.type = "button";
    task.dataset.action = "task";
    task.disabled = mutating;
    task.addEventListener("click", () => {
      if (item.taskId) {
        if (!openTask(item.taskId, () => panel.close())) feedback.textContent = "مسئلهٔ پیوندخورده دیگر در فهرست موارد نیست.";
      }
      else linkTask(item.id);
    });
    const statusText = element("span","وضعیت");
    const label = element("label","","monitor-status-label");
    label.append(statusText,status);
    actions.append(task,label);
    details.append(title,info,history,actions);
    if (focused) details.querySelector(`[data-action="${focused}"]`)?.focus({preventScroll:true});
  }

  function render() {
    if (!panel.open) return;
    if (view === "overview") {
      const health = renderedHealth();
      byId("monitor-healthy").textContent = numbers.format(health.filter(item => item.state === "online").length);
      byId("monitor-impaired").textContent = numbers.format(health.filter(item => IMPAIRED.includes(item.state)).length);
      byId("monitor-alerts").textContent = numbers.format(data.incidents.filter(item => item.kind === "soc" && item.status !== "resolved").length);
      byId("monitor-open").textContent = numbers.format(data.incidents.filter(item => item.status !== "resolved").length);
      const recent = [...data.incidents].sort((a,b) => b.time - a.time).slice(0,4);
      const summary = byId("monitor-recent-incidents");
      const focus = document.activeElement?.dataset.recent;
      summary.replaceChildren(...(recent.length ? recent.map(item => {
        const row = element("li");
        const button = element("button",item.title,"monitor-incident-button");
        button.type = "button";
        button.dataset.recent = item.id;
        button.addEventListener("click", () => {
          for (const id of ["monitor-query","monitor-category","monitor-severity","monitor-status"]) byId(id).value = "";
          selected = item.id;
          setView("incidents", true);
        });
        row.append(button,pill(STATUS[item.status],item.status));
        return row;
      }) : [element("li","در ۲۴ ساعت اخیر رخدادی ثبت نشده است.","muted")]));
      if (focus) [...summary.querySelectorAll("button")].find(button => button.dataset.recent === focus)?.focus({preventScroll:true});
    } else if (view === "health") {
      renderHealth(renderedHealth());
      renderShortcutHistory();
    } else if (view === "incidents") {
      const incidents = filterQueue();
      if (!incidents.some(item => item.id === selected)) selected = incidents[0]?.id || "";
      renderQueue(incidents);
      renderDetails(incidents.find(item => item.id === selected));
      byId("monitor-feed-status").textContent = feedHealth
        ? feedHealth.label + (feedHealth.time ? ` · ${stamp(feedHealth.time)}` : "")
        : data.importedAt ? `آخرین ورود فایل، ${stamp(data.importedAt)}` : "";
    } else network.render();
  }

  function setView(next, focus = false) {
    view = next;
    for (const tab of byId("monitor-views").querySelectorAll("button")) {
      const active = tab.dataset.view === view;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
      byId(tab.getAttribute("aria-controls")).hidden = !active;
      if (active && focus) tab.focus();
    }
    render();
    if (view === "overview" || view === "traffic") network.refresh();
  }

  async function changeIncident(id, change, errorMessage) {
    if (mutating) return;
    mutating = true;
    render();
    try {
      await update(async current => {
        const incident = current.incidents.find(item => item.id === id);
        return incident ? change(incident) : false;
      });
    } catch { feedback.textContent = errorMessage; }
    finally { mutating = false; render(); }
  }

  function changeStatus(id, status) {
    return changeIncident(id, item => {
      if (item.status === status) return false;
      item.status = status;
      appendHistory(item, "وضعیت به «" + STATUS[status] + "» تغییر کرد.");
      return true;
    }, "تغییر وضعیت ذخیره نشد.");
  }

  function linkTask(id) {
    return changeIncident(id, async item => {
      if (item.taskId) return false;
      item.taskId = await createTask(item);
      appendHistory(item, "مسئلهٔ پیگیری ایجاد شد.");
      feedback.textContent = "رخداد به مسئله پیوند خورد.";
      return true;
    }, "ایجاد یا ثبت پیوند مسئله انجام نشد.");
  }

  async function receive(alerts, fromFile = false) {
    let count = 0;
    await update(current => {
      const known = new Set(current.incidents.map(item => item.id));
      const cutoff = monitorCutoff();
      for (const alert of alerts) {
        if (alert.time < cutoff || known.has(alert.id)) continue;
        known.add(alert.id);
        current.incidents.push(alert);
        count++;
      }
      if (fromFile) current.importedAt = Date.now();
      return fromFile || count > 0;
    });
    return count;
  }

  async function checkFeed(url) {
    if (!url) return;
    feedHealth = {state:"checking",label:"در حال دریافت هشدارها…"};
    render();
    try {
      const res = await monitoredFetch("SOC", "دریافت هشدارها", localFeedUrl(url), {credentials:"omit", redirect:"error", cache:"no-store", signal:AbortSignal.timeout(10000)});
      if (!res.ok) throw new Error("پاسخ جمع‌آورنده موفق نبود.");
      const count = await receive(parseSocAlerts(await res.text()));
      feedHealth = {state:"online",label:`متصل · ${numbers.format(count)} هشدار جدید`,time:Date.now()};
    } catch {
      feedHealth = {state:"offline",label:"دریافت هشدار از جمع‌آورنده ناموفق بود.",time:Date.now()};
    }
    try {
      const service = {id:"soc-feed", name:"جمع‌آورندهٔ SOC", ...feedHealth};
      await update(current => {
        const saved = storeHealth(current, service);
        return syncNoc(current.incidents, [service]) || saved;
      });
    } catch { feedback.textContent = "ثبت وضعیت جمع‌آورنده انجام نشد."; }
  }

  async function refreshPanel() {
    if (view === "host") { await hostSecurity.refresh(); return; }
    if (refreshing) return;
    refreshing = true;
    refresh.disabled = true;
    feedback.textContent = "در حال بازخوانی وضعیت…";
    try {
      await Promise.allSettled([checkServices(),checkFeed(data.feedUrl)]);
      await sampleHealth();
      await update(() => false);
      await network.refresh();
      feedback.textContent = "آخرین بازخوانی، " + stamp(Date.now());
    } catch { feedback.textContent = "بازخوانی داده‌های پایش انجام نشد."; }
    finally { refreshing = false; refresh.disabled = false; render(); }
  }

  const observer = new MutationObserver(sampleHealth);
  for (const source of sources) {
    observer.observe(source.button,{attributes:true,attributeFilter:["class","hidden","data-latency"],childList:true,subtree:true,characterData:true});
  }
  sampleHealth();
  opener.addEventListener("click", async () => {
    if (panel.open) return;
    panel.showModal();
    clearInterval(interval);
    interval = setInterval(() => { if (panel.open && !document.hidden) refreshPanel(); }, 60000);
    clearInterval(networkInterval);
    networkInterval = setInterval(() => {
      if (panel.open && !document.hidden && (view === "overview" || view === "traffic")) network.refresh();
    }, 5000);
    setView("overview");
    try { await update(() => false); }
    catch { feedback.textContent = "تاریخچهٔ پایش خوانده نشد."; }
    if (!panel.open) return;
    feedInput.value = data.feedUrl;
  });
  panel.addEventListener("close", () => {
    hostSecurity.reset();
    clearInterval(interval);
    clearInterval(networkInterval);
    if (document.activeElement === document.body || panel.contains(document.activeElement)) opener.focus();
  });
  panel.addEventListener("keydown", event => { if (event.key === "Escape") event.stopPropagation(); });
  refresh.addEventListener("click", refreshPanel);
  byId("monitor-views").addEventListener("click", event => {
    const button = event.target.closest("button[data-view]");
    if (!button) return;
    setView(button.dataset.view);
  });
  byId("monitor-views").addEventListener("keydown", event => {
    if (!["ArrowRight","ArrowLeft","Home","End"].includes(event.key)) return;
    const tabs = [...byId("monitor-views").querySelectorAll("button")];
    const current = tabs.findIndex(tab => tab.dataset.view === view);
    const delta = event.key === "ArrowLeft" ? 1 : -1;
    const target = event.key === "Home" ? tabs[0] : event.key === "End" ? tabs.at(-1) : tabs[(current + delta + tabs.length) % tabs.length];
    event.preventDefault();
    setView(target.dataset.view, true);
  });
  byId("monitor-show-traffic").addEventListener("click", () => setView("traffic", true));
  byId("monitor-query").addEventListener("input", render);
  byId("monitor-severity").addEventListener("change", render);
  byId("monitor-status").addEventListener("change", render);
  byId("monitor-category").addEventListener("change", () => {
    if (byId("monitor-category").value === "soc") byId("monitor-soc-source").open = true;
    render();
  });
  feedForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (refreshing) { feedback.textContent = "بازخوانی در جریان است. پس از پایان آن نشانی را ذخیره کنید."; return; }
    try {
      const url = localFeedUrl(feedInput.value.trim());
      await update(current => {
        if (current.feedUrl !== url) delete current.health["soc-feed"];
        current.feedUrl = url;
        return true;
      });
      feedHealth = null;
      if (url) await refreshPanel();
      else { feedback.textContent = "نشانی جمع‌آورنده پاک شد."; render(); }
    } catch (error) { feedback.textContent = error.message || "نشانی ذخیره نشد."; }
  });
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files[0];
    if (!file) return;
    try {
      if (file.size > MAX_FILE_BYTES) throw new Error("حجم فایل از یک مگابایت بیشتر است.");
      const count = await receive(parseSocAlerts(await file.text()), true);
      feedback.textContent = `${numbers.format(count)} هشدار جدید وارد شد.`;
    } catch (error) { feedback.textContent = error.message || "ورود فایل انجام نشد."; }
    finally { fileInput.value = ""; }
  });
  return renderShortcutHistory;
}
