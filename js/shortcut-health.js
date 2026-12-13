import { monitorCutoff, recentMonitorSamples } from "./monitor-window.js";

export function isExternalShortcut(shortcut) {
  return typeof shortcut?.url === "string" && /^https?:\/\//i.test(shortcut.url);
}

export function shortcutHistory(entry, now = Date.now()) {
  if (Array.isArray(entry?.history)) return recentMonitorSamples(entry.history, now);
  if (entry && (entry.state === "up" || entry.state === "down") && Number.isFinite(entry.at) && entry.at >= monitorCutoff(now)) {
    return [{state:entry.state, at:entry.at}];
  }
  return [];
}

export function recordShortcutCheck(entry, state, at) {
  return {state, at, history:[...shortcutHistory(entry, at), {state, at}]};
}

export function pruneShortcutHealth(cache, now = Date.now()) {
  return Object.fromEntries(Object.entries(cache).flatMap(([url, entry]) => {
    if (!entry || !Number.isFinite(entry.at) || entry.at < monitorCutoff(now)) return [];
    return [[url,{...entry, history:shortcutHistory(entry, now)}]];
  }));
}
