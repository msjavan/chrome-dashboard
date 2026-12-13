import { allNewsSources, isNewsSourceEnabled } from "./news-sources.js";
import { newsPreferences, newsPolicyKey } from "./news-policy.js";
import { filterNewsWithAssistant } from "./news-ai.js";
import { activityEntry, persistActivity } from "./activity-log.js";
import { monitoredFetch } from "./monitor-traffic.js";

const alarmName = "news-hourly";
const number = new Intl.NumberFormat("fa-IR");
let refreshing;
let manualRequest;

async function openParser() {
  const url = chrome.runtime.getURL("news-parser.html");
  if (await chrome.offscreen.hasDocument()) return;
  await chrome.offscreen.createDocument({
    url,
    reasons: ["DOM_PARSER"],
    justification: "Parse RSS and Atom feeds with the browser XML parser.",
  });
}

async function readFeed(response) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let xml = "";
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) return xml + decoder.decode();
      bytes += value.byteLength;
      if (bytes > 2_000_000) throw new Error("Feed exceeds size limit");
      xml += decoder.decode(value, {stream: true});
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

async function updateSource([name, url, format], previous, manual) {
  try {
    const response = await monitoredFetch("خبرخوان", "دریافت منبع · " + name, url, {
      credentials: "omit", referrerPolicy: "no-referrer", cache: manual ? "reload" : "default",
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error("Feed request failed");
    const xml = await readFeed(response);
    const parsed = await chrome.runtime.sendMessage({type: "news-parse", xml, url: response.url || url, format});
    if (!parsed?.articles) throw new Error("Feed parsing failed");
    const fetchedAt = Date.now();
    return {checkedAt: fetchedAt, fetchedAt, articles: parsed.articles, imageMetadata: true};
  } catch {
    return {...previous, checkedAt: Date.now(), failed: true, imageMetadata: true};
  }
}

async function reportNewsActivity(message) {
  try {
    await persistActivity(activityEntry(message));
  } catch {
    // A logging failure must not interrupt news retrieval.
    console.warn("News activity could not be saved");
  }
}

async function refreshNews(forceFeeds, rerank, manual) {
  const {newsSettings, newsCache = {}, newsFilters, newsAiResult} =
    await chrome.storage.local.get(["newsSettings", "newsCache", "newsFilters", "newsAiResult"]);
  const preferences = newsPreferences(newsFilters);
  const due = allNewsSources.filter(([, url]) =>
    isNewsSourceEnabled(newsSettings, url) && (forceFeeds || !newsCache[url]?.imageMetadata ||
      Date.now() - newsCache[url].checkedAt >= preferences.interval * 60000));
  const shouldFilter = due.length || rerank || newsAiResult?.key !== newsPolicyKey(preferences);
  if (!shouldFilter) return;

  const label = manual ? "تازه‌سازی دستی خبرخوان"
    : due.length ? "به‌روزرسانی خودکار خبرخوان" : "پالایش خبرخوان";
  let phase = "دریافت منابع";
  try {
    if (due.length) {
      try {
        await openParser();
        await Promise.all(due.map(async source => {
          const [, url] = source;
          newsCache[url] = await updateSource(source, newsCache[url], manual);
        }));
        if (!manual) await chrome.storage.local.set({newsCache});
      } finally {
        if (await chrome.offscreen.hasDocument()) await chrome.offscreen.closeDocument();
      }
    }
    phase = "پالایش خبرها";
    const result = await filterNewsWithAssistant(newsCache, preferences);
    await chrome.storage.local.set(manual ? {newsCache, newsAiResult: result} : {newsAiResult: result});

    const failed = due.filter(([, url]) => newsCache[url]?.failed);
    const updated = due.length - failed.length;
    const summary = due.length ? number.format(updated) + " از " + number.format(due.length) + " منبع دریافت شد"
      : manual ? "منبع فعالی برای دریافت نبود" : "خبرهای ذخیره‌شده بررسی شدند";
    const failures = failed.length ? "منابع ناموفق: " + failed.map(([name]) => name).join("، ") : "";
    const reason = {
      "no-articles": "خبر تازه‌ای برای پالایش نبود",
      "no-targets": "هدف یا مسئلهٔ بازی برای تطبیق نبود",
      "assistant-connection": "اتصال یا شروع نشست دستیار انجام نشد",
      "assistant-response": "پاسخ قابل‌استفاده از دستیار دریافت نشد",
    }[result.fallbackReason];
    const method = result.mode === "ai"
      ? "دستیار " + number.format(result.picks.length) + " خبر انتخاب کرد"
      : "پالایش محلی";
    await reportNewsActivity([label, summary, failures, number.format(result.available) + " خبر تازه", method, reason].filter(Boolean).join(" · "));
  } catch (error) {
    await reportNewsActivity(label + " · خطا در مرحلهٔ " + phase);
    throw error;
  }
}

function refresh(forceFeeds = false, rerank = false, manual) {
  if (refreshing) {
    if (!forceFeeds && !rerank) return refreshing;
    return refreshing.catch(() => {}).then(() => refresh(forceFeeds, rerank, manual));
  }
  refreshing = refreshNews(forceFeeds, rerank, manual).finally(() => { refreshing = undefined; });
  return refreshing;
}

async function start(rerank = false) {
  const {newsFilters} = await chrome.storage.local.get("newsFilters");
  const {interval} = newsPreferences(newsFilters);
  const alarm = await chrome.alarms.get(alarmName);
  if (alarm?.periodInMinutes !== interval) {
    await chrome.alarms.create(alarmName, {periodInMinutes: interval});
  }
  await refresh(false, rerank);
}

function runBackground(work) {
  work.catch(error => console.warn("News refresh failed", error));
}

chrome.runtime.onInstalled.addListener(() => runBackground(start()));
chrome.runtime.onStartup.addListener(() => runBackground(start()));
chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === alarmName) runBackground(refresh(true));
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.newsFilters) {
    const before = newsPreferences(changes.newsFilters.oldValue);
    const after = newsPreferences(changes.newsFilters.newValue);
    runBackground(start(Boolean(changes.newsSettings) || newsPolicyKey(before) !== newsPolicyKey(after)));
  } else if (changes.newsSettings) {
    runBackground(refresh(false, true));
  }
});
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.url !== chrome.runtime.getURL("newtab.html")) return;
  let work;
  if (message?.type === "news-refresh") {
    work = start();
  } else if (message?.type === "news-refresh-manual") {
    manualRequest ||= refresh(true, true, true).finally(() => { manualRequest = undefined; });
    work = manualRequest;
  } else {
    return;
  }
  work.then(() => respond({ok: true}), () => respond({ok: false}));
  return true;
});
