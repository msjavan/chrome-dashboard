/*
 * لایه ذخیرهمسازی کوچک: در افزونه از chrome.storage.local و
 * هنگام باز کردن فایل newtab.html در مرورگر معمولی از localStorage استفاده میکند.
 */
const Store = (() => {
  const hasChromeStorage =
    typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;

  const prefix = "oc-newtab-assistant:";

  async function get(key, fallback) {
    if (hasChromeStorage) {
      const result = await chrome.storage.local.get(key);
      return Object.prototype.hasOwnProperty.call(result, key)
        ? result[key]
        : fallback;
    }
    try {
      const raw = localStorage.getItem(prefix + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  async function set(key, value) {
    if (hasChromeStorage) return chrome.storage.local.set({ [key]: value });
    localStorage.setItem(prefix + key, JSON.stringify(value));
  }

  return { get, set };
})();

const DEFAULT_SETTINGS = Object.freeze({
  theme: "system",
  baseUrl: "http://localhost:4096",
  token: "",
  directory: "",
  skillsDirectory: "",
  model: "",
  scanTtlHours: 24,
  shortcuts: [
    { emoji: "🐙", title: "GitHub", url: "https://github.com/" },
    { emoji: "🗂", title: "مخزن chrome-dashboard", url: "https://github.com/msjavan/chrome-dashboard" },
    { emoji: "✉️", title: "Gmail", url: "https://mail.google.com/" },
    { emoji: "📅", title: "تقویم شمسی", url: "internal:calendar.html" },
    { emoji: "💬", title: "ChatGPT", url: "https://chatgpt.com/" },
  ],
  includeTasks: true,
  avatarPos: null,
});
