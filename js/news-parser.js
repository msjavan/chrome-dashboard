function plainText(value, length) {
  // A template keeps feed markup inert, including resource-loading elements.
  const template = document.createElement("template");
  template.innerHTML = value || "";
  template.content.querySelectorAll("script, style").forEach(element => element.remove());
  return template.content.textContent.replace(/\s+/g, " ").trim().slice(0, length);
}

function imageUrl(entry, markup, base) {
  const media = Array.from(entry.querySelectorAll("*")).filter(element => {
    const {localName, namespaceURI} = element;
    return namespaceURI?.replace(/\/$/, "") === "http://search.yahoo.com/mrss" &&
      (localName === "thumbnail" || localName === "content" &&
        (element.getAttribute("medium") === "image" || /^image\//i.test(element.getAttribute("type") || "")));
  });
  const enclosures = Array.from(entry.children).filter(element =>
    (element.localName === "enclosure" ||
      element.localName === "link" && element.getAttribute("rel") === "enclosure") &&
    /^image\//i.test(element.getAttribute("type") || ""));
  const template = document.createElement("template");
  template.innerHTML = markup || "";
  const candidates = [
    ...media.map(element => element.getAttribute("url")),
    ...enclosures.map(element => element.getAttribute("url") || element.getAttribute("href")),
    ...Array.from(template.content.querySelectorAll("img"), image => image.getAttribute("src")),
  ];
  for (const candidate of candidates) {
    if (!candidate?.trim()) continue;
    try {
      const url = new URL(candidate, base);
      if (url.protocol === "https:" && !url.username && !url.password) return url.href;
    } catch {
      // Continue with the next image supplied by the feed.
    }
  }
  return "";
}

function parseFeed(xml, feedUrl) {
  if (/<!DOCTYPE/i.test(xml)) throw new Error("Feed has an unsupported document type");
  const document = new DOMParser().parseFromString(xml, "application/xml");
  if (!["rss", "RDF", "feed"].includes(document.documentElement.localName)) {
    throw new Error("Invalid RSS or Atom response");
  }
  return Array.from(document.querySelectorAll("item, entry")).slice(0, 40).flatMap(entry => {
    const field = (...names) => Array.from(entry.children)
      .find(child => names.includes(child.localName))?.textContent;
    const link = Array.from(entry.children).find(child =>
      child.localName === "link" && (!child.getAttribute("rel") || child.getAttribute("rel") === "alternate"));
    const title = plainText(field("title"), 300);
    let url;
    try {
      url = new URL(link?.getAttribute("href") || link?.textContent.trim() || "", feedUrl);
    } catch {
      return [];
    }
    if (!title || !link || url.href === feedUrl || url.protocol !== "https:" && url.protocol !== "http:") return [];
    if (url.username || url.password) return [];
    const description = field("description", "summary", "content", "encoded");
    return [{
      title, url: url.href,
      summary: plainText(description, 600),
      image: imageUrl(entry, field("encoded") || description, url.href),
      date: Date.parse(field("pubDate", "published", "updated", "date")) || 0,
    }];
  });
}

function guildPublicationDate(value) {
  const latin = String(value || "").trim().replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) & 15));
  const numeric = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(latin);
  const named = /^(\d{1,2})\s+(\S+)\s+(\d{4})$/.exec(latin);
  const months = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
  const year = Number(numeric?.[1] || named?.[3]);
  const month = numeric ? Number(numeric[2]) : months.indexOf(named?.[2]) + 1;
  const day = Number(numeric?.[3] || named?.[1]);
  if (year < 1300 || year > 1500 || !month || month > 12 || !day) return 0;
  const start = Jalali.findMonthStart(year, month);
  if (!start || day > Jalali.monthLength(start)) return 0;
  // These pages publish a Tehran calendar date without a time.
  return Date.parse(Jalali.dateKey(Jalali.addDays(start, day - 1)) + "T00:00:00+03:30");
}

function parseGuildPage(html, sourceUrl) {
  const page = document.createElement("template");
  page.innerHTML = html;
  const base = new URL(sourceUrl);
  const seen = new Set();
  const articles = [...page.content.querySelectorAll(".sis-content-slider")].slice(0, 40).flatMap(card => {
    const link = card.querySelector(".sis-content-text .sis-title a[href]");
    const title = link?.textContent.trim().slice(0, 300);
    const date = guildPublicationDate(card.querySelector(".sis-content-text .sis-data")?.textContent);
    if (!title || !date) return [];
    try {
      const url = new URL(link.getAttribute("href"), base);
      if (url.origin !== base.origin || url.username || url.password ||
          !url.pathname.startsWith("/fa/news/") || seen.has(url.href)) return [];
      seen.add(url.href);
      return [{title, url: url.href, date, summary: (card.querySelector(".sis-abstract")?.textContent || "").trim().slice(0, 600)}];
    } catch {
      return [];
    }
  });
  if (!articles.length) throw new Error("No dated guild news found");
  return articles;
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || message?.type !== "news-parse") return;
  try {
    const articles = message.format === "guild-page"
      ? parseGuildPage(message.xml, message.url) : parseFeed(message.xml, message.url);
    respond({articles});
  } catch {
    respond({error: true});
  }
});
