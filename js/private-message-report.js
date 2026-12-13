const priorityLabels = {urgent: "فوری", high: "مهم", medium: "متوسط", low: "عادی"};

export function contactKey(name) {
  return String(name || "").normalize("NFKC").trim().toLowerCase()
    .replace(/\p{Bidi_Control}/gu, "").replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[\s\u200c]+/gu, " ");
}

export function matchesDatedContactName(name, storedName) {
  const clean = contactKey(name);
  const old = contactKey(storedName);
  if (!clean || !old.startsWith(clean + " ")) return false;
  const suffix = old.slice(clean.length + 1);
  return /^(?:\p{Nd}{1,2}:\p{Nd}{2}(?:\s*(?:am|pm|ق\.ظ|ب\.ظ))?|(?:امروز|دیروز|شنبه|یک\s?شنبه|دو\s?شنبه|سه\s?شنبه|چهار\s?شنبه|پنج\s?شنبه|جمعه)(?:\s+\p{Nd}{1,2}:\p{Nd}{2})?|\p{Nd}{1,4}[/-]\p{Nd}{1,2}(?:[/-]\p{Nd}{1,4})?)$/iu.test(suffix);
}

function bestMatch(items, messages) {
  const latest = messages.at(-1);
  const recent = Relevance.profile(latest);
  const context = Relevance.profile(messages.join("\n"));
  let best;
  let bestScore = 0;
  for (const item of items) {
    const target = Relevance.profile(item.title);
    if (!target.words.size) continue;
    const evidence = Relevance.shared(context, target);
    const inLatest = Relevance.shared(recent, target);
    const exact = Relevance.has(context.normalized, target.normalized);
    const distinctive = target.normalized.length >= 5 && (target.words.size > 1 || /[a-z]/i.test(target.normalized));
    const score = exact && distinctive ? 12 + target.words.size + inLatest.words.length
      : evidence.words.length >= 2 ? evidence.words.length + 2 * inLatest.words.length
      : evidence.phrases.length ? 2 * evidence.phrases.length + inLatest.phrases.length : 0;
    if (score > bestScore) {
      best = item;
      bestScore = score;
    }
  }
  return best;
}

function matchedRule(contact, latest, messages) {
  const current = Relevance.profile(latest).normalized;
  const context = messages.map(message => Relevance.profile(message.text).normalized);
  const matches = (contact?.rules || []).flatMap(rule => {
    const words = rule.keywords.map(word => ({word, normalized: Relevance.profile(word).normalized}))
      .filter(word => word.normalized);
    const direct = words.filter(word => Relevance.has(current, word.normalized));
    const related = words.filter(word => context.some(message => Relevance.has(message, word.normalized)));
    return related.length ? [{rule, direct, related}] : [];
  }).sort((a, b) => b.direct.length - a.direct.length || b.related.length - a.related.length);
  return matches[0];
}

export function analyzePrivateConversations(conversations, {projects, issues, projectLinks = [], allowlist = []}) {
  const contacts = new Map(allowlist.filter(contact => contact.enabled !== false).map(contact => [contact.id, contact]));
  return conversations.flatMap(({id, title, messages}) => {
    const contact = contacts.get(id);
    if (!contact) return [];
    const incomingIndex = messages.findLastIndex(message => message.direction === "incoming");
    if (incomingIndex < 0) return [];
    const text = messages[incomingIndex].text;
    const replied = messages.slice(incomingIndex + 1).some(message => message.direction === "outgoing");
    const recent = messages.slice(0, incomingIndex + 1).filter(message => message.direction === "incoming")
      .slice(-3).map(message => message.text).join("\n");
    const urgent = /فوری|اضطراری|هرچه سریع[‌ ]?تر|همین الان|\burgent\b|\basap\b/iu.test(text);
    const dueToday = /تا\s+(?:امروز|ساعت|پایان امروز)|\bby today\b/iu.test(text);
    const deadline = /تا\s+(?:فردا|پایان|عصر|ظهر)|مهلت|ددلاین|\b(?:by tomorrow|deadline)\b/iu.test(recent);
    const followup = /پیگیری|به کجا رسید|خبری شد|منتظر پاسخ|\b(?:follow.up|any update)\b/iu.test(text);
    const question = /[؟?]|(?:آیا|چطور|چگونه|چه زمانی|کدام)\s/u.test(text);
    const request = /لطف[اًان]+|خواهش|تأیید|تایید|بفرست|ارسال کن|بررسی کن|\b(?:please|could you|confirm|review)\b/iu.test(text);
    const matched = matchedRule(contact, text, messages);
    const ruleIssue = issues.find(issue => issue.id === matched?.rule.issueId);
    const ruleProject = ruleIssue?.project || matched?.rule.project;
    const linked = (
      projectLinks.find(link => contactKey(link.name) === contactKey(title)) ||
      projectLinks.find(link => matchesDatedContactName(title, link.name))
    );
    const defaultProject = projects.some(project => project.title === linked?.project) ? linked.project : "";
    const selectedProject = ruleProject || defaultProject;
    const applicableIssues = selectedProject
      ? issues.filter(issue => !issue.project || issue.project === selectedProject)
      : issues;
    // Keep both sides for topical matching. The incoming message remains the target.
    const workContext = [...messages.filter((_, index) => index !== incomingIndex).map(message => message.text), text];
    const issue = ruleIssue || bestMatch(applicableIssues, workContext);
    const project = selectedProject || issue?.project || bestMatch(projects, workContext)?.title || "";
    const score = replied ? -1 : (urgent || dueToday ? 12 : 0) + (deadline ? 6 : 0) +
      (followup ? 3 : 0) + (question || request ? 3 : 0) + (matched?.direct.length ? 2 : 0) + (issue?.priority === "urgent" ? 4 : issue?.priority === "high" ? 2 : 0);
    const priority = score >= 12 ? "urgent" : score >= 6 ? "high" : score > 0 ? "medium" : "low";
    const reasons = [
      urgent && "نشانهٔ فوریت در پیام آخر", dueToday && "مهلت نزدیک", deadline && !dueToday && "مهلت در گفتگو",
      followup && "پیگیری", question && "پرسش", request && "درخواست", issue?.priority === "urgent" && "مسئلهٔ مرتبط فوری است",
      issue?.priority === "high" && "مسئلهٔ مرتبط مهم است",
    ].filter(Boolean);
    return [{
      id, title, text, messages, incomingIndex, replied, project, projectDefault: !ruleProject && Boolean(defaultProject),
      issue, priority, score, matchedKeywords: matched?.related.map(item => item.word) || [],
      reason: replied ? "پس از این پیام، شما پیام فرستاده‌اید."
        : reasons.join("، ") || "درخواست فوری مشخصی در پیام مخاطب دیده نشد.",
    }];
  }).sort((a, b) => b.score - a.score);
}

function suggestReply(item) {
  const context = item.messages.slice(0, item.incomingIndex + 1).slice(-3)
    .map(message => message.text).join("\n");
  const subject = item.issue?.title || item.project;
  const topic = subject ? " دربارهٔ «" + subject + "»" : "";
  if (item.replied) return "سلام، خواستم پیام قبلی‌ام" + topic + " را پیگیری کنم. اگر نکته‌ای برای بررسی مانده، لطفاً بفرمایید.";
  if (/جلسه|هماهنگ|تماس بگیریم|قرار ملاقات|\b(?:meeting|schedule|appointment)\b/iu.test(context)) {
    return "سلام، ممنون بابت هماهنگی" + topic + ". زمان پیشنهادی را بررسی می‌کنم و خبر می‌دهم که می‌توانم شرکت کنم یا نه.";
  }
  if (/پیوست|فایل|سند|مدرک|\b(?:attach\w*|document|file)\b/iu.test(context)) {
    return "سلام، پیام شما" + topic + " را دیدم. اجازه بدهید فایل یا سند مورد بحث را بررسی کنم تا پاسخ دقیق بدهم.";
  }
  if (item.priority === "urgent" || item.priority === "high") {
    return "سلام، پیام شما" + topic + " را دیدم. موضوع را در اولویت می‌گذارم و پس از بررسی، دربارهٔ وضعیت و زمان انجام اطلاع می‌دهم.";
  }
  return "سلام، ممنون بابت پیام" + topic + ". موضوع را بررسی می‌کنم و نتیجه را اطلاع می‌دهم.";
}

export function bindPrivateMessageReport({panel, readSources, scan, log, readWorkItems, prepareTask}) {
  const refresh = panel.querySelector("[data-private-report]");
  const select = panel.querySelector(".personal-message-account select");
  const status = panel.querySelector(".news-status");
  const article = panel.querySelector("article");
  const queue = panel.querySelector("[data-message-queue]");
  const heading = article.querySelector("h3");
  const summary = article.querySelector(".news-summary");
  const priority = article.querySelector("[data-message-priority]");
  const relation = article.querySelector("[data-message-relation]");
  const context = article.querySelector("[data-message-context]");
  const threads = context.querySelector("ol");
  const draftLabel = article.querySelector("[data-message-draft]");
  const draft = draftLabel.querySelector("textarea");
  const reply = article.querySelector("[data-message-reply]");
  const body = article.querySelector(".message-scroll");
  const copy = article.querySelector("[data-message-copy]");
  const controls = panel.querySelector(".news-controls");
  const position = controls.querySelector(".news-position");
  const expandMessage = article.querySelector("[data-message-expand]");
  const viewer = document.getElementById("personal-message-viewer");
  const viewerTitle = viewer.querySelector("h2");
  const viewerMessage = viewer.querySelector("[data-viewer-message]");
  const viewerContext = viewer.querySelector("[data-viewer-context]");
  const viewerThreads = viewerContext.querySelector("ol");
  const viewerBody = viewer.querySelector(".personal-message-viewer-body");
  const number = new Intl.NumberFormat("fa-IR");
  const filters = panel.querySelector("[data-message-filters]");
  const filterButtons = filters.querySelectorAll("button");
  const empty = panel.querySelector("[data-message-empty]");
  const start = empty.querySelector("button");
  let filter = "all";
  let visible = [];
  let slides = [];
  let index = 0;
  let generation = 0;
  let checking = false;
  let detail = false;

  function contextualMessages(item) {
    return item.messages.filter((_, index) => index !== item.incomingIndex).map(message => {
      const row = document.createElement("li");
      const author = document.createElement("strong");
      author.textContent = {incoming: "مخاطب", outgoing: "شما", unknown: "فرستنده نامشخص"}[message.direction];
      const text = document.createElement("div");
      text.dir = "auto";
      text.textContent = message.text;
      row.append(author, text);
      return row;
    });
  }

  function setPriority(badge, item) {
    badge.dataset.priority = item.replied ? "replied" : item.priority;
    badge.textContent = item.replied ? "پاسخ‌داده" : priorityLabels[item.priority];
  }

  function hasContacts() {
    return readWorkItems().allowlist.some(contact => contact.enabled !== false);
  }

  function renderEmpty() {
    empty.hidden = !!visible.length || checking;
    if (empty.hidden) return;
    const [title, hint, action] = slides.length
      ? [filter === "pending" ? "پیام بی‌پاسخی نمانده" : "هنوز پاسخی ثبت نشده", "", "همهٔ گفتگوها"]
      : !select.value ? ["پیام‌های شخصی بله", "برای ساخت صف پاسخ، حساب بله را متصل کنید.", "اتصال به بله"]
      : !hasContacts() ? ["فهرست سفید خالی است", "مخاطبانی را که می‌خواهید پیگیری کنید انتخاب کنید.", "انتخاب مخاطبان"]
      : ["صف پاسخ خالی است", "پیام‌های مخاطبان فهرست سفید را بررسی کنید.", "بررسی پیام‌ها"];
    empty.querySelector("strong").textContent = title;
    empty.querySelector("p").textContent = hint;
    start.textContent = action;
  }

  function renderQueue() {
    filters.hidden = detail || !slides.length;
    const replied = slides.filter(item => item.replied).length;
    const counts = {all: slides.length, pending: slides.length - replied, replied};
    for (const button of filterButtons) {
      const key = button.dataset.messageFilter;
      button.setAttribute("aria-pressed", String(filter === key));
      button.querySelector("span").textContent = number.format(counts[key]);
    }
    visible = slides.map((_, i) => i).filter(i => filter === "all" || slides[i].replied === (filter === "replied"));
    renderEmpty();
    queue.hidden = detail || !visible.length;
    if (queue.hidden) {
      queue.replaceChildren();
      return;
    }
    queue.replaceChildren(...visible.map(itemIndex => {
      const item = slides[itemIndex];
      const row = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "personal-message-queue-item";
      const name = document.createElement("bdi");
      name.textContent = item.title;
      const badge = document.createElement("span");
      badge.className = "personal-message-priority";
      setPriority(badge, item);
      const avatar = document.createElement("span");
      avatar.className = "message-avatar";
      avatar.setAttribute("aria-hidden", "true");
      avatar.textContent = item.title.trim().match(/[\p{L}\p{N}]/u)?.[0]?.toUpperCase() || "•";
      const excerpt = document.createElement("span");
      excerpt.className = "personal-message-excerpt";
      excerpt.dir = "auto";
      excerpt.textContent = item.text;
      const target = [item.project, item.issue?.title, item.matchedKeywords.join("، ")].filter(Boolean);
      button.append(avatar, name, badge, excerpt);
      if (target.length) {
        const association = document.createElement("span");
        association.className = "personal-message-association";
        association.textContent = target.join(" · ");
        button.append(association);
      }
      button.addEventListener("click", () => {
        index = itemIndex;
        detail = true;
        show();
        article.querySelector("[data-message-back]").focus();
      });
      row.append(button);
      return row;
    }));
  }

  function showDraft(open) {
    draftLabel.hidden = copy.hidden = !open;
    reply.setAttribute("aria-expanded", String(open));
    reply.textContent = open ? "بستن پیش‌نویس" : "پاسخ پیشنهادی";
    body.scrollTop = open ? body.scrollHeight : 0;
  }

  function show() {
    const item = slides[index];
    article.hidden = !item || !detail;
    renderQueue();
    controls.hidden = !detail || visible.length < 2;
    status.hidden = detail && !checking;
    showDraft(false);
    context.open = false;
    copy.textContent = "کپی پاسخ";
    if (!item) {
      heading.textContent = summary.textContent = priority.textContent = relation.textContent = draft.value = "";
      threads.replaceChildren();
      return;
    }
    heading.textContent = item.title;
    summary.textContent = item.text;
    setPriority(article.querySelector(".personal-message-priority"), item);
    priority.textContent = item.reason;
    relation.textContent = [
      item.project && (item.projectDefault ? "پروژهٔ پیش‌فرض «" : "پروژهٔ احتمالی «") + item.project + "»",
      item.issue && "مسئلهٔ احتمالی «" + item.issue.title + "»",
      item.matchedKeywords.length && "کلیدواژهٔ منطبق: " + item.matchedKeywords.join("، "),
    ].filter(Boolean).join(" · ") || "پروژه یا مسئلهٔ مرتبط پیدا نشد.";
    context.hidden = item.messages.length < 2;
    threads.replaceChildren(...contextualMessages(item));
    position.textContent = number.format(visible.indexOf(index) + 1) + " از " + number.format(visible.length);
    draft.value = item.replyDraft || "";
    body.scrollTop = 0;
  }

  function updateRefresh() {
    refresh.disabled = checking || !select.value || !hasContacts();
    renderEmpty();
    refresh.setAttribute("aria-busy", String(checking));
  }

  function clear() {
    if (viewer.open) viewer.close();
    generation++;
    index = 0;
    slides = [];
    filter = "all";
    detail = false;
    show();
    status.textContent = "";
    updateRefresh();
  }

  async function refreshMessages(scheduledTime) {
    const automatic = scheduledTime != null;
    if (automatic && (viewer.open || !draftLabel.hidden)) return;
    const source = readSources().find(item => item.id === select.value);
    if (!source || checking) return;
    const current = ++generation;
    checking = true;
    status.hidden = false;
    updateRefresh();
    let completed = false;
    const previousStatus = status.textContent;
    status.textContent = "در حال باز کردن و بررسی گفتگوهای شخصی…";
    try {
      const result = await scan(source.tabId, scheduledTime);
      if (current !== generation) return;
      if (result?.skipped || (automatic && (viewer.open || !draftLabel.hidden))) {
        completed = true;
        status.textContent = previousStatus;
        return;
      }
      if (result?.unavailable === "allowlist") {
        status.textContent = "از تنظیمات پیام‌خوان، افراد فهرست سفید را مشخص کنید.";
        return;
      }
      if (result?.unavailable === "personal-folder") {
        status.textContent = "پوشهٔ «شخصی» در فهرست بله در دسترس نبود. پوشه را در بله وب فعال کنید.";
        return;
      }
      if (!result) {
        status.textContent = "تب بله در دسترس نیست یا اسکن دیگری در حال اجراست.";
        return;
      }
      const selected = automatic ? slides[index] : null;
      const drafted = new Map(slides.filter(item => item.id && item.replyDraft != null).map(item => [item.id, item]));
      slides = analyzePrivateConversations(result.conversations, readWorkItems());
      for (const item of slides) {
        const previous = drafted.get(item.id);
        if (previous?.text === item.text) item.replyDraft = previous.replyDraft;
      }
      index = selected ? Math.max(0, slides.findIndex(item =>
        item.id === selected.id && item.title === selected.title && item.text === selected.text,
      )) : 0;
      if (!automatic || !selected || slides[index]?.id !== selected.id) detail = false;
      if (detail && filter !== "all" && slides[index].replied !== (filter === "replied")) detail = false;
      show();
      status.textContent = [
        slides.length ? number.format(slides.length) + " گفتگو · آخرین بررسی " + new Date().toLocaleTimeString("fa-IR", {hour: "2-digit", minute: "2-digit"}) : "پیام دریافتی با فرستندهٔ قابل تشخیص در بازهٔ انتخابی پیدا نشد.",
        result.outsideRange > 0 && number.format(result.outsideRange) + " پیام خارج از بازه بود.",
        result.undated > 0 && number.format(result.undated) + " پیام زمان قابل‌تشخیص نداشت.",
        result.incomplete && "بررسی بخشی از فهرست کامل نشد.",
      ].filter(Boolean).join(" ");
      completed = true;
      log((automatic ? "بررسی خودکار" : "گزارش پاسخ‌های شخصی") + " · " + number.format(slides.length) + " گفتگو پردازش شد");
    } catch {
      if (current === generation) status.textContent = "بررسی پیام‌های شخصی انجام نشد. تب بله را بررسی کنید.";
    } finally {
      checking = false;
      status.hidden = detail && completed;
      updateRefresh();
    }
  }

  filterButtons.forEach(button => button.addEventListener("click", () => {
    filter = button.dataset.messageFilter;
    renderQueue();
    queue.scrollTop = 0;
  }));
  start.addEventListener("click", () => {
    if (slides.length) {
      filterButtons[0].click();
      filterButtons[0].focus();
    } else if (select.value && hasContacts()) refreshMessages();
    else panel.querySelector(".news-settings-button").click();
  });

  refresh.addEventListener("click", () => refreshMessages());
  select.addEventListener("change", clear);
  controls.querySelectorAll("[data-message-step]").forEach(button => button.addEventListener("click", () => {
    if (visible.length < 2) return;
    index = visible[(visible.indexOf(index) + Number(button.dataset.messageStep) + visible.length) % visible.length];
    show();
  }));
  article.querySelector("[data-message-back]").addEventListener("click", () => {
    detail = false;
    show();
    queue.querySelectorAll("button")[visible.indexOf(index)]?.focus();
  });
  expandMessage.addEventListener("click", () => {
    const item = slides[index];
    if (!item || viewer.open) return;
    viewerTitle.textContent = item.title;
    viewerMessage.textContent = item.text;
    viewerContext.hidden = item.messages.length < 2;
    viewerThreads.replaceChildren(...contextualMessages(item));
    viewer.showModal();
    viewerBody.scrollTop = 0;
  });
  viewer.addEventListener("close", () => {
    if (viewer.open) return;
    if (expandMessage.getClientRects().length) expandMessage.focus();
    viewerTitle.textContent = viewerMessage.textContent = "";
    viewerThreads.replaceChildren();
  });
  reply.addEventListener("click", () => {
    if (!draftLabel.hidden) return showDraft(false);
    const item = slides[index];
    if (!item) return;
    item.replyDraft ??= suggestReply(item);
    draft.value = item.replyDraft;
    showDraft(true);
    draft.focus({preventScroll: true});
    copy.textContent = "کپی پاسخ";
  });
  draft.addEventListener("input", () => {
    copy.textContent = "کپی پاسخ";
    if (slides[index]) slides[index].replyDraft = draft.value;
  });
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(draft.value);
      copy.textContent = "کپی شد";
    } catch {
      draft.focus();
      draft.select();
      copy.textContent = "متن را کپی کنید";
    }
  });
  article.querySelector("[data-message-task]").addEventListener("click", () => {
    if (slides[index]) prepareTask(slides[index]);
  });

  function syncSources() {
    const sources = readSources();
    const previous = select.value;
    select.replaceChildren(...sources.map(source => new Option(source.label, source.id)));
    select.closest("label").hidden = sources.length < 2;
    if (sources.some(source => source.id === previous)) select.value = previous;
    if (select.value !== previous) clear();
    else updateRefresh();
  }

  function syncAllowlist() {
    const allowed = new Set(readWorkItems().allowlist.filter(contact => contact.enabled !== false).map(contact => contact.id));
    updateRefresh();
    if (!slides.some(item => !allowed.has(item.id))) return;
    status.textContent = "";
    const current = slides[index];
    if (viewer.open && !allowed.has(current?.id)) viewer.close();
    slides = slides.filter(item => allowed.has(item.id));
    if (!slides.length) filter = "all";
    index = Math.max(0, slides.indexOf(current));
    if (!slides.includes(current)) detail = false;
    show();
  }

  return {syncSources, syncAllowlist, refreshAutomatically: refreshMessages};
}
