import { newsSources, isNewsSourceEnabled } from "./news-sources.js";

export const newsStoryLimit = 3;
export const defaultNewsInterval = 60;
export const defaultNewsPrompt = [
  "شما خبرخوان کاری من هستید. خبری را انتخاب کنید که به تصمیم، اقدام یا رفع یک ریسک مشخص کمک کند.",
  "ابتدا مسائل فوری و مهم کارتابل، سپس اهداف و شاخص‌های کلیدی و بعد سایر مسائل باز را در نظر بگیرید. موضوع‌های دلخواه هر زبان را لحاظ کنید.",
  "تشابه واژگانی، خبر عمومی و مطالب تکراری کافی نیستند. خبر سیاسی یا زرد را فقط با ارتباط مستقیم و کاربرد روشن انتخاب کنید. اگر خبر مرتبط پیدا نشد و پیشنهاد موضوعی فعال است، خبر تخصصی مفید پیشنهاد کنید.",
  "برای هر انتخاب، در یک جملهٔ کوتاه فارسی بگویید خبر چه تصمیم، اقدام یا کاهشی در ریسک را برای آن مسئله ممکن می‌کند.",
].join("\n");

export function newsPreferences(filters) {
  const clean = (value, limit) => typeof value === "string" ? value.trim().slice(0, limit) : "";
  const interval = filters?.shared?.interval;
  return {
    interests: {fa: clean(filters?.fa?.interests, 2000), en: clean(filters?.en?.interests, 2000)},
    systemPrompt: clean(filters?.shared?.systemPrompt, 4000) || defaultNewsPrompt,
    fallback: filters?.shared?.fallback !== false,
    interval: Number.isInteger(interval) ? Math.min(1440, Math.max(15, interval)) : defaultNewsInterval,
  };
}

export function newsPolicyKey(preferences) {
  return JSON.stringify([preferences.interests, preferences.systemPrompt, preferences.fallback]);
}

export function newsReason(value) {
  if (typeof value !== "string") return "";
  const text = value.trim().replace(/\s+/g, " ");
  // A list of terms, a missing predicate, or a Latin-only reply is not a Persian explanation.
  if (!text || text.length > 320 || text.split(" ").length < 6 ||
      !/(?:^|\s)(?:می[‌ ]?\p{L}+|نمی[‌ ]?\p{L}+|(?:است|کند|شود|دهد|دارد|باشد|بوده|خواهد|کرد))[.،!؟]?(?:\s|$)/u.test(text)) return "";
  return /[.!؟]$/.test(text) ? text : text + ".";
}

export function availableNews(settings, cache, now = Date.now()) {
  const cutoff = now - 72 * 3600000;
  const stories = Object.entries(newsSources).flatMap(([language, feeds]) => feeds.flatMap(([source, url]) => {
    if (!isNewsSourceEnabled(settings, url)) return [];
    return (cache[url]?.articles || []).filter(article =>
      article.date >= cutoff && article.date <= now + 5 * 60000,
    ).map(article => ({...article, source, language}));
  }));
  return stories;
}

export function isPriorityInboxIssue(task) {
  return !task.done && ["urgent", "high"].includes(task.priority) &&
    (task.source === "inbox" ||
      task.source === "auto" && String(task.note || "").startsWith("منبع: 00-inbox/"));
}


export function newsTargets(tasks = [], goals = []) {
  const issues = tasks.filter(task => task.id && task.title && !task.done).map(task => ({
    id: task.id, type: "issue", title: task.title, priority: task.priority,
    weight: isPriorityInboxIssue(task) ? (task.priority === "urgent" ? 30 : 25) : 0,
    created: task.created || 0,
  }));
  const objectives = goals.filter(goal => goal.id && goal.title).map(goal => ({
    id: "goal:" + goal.id, type: "goal", title: goal.title,
    details: (goal.kpis || []).map(kpi => kpi.title).filter(Boolean).join("، "), weight: 15,
  }));
  return [...issues, ...objectives].sort((a, b) => b.weight - a.weight || (b.created || 0) - (a.created || 0));
}
