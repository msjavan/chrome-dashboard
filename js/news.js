const DashboardNews = (() => {
  const number = new Intl.NumberFormat("fa-IR");
  const dates = new Intl.DateTimeFormat("fa-IR", {dateStyle: "medium", timeStyle: "short"});
  const panels = new Map();
  let context = "";
  let contextItems = [];
  let filters = {};
  const relationGroups = {issue: "مسائل باز", goal: "اهداف و شاخص‌های کلیدی", interest: "موضوع‌های دلخواه"};
  let settings = {};
  let cache = {};
  let sources;
  let dialog;
  let originalPreferences;
  let policy;
  let aiResult;
  let error = false;
  let manualRefresh;

  const weakWords = new Set((
    "دولت دولتی مجلس کشور ایران جهان خبر امروز فردا گزارش جدید عمومی مهم اقتصادی اقتصاد سلامت " +
    "شرکت سازمان رئیس مدیر مدیران موضوع اخبار تعیین فرایند فرآیند جلسه طرح بررسی کارگروه برنامه " +
    "قیمت بازار خدمات فناوری سیستم نرم افزار داده اطلاعات ارزش خرید فروش مردم صنعت ولی دنبال هست همان گاهی حتی هنوز همه " +
    "government governments state public people world news latest update updates report reports home " +
    "company companies business industry market markets new price prices service services software " +
    "data information technology management health healthcare medical global process " +
    "meeting strategy analysis economic economy minister ministry officials today announced"
  ).split(/\s+/));
  const aliases = [
    ["ابر دولت", "ابر دولتی", "government cloud", "sovereign cloud"],
    ["رایانش ابری", "cloud computing"],
    ["مرکز داده", "مراکز داده", "data center", "data centre"],
    ["امنیت سایبری", "cybersecurity", "cyber security"],
    ["هوش مصنوعی مولد", "generative ai"],
    ["رایانش کوانتومی", "quantum computing"],
    ["معماری اعتماد صفر", "zero trust architecture"],
    ["حاکمیت داده", "data governance"],
    ["کیف پول دیجیتال", "digital wallet"],
    ["پرداخت برون مرزی", "پرداخت فرامرزی", "cross border payments"],
    ["تدارکات الکترونیکی", "مناقصه الکترونیکی", "electronic procurement", "e procurement", "e tendering"],
    ["سامانه مناقصات عمومی", "public tender platform", "public procurement platform"],
    ["صورتحساب الکترونیکی", "صورت حساب الکترونیکی", "electronic invoicing", "e invoicing"],
    ["هویت دیجیتال", "digital identity"],
    ["امضای دیجیتال", "digital signature"],
    ["مجوز متن باز", "open source licensing"],
    ["گذرنامه دیجیتال محصول", "digital product passport"],
    ["باتری حالت جامد", "solid state battery", "solid state batteries"],
    ["قیف فروش", "sales funnel", "conversion funnel"],
    ["مدیریت ارتباط با مشتری", "customer relationship management"],
  ].map(group => group.map(term => Relevance.profile(term).normalized));

  function splitTerms(value, separator) {
    return [...new Set(value.split(separator).map(term => Relevance.profile(term).normalized).filter(Boolean))];
  }

  function profile(text) {
    // Filenames, paths and links are task metadata, even when they contain ordinary words.
    const cleaned = String(text || "").replace(
      /(?:https?:\/\/|www\.)\S+|(?:[\p{L}\p{N}_.:-]*[\\/])+[\p{L}\p{N}_.-]+|\b[\w-]+(?:\.[\w-]+)+\b|\b[\w]+(?:_[\w]+)+\b/giu,
      " ",
    );
    const base = Relevance.profile(cleaned);
    const words = new Set([...base.words].filter(word => !weakWords.has(word) && /\p{L}/u.test(word)));
    const tokens = base.normalized.split(" ");
    const phrases = new Set();
    for (let i = 0; i < tokens.length - 1; i += 1) {
      if (!words.has(tokens[i]) || !words.has(tokens[i + 1])) continue;
      phrases.add(tokens.slice(i, i + 2).join(" "));
      if (words.has(tokens[i + 2])) phrases.add(tokens.slice(i, i + 3).join(" "));
    }
    const topics = new Map(aliases.flatMap(group => {
      const phrase = group.find(term => Relevance.has(base.normalized, term));
      return phrase ? [[group, phrase]] : [];
    }));
    return {words, phrases, topics, normalized: base.normalized};
  }

  function match(item, headline, summary) {
    const topics = [...headline.topics].filter(([group]) => item.titleProfile.topics.has(group));
    if (topics.length) return {score: 12 + topics.length, topic: topics[0][0][0]};

    const exact = [...headline.phrases].filter(phrase => item.titleProfile.phrases.has(phrase));
    const threeWords = exact.find(phrase => phrase.split(" ").length === 3);
    if (threeWords) return {score: 12, topic: threeWords};

    const supportingWords = item.titleProfile.words;
    for (const phrase of exact) {
      const used = new Set(phrase.split(" "));
      const extraHeadline = [...headline.words].filter(word => supportingWords.has(word) && !used.has(word));
      const extraSummary = [...summary.words].filter(word => supportingWords.has(word) && !used.has(word) && !headline.words.has(word));
      if (extraHeadline.length || extraSummary.length >= 2) {
        return {score: 8 + Math.min(extraHeadline.length, 3), topic: phrase};
      }
    }
    return null;
  }

  function sameStory(first, second) {
    if (first.url === second.url || first.headlineKey && first.headlineKey === second.headlineKey) return true;
    if (!first.headlineWords || !second.headlineWords) return false;
    const shared = [...first.headlineWords].filter(word => second.headlineWords.has(word)).length;
    return shared >= 4 && shared / Math.max(first.headlineWords.size, second.headlineWords.size) >= 0.75;
  }

  function aiArticles(stories, preferences, result) {
    if (result?.mode !== "ai" || result.key !== policy.newsPolicyKey(preferences)) return null;
    const targets = new Map(contextItems.map(item => [item.id, item]));
    const byUrl = new Map(stories.map(story => [story.url, story]));
    return result.picks.flatMap(({url, taskId, reason}) => {
      const story = byUrl.get(url);
      const target = targets.get(taskId);
      const sentence = policy.newsReason(reason);
      if (!story || !sentence) return [];
      if (target) return [{...story, method: "ai", relations: [{type: target.type, label: target.title, reason: sentence}]}];
      if (taskId === null && preferences.fallback) {
        return [{...story, method: "suggested", assistant: true, relations: [{type: "interest", label: "پیشنهاد دستیار", reason: sentence}]}];
      }
      return [];
    });
  }

  function localCandidates(stories, preferences) {
    const interests = Object.fromEntries(Object.entries(preferences.interests).map(([language, topics]) =>
      [language, splitTerms(topics, /[،,\n]+/)]));
    const items = contextItems.map(item => ({
      ...item, titleProfile: profile([item.title, item.details].filter(Boolean).join(" ")),
    }));
    return stories.flatMap(article => {
      const headline = profile(article.title);
      const summary = profile(article.summary);
      const requestedTopics = interests[article.language];
      const manual = requestedTopics.filter(term => {
        if (Relevance.has(headline.normalized, term) || Relevance.has(summary.normalized, term)) return true;
        return [...headline.topics.keys(), ...summary.topics.keys()].some(group => group.includes(term));
      });
      if (requestedTopics.length && !manual.length) return [];
      const relations = items.flatMap(item => {
        const evidence = match(item, headline, summary) || match(item, summary, headline);
        return evidence ? [{
          type: item.type, label: item.title, score: evidence.score + item.weight,
          reason: "موضوع «" + evidence.topic + "» در متن و در عنوان یا شاخص‌های این مورد دیده می‌شود.",
        }] : [];
      });
      const fallbackTopics = /(?:رایانش ابری|مرکز داده|مراکز داده|امنیت سایبری|هوش مصنوعی|رایانش کوانتومی|ابر دولت|cloud computing|data cent[er]{2}|cybersecurity|artificial intelligence|quantum computing|sovereign cloud|large language model)/u;
      const suggested = !relations.length && preferences.fallback &&
        (manual.length || fallbackTopics.test(headline.normalized));
      if (!relations.length && !suggested) return [];
      for (const term of manual) {
        relations.push({
          type: "interest", label: term, score: 0,
          reason: "موضوع «" + term + "» با تیتر یا خلاصهٔ خبر تطبیق دارد.",
        });
      }
      relations.sort((a, b) => b.score - a.score);
      return [{
        ...article, method: suggested ? "suggested" : "local", score: relations[0]?.score || 0, relations,
        headlineKey: headline.normalized, headlineWords: headline.words,
      }];
    }).sort((a, b) => b.score - a.score || (b.date || 0) - (a.date || 0));
  }

  function shortlist(candidates, limit) {
    if (!limit) return [];
    const selected = [];
    for (const candidate of candidates) {
      if (selected.some(chosen => sameStory(chosen, candidate))) continue;
      selected.push(candidate);
      if (selected.length === limit) break;
    }
    return selected;
  }

  function rankedArticles() {
    const preferences = policy.newsPreferences(filters);
    const stories = policy.availableNews(settings, cache);
    const curated = aiArticles(stories, preferences, aiResult);
    const candidates = curated?.length ? curated : localCandidates(stories, preferences);
    const linked = candidates.filter(story => story.method !== "suggested");
    return shortlist(linked.length ? linked : candidates, policy.newsStoryLimit);
  }

  function showSlide(panel) {
    const {article, status, controls, counter, slides, index} = panel;
    const story = slides[index];
    if (panel.title.dataset.storyUrl !== story?.url) article.scrollTop = 0;
    article.hidden = !story;
    panel.related.disabled = !story?.relations.length;
    const imageUrl = story?.image || "";
    if (imageUrl !== panel.image.dataset.url) {
      panel.image.dataset.url = imageUrl;
      panel.image.hidden = true;
      if (imageUrl) panel.image.src = imageUrl;
      else panel.image.removeAttribute("src");
    }
    controls.hidden = slides.length < 2;
    if (story) {
      panel.title.textContent = story.title;
      panel.title.dataset.storyUrl = story.url;
      article.lang = story.language;
      article.dir = story.language === "fa" ? "rtl" : "ltr";
      const link = story.url;
      if (link) panel.title.href = link;
      else panel.title.removeAttribute("href");
      panel.summary.textContent = story.summary;
      panel.meta.textContent = [story.source, story.date && dates.format(story.date)].filter(Boolean).join(" · ");
      counter.textContent = number.format(index + 1) + " / " + number.format(slides.length);
    }
    const enabled = sources.filter(([, url]) => settings[url] !== false);
    const checked = enabled.map(([, url]) => cache[url]).filter(Boolean);
    const failed = checked.filter(entry => entry.failed).length;
    const last = Math.max(0, ...checked.map(entry => entry.checkedAt));
    const refreshing = manualRefresh === panel;
    panel.refresh.disabled = Boolean(manualRefresh) || !enabled.length;
    panel.refresh.setAttribute("aria-busy", String(refreshing));
    const preferences = policy.newsPreferences(filters);
    const result = aiResult;
    const message = refreshing ? "در حال تازه‌سازی و پالایش خبرها…"
      : !enabled.length ? "همهٔ منابع غیرفعال‌اند."
      : panel.refreshError || error ? "بررسی خبرها انجام نشد."
      : !last ? "در انتظار دریافت خبرها…"
      : !story ? "خبری با تنظیمات فعلی پیدا نشد."
      : "";
    const aiActive = story?.method === "ai" && result?.key === policy.newsPolicyKey(preferences);
    status.textContent = [
      message,
      story?.method === "suggested" ? "پیشنهاد موضوعی" : story?.method === "local" ? "پالایش محلی" : aiActive && "پالایش با دستیار",
      last && "آخرین بررسی " + dates.format(last),
      failed > 0 && number.format(failed) + " منبع در دسترس نبود",
    ].filter(Boolean).join(" · ");
  }

  async function refreshPanel(panel) {
    if (!sources || manualRefresh) return;
    manualRefresh = panel;
    panel.refreshError = false;
    for (const item of panels.values()) showSlide(item);
    try {
      const response = await chrome.runtime.sendMessage({type: "news-refresh-manual"});
      if (!response?.ok) throw new Error("Manual news refresh failed");
      error = false;
    } catch {
      panel.refreshError = true;
    } finally {
      manualRefresh = undefined;
      for (const item of panels.values()) showSlide(item);
    }
  }

  function render() {
    if (!sources) return;
    const shortlist = rankedArticles();
    for (const panel of panels.values()) {
      const current = panel.slides[panel.index]?.url;
      panel.slides = shortlist;
      panel.index = Math.max(0, panel.slides.findIndex(story => story.url === current));
      showSlide(panel);
    }
  }

  function setContext(values) {
    const next = JSON.stringify(values);
    if (next === context) return false;
    context = next;
    contextItems = values.filter(item => item.title);
    render();
    return true;
  }

  function openRelations(story, heading = "ارتباط خبر با کارهای من") {
    const report = document.getElementById("news-relations");
    report.querySelector("h2").textContent = heading;
    const title = report.querySelector("#news-relations-story");
    title.textContent = story.title;
    report.querySelector("#news-relations-method").textContent = story.method === "ai" || story.assistant
      ? "دلیل ارائه‌شده توسط دستیار"
      : "پالایش محلی این ارتباط موضوعی را پیدا کرده است. کاربرد عملی آن هنوز ارزیابی نشده است.";
    const sections = Object.entries(relationGroups).flatMap(([type, label]) => {
      const matches = story.relations.filter(item => item.type === type);
      if (!matches.length) return [];
      const section = document.createElement("section");
      const heading = document.createElement("h3");
      heading.textContent = label;
      const list = document.createElement("ul");
      for (const match of matches) {
        const item = document.createElement("li");
        const name = document.createElement("bdi");
        name.textContent = match.label;
        const reason = document.createElement("p");
        reason.textContent = match.reason;
        item.append(name, reason);
        list.append(item);
      }
      section.append(heading, list);
      return [section];
    });
    report.querySelector("#news-relations-content").replaceChildren(...sections);
    report.showModal();
  }

  function openSettings() {
    originalPreferences = policy.newsPreferences(filters);
    const fields = dialog.querySelector("form").elements;
    fields.interestsFa.value = originalPreferences.interests.fa;
    fields.interestsEn.value = originalPreferences.interests.en;
    fields.systemPrompt.value = originalPreferences.systemPrompt;
    fields.fallback.checked = originalPreferences.fallback;
    fields.interval.value = originalPreferences.interval;
    dialog.querySelector(".news-sources").replaceChildren(...sources.map(([name, url]) => {
      const row = document.createElement("label");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.name = "source";
      input.value = url;
      input.checked = settings[url] !== false;
      const label = document.createElement("bdi");
      label.textContent = name;
      row.append(input, label);
      return row;
    }));
    dialog.querySelector("form > [role=status]").textContent = "";
    dialog.showModal();
  }

  function bindPanelVisibility() {
    for (const root of document.querySelectorAll(".home-columns > .news-panel")) {
      const collapse = root.querySelector("[data-reader-collapse]");
      const expand = root.querySelector("[data-reader-expand]");
      const key = "dashboardReaderCollapsed:" + root.dataset.newsLanguage;
      let changed = false;

      function setCollapsed(value) {
        root.classList.toggle("reader-collapsed", value);
        expand.hidden = !value;
      }

      function toggle(value) {
        changed = true;
        setCollapsed(value);
        (value ? expand : collapse).focus();
        chrome.storage.local.set({[key]: value}).catch(() => {});
      }

      collapse.addEventListener("click", () => toggle(true));
      expand.addEventListener("click", () => toggle(false));
      chrome.storage.local.get(key).then(stored => {
        if (!changed) setCollapsed(stored[key] === true);
      }).catch(() => {});
    }
  }

  async function bind(readContext) {
    bindPanelVisibility();
    dialog = document.getElementById("news-settings");
    for (const root of document.querySelectorAll('[data-news-language="en"]')) {
      const language = root.dataset.newsLanguage;
      const find = selector => root.querySelector(selector);
      const panel = {
        language, slides: [], index: 0, article: find("article"), title: find("article a"),
        meta: find(".news-meta"), summary: find(".news-summary"), status: find(".news-status"),
        counter: find(".news-position"), controls: find(".news-controls"),
        image: find(".news-image"), related: find(".news-related-button"), refresh: find(".news-refresh-button"),
      };
      panels.set(language, panel);
      panel.refresh.addEventListener("click", () => refreshPanel(panel));
      panel.image.addEventListener("load", () => { panel.image.hidden = false; });
      panel.image.addEventListener("error", () => { panel.image.hidden = true; });
      panel.related.addEventListener("click", () => {
        const story = panel.slides[panel.index];
        if (story) openRelations(story);
      });
      find(".news-settings-button").addEventListener("click", () => sources && openSettings());
      root.querySelectorAll("[data-news-step]").forEach(button => button.addEventListener("click", () => {
        const size = panel.slides.length;
        if (!size) return;
        panel.index = (panel.index + Number(button.dataset.newsStep) + size) % size;
        showSlide(panel);
      }));
    }
    try {
      const [sourceModule, policyModule] = await Promise.all([
        import("./news-sources.js"), import("./news-policy.js"),
      ]);
      policy = policyModule;
      sources = sourceModule.allNewsSources;
      const stored = await chrome.storage.local.get(["newsSettings", "newsCache", "newsFilters", "newsAiResult"]);
      settings = stored.newsSettings || {};
      cache = stored.newsCache || {};
      filters = stored.newsFilters || {};
      aiResult = stored.newsAiResult;
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== "local" || !changes.newsSettings && !changes.newsCache && !changes.newsFilters && !changes.newsAiResult) return;
        if (changes.newsSettings) settings = changes.newsSettings.newValue || {};
        if (changes.newsFilters) filters = changes.newsFilters.newValue || {};
        if (changes.newsAiResult) aiResult = changes.newsAiResult.newValue;
        if (changes.newsCache) {
          cache = changes.newsCache.newValue || {};
          error = false;
          for (const panel of panels.values()) panel.refreshError = false;
        }
        if (!setContext(readContext())) render();
      });
      if (!setContext(readContext())) render();
      const form = dialog.querySelector("form");
      const save = dialog.querySelector("[data-news-save]");
      const cancel = dialog.querySelector("[data-news-cancel]");
      cancel.addEventListener("click", () => dialog.close());
      dialog.addEventListener("cancel", event => { if (save.disabled) event.preventDefault(); });
      form.addEventListener("submit", async event => {
        event.preventDefault();
        const fields = form.elements;
        const systemPrompt = fields.systemPrompt.value.trim();
        const interval = fields.interval.valueAsNumber;
        const changedPrompt = systemPrompt !== originalPreferences.systemPrompt;
        const changedInterval = interval !== originalPreferences.interval;
        const selections = new FormData(form);
        const enabled = new Set(selections.getAll("source"));
        save.disabled = cancel.disabled = true;
        try {
          await navigator.locks.request("dashboardNewsSettings", async () => {
            const {newsFilters = {}, newsSettings = {}} = await chrome.storage.local.get(["newsFilters", "newsSettings"]);
            newsFilters.fa = {...newsFilters.fa, interests: fields.interestsFa.value.trim()};
            newsFilters.en = {...newsFilters.en, interests: fields.interestsEn.value.trim()};
            newsFilters.shared = {...newsFilters.shared, fallback: fields.fallback.checked};
            if (changedPrompt) newsFilters.shared.systemPrompt = systemPrompt;
            if (changedInterval) newsFilters.shared.interval = interval;
            const values = {newsFilters};
            if (sources.some(([, url]) => (newsSettings[url] !== false) !== enabled.has(url))) {
              for (const [, url] of sources) newsSettings[url] = enabled.has(url);
              values.newsSettings = newsSettings;
            }
            await chrome.storage.local.set(values);
          });
          dialog.close();
        } catch {
          dialog.querySelector("[role=status]").textContent = "ذخیرهٔ تنظیمات انجام نشد.";
        } finally {
          save.disabled = cancel.disabled = false;
        }
      });
      const result = await chrome.runtime.sendMessage({type: "news-refresh"});
      if (!result?.ok) throw new Error("News refresh failed");
    } catch {
      error = true;
      if (sources) render();
      else for (const panel of panels.values()) panel.status.textContent = "خبرخوان بارگیری نشد.";
    }
  }

  return {bind, setContext};
})();
