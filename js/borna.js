const Borna = (() => {
  const origin = "http://borna.wan.local";
  const defaults = {enabled:false, user:"", password:""};
  const $ = id => document.getElementById(id);
  let config = defaults;
  let running = false;
  let generation = 0;
  let log, notify;
  let lastResult = "";
  let manualFeedback = false;

  function show(label, state = "") {
    $("borna-status").hidden = !config.enabled;
    $("borna-status").className = "status-pill " + state;
    $("borna-state").textContent = label ? "برنا · " + label : "";
  }

  const portalPermission = {origins:[origin + "/*"]};
  let permissionNeeded = false;

  async function request(path, options = {}) {
    const response = await chrome.runtime.sendMessage({
      type:"borna-request", path, login:options.method === "POST"
    });
    if (!response || response.error) {
      const error = new Error(response?.error || "پاسخی از سرویس افزونه دریافت نشد");
      error.name = response?.name || "Error";
      throw error;
    }
    return response;
  }

  function isPortalEndpoint(value, path) {
    try { return new URL(value, origin).href === origin + path; }
    catch { return false; }
  }

  async function classify(path) {
    const response = await request(path);
    if (!response.ok) return "unknown";
    const doc = new DOMParser().parseFromString(response.html, "text/html");
    for (const el of doc.querySelectorAll("form[action], a[href]")) {
      const target = el.getAttribute("action") || el.getAttribute("href");
      if (isPortalEndpoint(target, "/logout")) return "online";
    }
    const form = doc.querySelector('form[name="login"]');
    if (form && form.method.toLowerCase() === "post" && isPortalEndpoint(form.getAttribute("action"), "/login") &&
        form.querySelector('input[name="username"]') && form.querySelector('input[name="password"][type="password"]') &&
        !form.hasAttribute("onsubmit") && doc.body.textContent.includes("MikroTik RouterOS")) return "login";
    return "unknown";
  }

  async function check(manual = false) {
    if (!config.enabled) { show(""); return; }
    if (manual) {
      manualFeedback = true;
      log(running ? "برنا · بررسی در جریان است؛ نتیجه پس از پایان ثبت می‌شود." : "برنا · بررسی دستی پورتال آغاز شد.");
      notify("در حال بررسی پورتال برنا…");
    }
    if (running) return;
    show("در حال بررسی", "checking");
    running = true;
    const version = generation;
    let stage = "بررسی وضعیت /status";
    let detail = "";
    try {
      permissionNeeded = !(await chrome.permissions.contains(portalPermission));
      if (permissionNeeded) {
        show("مجوز دامنه لازم است", "limited");
        detail = "برای اجازهٔ دسترسی به borna.wan.local روی نشان برنا کلیک کنید.";
        return;
      }
      await navigator.locks.request("borna-portal-login", async () => {
        if (version !== generation) return;
        let state = "unknown";
        let statusTimedOut = false;
        try {
          state = await classify("/status");
        } catch (error) {
          if (error.name !== "TimeoutError") throw error;
          statusTimedOut = true;
          detail = "بررسی /status به مهلت پاسخ رسید.";
        }
        if (version !== generation) return;
        if (state === "unknown") {
          stage = "تشخیص فرم /login";
          state = await classify("/login");
          if (statusTimedOut && state === "unknown" && version === generation) {
            stage = "بررسی مجدد /status";
            state = await classify("/status");
          }
        }
        if (version !== generation) return;
        if (state === "online") { show("متصل", "online"); return; }
        if (state !== "login") { show("پورتال شناسایی نشد"); return; }
        show("نیاز به ورود", "limited");
        if (!config.user || !config.password) { detail = "اطلاعات ورود در تنظیمات کامل نیست."; return; }
        if (!manualFeedback && Date.now() - await Store.get("bornaLastAttempt", 0) < 300000) return;
        await Store.set("bornaLastAttempt", Date.now());
        if (version !== generation) return;
        show("در حال ورود", "checking");
        stage = "ارسال فرم /login";
        log("برنا · فرم ورود شناسایی شد؛ تلاش برای ورود.");
        await request("/login", {method:"POST"});
        stage = "تأیید ورود /status";
        const connected = await classify("/status") === "online";
        if (version === generation) show(connected ? "متصل" : "ورود تأیید نشد", connected ? "online" : "offline");
      });
    } catch (error) {
      if (version === generation) {
        detail = [detail, stage].filter(Boolean).join(" · ") + " · " + (error?.name || "Error") + " · " + String(error?.message || "").slice(0, 160);
        show(error?.name === "TimeoutError" ? "مهلت بررسی تمام شد" : "بررسی دسترسی ناموفق بود");
      }
    } finally {
      if (version === generation) {
        const result = [$("borna-state").textContent, detail].filter(Boolean).join(" · ");
        if (manualFeedback || result !== lastResult) log(result);
        if (manualFeedback) notify($("borna-state").textContent);
        lastResult = result;
      }
      manualFeedback = false;
      running = false;
      if (version !== generation) check();
    }
  }

  function fill() {
    $("borna-enabled").checked = config.enabled;
    $("borna-user").value = config.user;
    $("borna-password").value = config.password;
  }

  async function save() {
    const next = {enabled:$("borna-enabled").checked, user:$("borna-user").value.trim(), password:$("borna-password").value};
    if (next.enabled === config.enabled && next.user === config.user && next.password === config.password) return;
    await Store.set("bornaConfig", next);
    await Store.set("bornaLastAttempt", 0);
    config = next;
    generation++;
    check();
  }

  async function init(logActivity, toast) {
    log = logActivity;
    notify = toast;
    config = await Store.get("bornaConfig", defaults);
    $("borna-status").addEventListener("click", async () => {
      if (permissionNeeded) {
        try {
          if (!await chrome.permissions.request(portalPermission)) {
            log("برنا · اجازهٔ دسترسی به دامنه داده نشد.");
            notify("دسترسی به دامنهٔ برنا فعال نشد.");
            return;
          }
        } catch (error) {
          log("برنا · خطای درخواست مجوز Chrome: " + String(error.message || error).slice(0, 240));
          await chrome.tabs.create({url: chrome.runtime.getURL("borna-access.html")});
          notify("در صفحهٔ بازشده، دسترسی شبکهٔ برنا را تأیید کنید.");

          return;
        }
      }
      check(true);
    });
    chrome.permissions.onAdded.addListener(granted => {
      if (granted.origins?.includes(origin + "/*")) check();
    });
    window.addEventListener("online", () => check());
    document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
    setInterval(() => { if (!document.hidden) check(); }, 60000);
    if (typeof chrome !== "undefined") chrome.storage?.onChanged?.addListener((changes, area) => {
      if (area === "local" && changes.bornaConfig) {
        config = changes.bornaConfig.newValue || defaults;
        generation++;
        check();
      }
    });
    check();
  }
  return {init, fill, save};
})();
