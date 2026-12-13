import "./news-worker.js";
import { observeWorkReport } from "./work-report-history.js";
import { classifyPortal, portalOrigin } from "./borna-portal.js";
import { monitoredFetch } from "./monitor-traffic.js";

observeWorkReport();

// Only the extension's new-tab page may request these fixed portal operations.
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || sender.url !== chrome.runtime.getURL("newtab.html") ||
      message?.type !== "borna-request" || !["/status", "/login"].includes(message.path) ||
      (message.login && message.path !== "/login")) return;

  async function portalRequest() {
    const {bornaConfig} = await chrome.storage.local.get("bornaConfig");
    if (!bornaConfig?.enabled) throw new Error("ورود برنا غیرفعال است");
    const options = {redirect:"manual", credentials:"include", cache:"no-store", signal:AbortSignal.timeout(15000)};
    if (message.login) {
      if (!bornaConfig.user || !bornaConfig.password) throw new Error("اطلاعات ورود ناقص است");
      options.method = "POST";
      options.body = new URLSearchParams({username:bornaConfig.user, password:bornaConfig.password, dst:"", popup:"false"});
    }
    const res = await monitoredFetch("پورتال برنا", message.path, portalOrigin + message.path, options);
    const state = res.ok && !message.login ? classifyPortal(await res.text()) : "unknown";
    return {ok:res.ok, state};
  }
  portalRequest().then(respond, error => respond({error:error.message, name:error.name}));
  return true;
});
