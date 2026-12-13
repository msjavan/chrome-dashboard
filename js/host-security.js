import { monitoredFetch } from "./monitor-traffic.js";

const byId = id => document.getElementById(id);
const digits = new Intl.NumberFormat("fa-IR", {maximumFractionDigits:1});

function row(label, value, state = "idle") {
  const wrapper = document.createElement("div");
  const name = document.createElement("dt");
  const result = document.createElement("dd");
  name.textContent = label;
  result.className = "monitor-service-state";
  result.dataset.state = state;
  result.textContent = value;
  wrapper.append(name,result);
  return wrapper;
}

function control(label, value) {
  if (typeof value !== "boolean") return row(label,"نامشخص");
  return row(label,value ? "فعال" : "غیرفعال",value ? "online" : "limited");
}

export function bindHostSecurityView() {
  const form = byId("monitor-host-form");
  const input = byId("monitor-host-key");
  const disconnect = byId("monitor-host-disconnect");
  const status = byId("monitor-host-status");
  const browser = byId("monitor-host-browser");
  const controls = byId("monitor-host-controls");
  const processes = byId("monitor-host-processes");
  const query = byId("monitor-host-query");
  const manifest = chrome.runtime.getManifest();
  const info = navigator.userAgent.match(/(Edg|Chrome|Chromium)\/([\d.]+)/);
  browser.replaceChildren(
    row("مرورگر", info ? (info[1] === "Edg" ? "Edge" : info[1]) + " " + info[2] : "نامشخص"),
    row("سکوی گزارش‌شده توسط مرورگر", navigator.userAgentData?.platform || navigator.platform || "نامشخص"),
    row("نسخهٔ افزونه", manifest.version),
    row("مجوزهای افزونه", (manifest.permissions || []).join("، ") || "بدون مجوز صریح"),
  );
  let token = "";
  let data;
  let request;

  function render() {
    disconnect.hidden = !token;
    processes.hidden = !data;
    controls.replaceChildren();
    if (!data) return;
    controls.append(
      row("ویندوز", [data.os, data.build && "Build " + data.build].filter(Boolean).join(" · ") || "نامشخص"),
      control("راه‌اندازی امن", data.secureBoot),
      control("ضدبدافزار Microsoft Defender", data.antivirus),
      control("محافظت بلادرنگ Defender", data.realtime),
    );
    const profiles = Array.isArray(data.firewall) ? data.firewall : [];
    if (!profiles.length) controls.append(row("فایروال ویندوز", "نامشخص"));
    const names = {Domain:"دامنه", Private:"خصوصی", Public:"عمومی"};
    for (const profile of profiles) {
      if (profile && Object.hasOwn(names,profile.Name)) controls.append(control("فایروال " + names[profile.Name],profile.Enabled));
    }
    const term = query.value.trim().toLowerCase();
    const items = data.processes.slice(0,100).filter(item => item && typeof item.ProcessName === "string" &&
      Number.isInteger(item.Id) && (item.ProcessName.toLowerCase().includes(term) || String(item.Id).includes(term)));
    byId("monitor-host-rows").replaceChildren(...items.map(item => {
      const tr = document.createElement("tr");
      for (const value of [item.ProcessName, digits.format(item.Id),
        Number.isFinite(item.Memory) ? digits.format(item.Memory / 1048576) + " MiB" : "—"]) {
        const td = document.createElement("td");
        td.textContent = value;
        tr.append(td);
      }
      return tr;
    }));
    byId("monitor-host-count").textContent =
      `${digits.format(items.length)} نتیجه در فهرست حداکثر ۱۰۰ پردازش با بیشترین مصرف حافظه · کل پردازش‌ها: ${digits.format(data.processCount)}`;
  }

  function reset() {
    request?.abort();
    request = undefined;
    token = "";
    data = undefined;
    input.value = "";
    status.textContent = "برای دریافت وضعیت ویندوز، گردآورندهٔ محلی را اجرا و کلید اتصال را وارد کنید.";
    render();
  }

  async function refresh() {
    if (!token || request) return;
    const controller = new AbortController();
    request = controller;
    status.textContent = "در حال خواندن وضعیت میزبان…";
    try {
      const response = await monitoredFetch("امنیت میزبان", "خواندن وضعیت ویندوز", "http://127.0.0.1:8766/status", {
        headers:{Authorization:"Bearer " + token},
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(30000)]),
        credentials:"omit", cache:"no-store", redirect:"error",
      });
      if (response.status === 401) throw new Error("کلید اتصال پذیرفته نشد.");
      if (!response.ok) throw new Error("گردآورنده نتوانست وضعیت ویندوز را بخواند.");
      const snapshot = await response.json();
      if (snapshot?.version !== 1 || !Array.isArray(snapshot.processes) ||
          !Number.isInteger(snapshot.processCount) || !Number.isFinite(new Date(snapshot.checkedAt).getTime())) {
        throw new Error("قالب پاسخ گردآورنده معتبر نیست.");
      }
      if (request !== controller) return;
      data = snapshot;
      status.textContent = "آخرین بررسی · " + new Date(data.checkedAt).toLocaleString("fa-IR");
    } catch (error) {
      if (request !== controller) return;
      data = undefined;
      status.textContent = error instanceof TypeError ? "گردآورندهٔ محلی در دسترس نیست." :
        error.name === "TimeoutError" ? "مهلت دریافت وضعیت میزبان تمام شد." : error.message;
    } finally {
      if (request === controller) { request = undefined; render(); }
    }
  }
  form.addEventListener("submit", event => {
    event.preventDefault();
    const key = input.value.trim();
    if (!/^[a-f0-9]{48}$/.test(key)) {
      status.textContent = "کلید ۴۸ نویسه‌ای چاپ‌شده در ترمینال را وارد کنید.";
      return;
    }
    request?.abort();
    request = undefined;
    token = key;
    input.value = "";
    render();
    refresh();
  });
  query.addEventListener("input", render);
  disconnect.addEventListener("click", reset);
  reset();
  return {refresh, reset};
}
