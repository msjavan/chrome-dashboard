const Toolbox = (() => {
  const byId = (id) => document.getElementById(id);
  const categories = {
    strategy: "راهبرد و مدل کسب‌وکار",
    sales: "مشتری، بازاریابی و فروش",
    finance: "مالی، خرید و تدارکات",
    operations: "فرایند، تیم و تحول",
    online: "تجارت الکترونیک و کسب‌وکار آنلاین",
  };
  const sources = {management:"مدیریت کسب‌وکار", commerce:"تجارت الکترونیک", support:"ارزیابی و اجرا"};
  const categoryNames = (tool) => tool.topics.map(key => categories[key]);
  const normalize = (text) => text.toLowerCase().normalize("NFKC")
    .replace(/[يى]/g, "ی").replace(/ك/g, "ک")
    .replace(/[\p{M}ـ]/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const useCases = {
    "advanced-analytics": ["تحلیل داده", "پیش بینی تقاضا", "data analytics", "predictive analytics"],
    "agile-management": ["اسکرام", "مدیریت چابک", "کانبان", "scrum", "kanban"],
    "balanced-scorecard": ["کارت امتیازی متوازن", "شاخص عملکرد", "balanced scorecard", "kpi"],
    benchmarking: ["مقایسه با رقبا", "بهترین رویه", "benchmarking"],
    "business-process-reengineering": ["بازطراحی فرایند", "مهندسی مجدد", "process reengineering"],
    "change-management": ["مقاومت در برابر تغییر", "مدیریت تغییر", "change management"],
    "complexity-reduction": ["پیچیدگی فرایند", "ساده سازی فرایند", "process simplification"],
    "core-competencies": ["شایستگی محوری", "مزیت رقابتی", "core competencies"],
    "customer-journey": ["سفر مشتری", "نقاط تماس", "customer journey"],
    crm: ["ارتباط با مشتری", "پیگیری مشتری", "crm", "sales pipeline"],
    "customer-satisfaction": ["رضایت مشتری", "نارضایتی مشتری", "customer satisfaction", "nps"],
    "customer-segmentation": ["بخش بندی مشتری", "دسته بندی مشتری", "customer segmentation"],
    "digital-transformation": ["تحول دیجیتال", "دیجیتالی سازی", "digital transformation"],
    "employee-engagement": ["مشارکت کارکنان", "رضایت کارکنان", "employee engagement"],
    "strategic-planning": ["برنامه ریزی راهبردی", "تدوین استراتژی", "strategic planning"],
    "gen-ai": ["هوش مصنوعی مولد", "عامل هوشمند", "generative ai", "llm"],
    "esg-reporting": ["گزارش پایداری", "انتشار کربن", "esg", "carbon footprint"],
    "hybrid-work": ["دورکاری", "کار ترکیبی", "remote work", "hybrid work"],
    type: ["نوع تجارت الکترونیک", "مدل تجارت الکترونیک", "ecommerce model"],
    canvas: ["بوم مدل کسب و کار", "ارزش پیشنهادی", "business model canvas", "value proposition"],
    ready: ["آمادگی دیجیتال", "موانع تجارت الکترونیک", "digital readiness"],
    auction: ["حراج", "مزایده", "قیمت گذاری پویا", "auction", "dynamic pricing"],
    porter: ["پنج نیروی پورتر", "تحلیل رقابت", "porter", "competitive forces"],
    launch: ["راه اندازی فروشگاه", "فروشگاه اینترنتی", "online store", "store launch"],
    funnel: ["قیف فروش", "نرخ تبدیل", "conversion rate", "sales funnel"],
    ads: ["تبلیغات", "کمپین بازاریابی", "ad campaign", "advertising"],
    b2bmap: ["بازار سازمانی", "تجارت بنگاه به بنگاه", "b2b"],
    eproc: ["تدارکات الکترونیک", "خرید سازمانی", "e procurement"],
    exchange: ["بورس الکترونیکی", "بازارگاه", "electronic marketplace"],
    agent: ["عامل خرید", "خرید خودکار", "agentic commerce", "shopping agent"],
    assess: ["خودارزیابی سازمان", "بلوغ سازمانی", "organizational maturity"],
    "break-even": ["سربه سر", "سر به سر", "هزینه ثابت", "break even", "fixed costs"],
    implementation: ["برنامه اجرا", "استقرار ابزار", "implementation plan"],
  };
  const index = toolboxCatalog.map(tool => ({
    tool,
    title: normalize(tool.title),
    topics: normalize([sources[tool.source], ...categoryNames(tool)].join(" ")),
    details: normalize(tool.description + " " + tool.id),
    profile: Relevance.profile(tool.title + " " + tool.id),
    phrases: (useCases[tool.id] || []).map(label => ({label, text: Relevance.profile(label).normalized})),
  }));
  const base = new URL("toolbox/", location.href);
  const paths = new Map(toolboxCatalog.map(tool => [tool.path, tool]));
  let current, opener, ask, view, load, readIssues, openIssue;
  let previousIssues = "";
  let associations = new Map();
  const number = new Intl.NumberFormat("fa-IR");

  function analyzeIssues(force = false) {
    const issues = readIssues().map(({id, title, note, project}) => ({id, title, note, project}));
    const snapshot = JSON.stringify(issues);
    if (!force && snapshot === previousIssues) return;
    previousIssues = snapshot;
    const profiles = issues.map(issue => ({
      issue,
      profile: Relevance.profile([issue.title, issue.note, issue.project].filter(Boolean).join(" ")),
    }));
    associations = new Map(index.map(({tool, profile, phrases}) => {
      const matches = profiles.flatMap(({issue, profile: candidate}) => {
        const direct = phrases.filter(({text}) => Relevance.has(candidate.normalized, text));
        const related = Relevance.shared(profile, candidate);
        const score = direct.length * 4 + related.phrases.length * 3 + related.words.length;
        if (score < 2) return [];
        const reasons = [...new Set([...direct.map(({label}) => label), ...related.phrases, ...related.words])];
        return [{issue, reasons, score}];
      }).sort((a, b) => b.score - a.score);
      return [tool.id, matches];
    }));
  }

  function showReport(tool) {
    analyzeIssues();
    const dialog = byId("toolbox-report");
    const matches = associations.get(tool.id) || [];
    byId("toolbox-report-title").textContent = "گزارش تفصیلی «" + tool.title + "»";
    byId("toolbox-report-summary").textContent = matches.length
      ? number.format(matches.length) + " مسئلهٔ باز با کاربرد احتمالی. دلیل هر پیشنهاد در فهرست آمده است."
      : "برای این ابزار مسئلهٔ باز مرتبطی پیدا نشد.";
    byId("toolbox-report-matches").replaceChildren(...matches.map(({issue, reasons}) => {
      const row = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "link-btn";
      button.textContent = issue.title;
      button.addEventListener("click", () => openIssue(issue.id, () => dialog.close()));
      const evidence = document.createElement("p");
      evidence.textContent = [issue.project, "زمینهٔ مشترک " + reasons.join("، ")].filter(Boolean).join(" · ");
      const actions = document.createElement("div");
      actions.className = "toolbox-report-actions";
      const guidance = document.createElement("button");
      guidance.type = "button";
      guidance.className = "ghost-btn";
      guidance.textContent = "راهنمایی با دستیار";
      guidance.setAttribute("aria-label", "راهنمایی با دستیار برای " + issue.title);
      guidance.addEventListener("click", () => ask(tool, {id: issue.id, reasons}, () => dialog.close()));
      actions.append(button, guidance);
      row.append(actions, evidence);
      return row;
    }));
    dialog.showModal();
  }

  function render(query = byId("desk-search").value) {
    analyzeIssues();
    const words = normalize(query).split(" ").filter(Boolean);
    const matches = index.flatMap(({tool, title, topics, details}) => {
      const scores = words.map(word => title.includes(word) ? 3 : topics.includes(word) ? 2 : details.includes(word) ? 1 : 0);
      return scores.includes(0) ? [] : [{tool, score:scores.reduce((a,b) => a+b, 0)}];
    }).sort((a,b) => b.score - a.score);
    const count = new Intl.NumberFormat("fa-IR").format(matches.length);
    byId("toolbox-count").textContent = matches.length ? count + " ابزار" : "ابزاری با این جست‌وجو پیدا نشد.";
    const grid = byId("toolbox-grid");
    const focused = document.activeElement?.dataset.toolLaunch;
    grid.replaceChildren(...matches.map(({tool}) => {
      const launch = document.createElement("button");
      launch.type = "button";
      launch.className = "agent-icon toolbox-launch";
      launch.dataset.toolLaunch = tool.id;
      launch.title = tool.description;
      launch.setAttribute("aria-controls", "toolbox-app");
      launch.setAttribute("aria-keyshortcuts", "Shift+F10");
      const glyph = document.createElement("span");
      glyph.className = "agent-icon-glyph";
      const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      icon.setAttribute("viewBox", "0 0 24 24");
      icon.setAttribute("aria-hidden", "true");
      const path = document.createElementNS(icon.namespaceURI, "path");
      path.setAttribute("d", tool.icon);
      icon.append(path);
      glyph.append(icon);
      const title = document.createElement("bdi");
      title.textContent = tool.title;
      const issueCount = associations.get(tool.id)?.length || 0;
      if (issueCount > 0) {
        const badge = document.createElement("span");
        badge.className = "toolbox-issue-badge";
        badge.textContent = number.format(issueCount);
        badge.setAttribute("aria-label", badge.textContent + " مسئلهٔ احتمالاً مرتبط");
        glyph.append(badge);
      }
      launch.append(glyph, title);
      launch.addEventListener("click", () => open(tool, launch));
      return launch;
    }));
    if (focused) Array.from(grid.querySelectorAll("[data-tool-launch]"))
      .find(button => button.dataset.toolLaunch === focused)?.focus();
  }

  async function readAsset(url, signal) {
    const response = await fetch(url, {signal});
    if (!response.ok) throw new Error("Tool resource unavailable");
    return response.text();
  }

  function scopedStyles(css, url) {
    return css.replace(/:root|\bbody(?=\s*\{)/g, ".toolbox-runtime")
      .replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (_, quote, path) =>
        'url("' + new URL(path, url).href + '")');
  }

  function attachBookGuide(content, chapter) {
    const plan = content.querySelector("#plan");
    if (!plan && !chapter) return null;
    const guide = document.createElement("dialog");
    guide.className = "toolbox-guide";
    guide.setAttribute("aria-labelledby", "toolbox-guide-heading");
    const header = document.createElement("div");
    header.className = "toolbox-guide-head";
    const title = document.createElement("h2");
    title.id = "toolbox-guide-heading";
    title.textContent = "راهنمای کتاب";
    const close = document.createElement("button");
    close.type = "button";
    close.textContent = "×";
    close.setAttribute("aria-label", "بستن راهنمای کتاب");
    close.addEventListener("click", () => guide.close());
    guide.addEventListener("keydown", event => {
      if (event.key === "Escape") event.stopPropagation();
    });
    header.append(title, close);
    guide.append(header);
    if (plan) {
      // The workflow checkboxes stay inside the form so they are saved with the plan.
      guide.append(plan.querySelector("p"), plan.querySelector("#tool-workflow"));
      plan.append(guide);
    } else {
      const intro = content.querySelector(":scope > p");
      if (intro) guide.append(intro);
      const source = content.querySelector("#benchSrc");
      const guideIntro = document.createElement("p");
      guide.append(guideIntro);
      if (source) guide.append(source);
      guide.append(chapter);
      content.append(guide);
      return {guide, guideIntro};
    }
    return {guide};
  }

  async function mount(tool, selected) {
    load?.abort();
    const controller = new AbortController();
    load = controller;
    const {signal} = controller;
    const url = new URL(tool.launch, base);
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    status.textContent = "در حال باز کردن ابزار…";
    view.replaceChildren(status);
    try {
      const html = await readAsset(url, signal);
      const source = new DOMParser().parseFromString(html, "text/html");
      const [compactStyles, ...sheets] = await Promise.all([
        readAsset(new URL("compact.css", base), signal),
        ...Array.from(source.querySelectorAll('link[rel="stylesheet"]'), async link => {
          const sheet = new URL(link.getAttribute("href"), url);
          return scopedStyles(await readAsset(sheet, signal), sheet);
        }),
      ]);
      if (signal.aborted) return;
      const style = document.createElement("style");
      style.textContent = [
        ...sheets,
        ...Array.from(source.querySelectorAll("style"), element => scopedStyles(element.textContent, url)),
        compactStyles,
      ].join("\n");
      const runtime = document.createElement("div");
      runtime.className = "toolbox-runtime";
      runtime.dataset.theme = getComputedStyle(document.documentElement).colorScheme === "dark" ? "dark" : "light";
      const content = source.querySelector("main");
      const chapter = content.querySelector('nav a[href*="book.html#"]');
      content.querySelectorAll("script, iframe, nav").forEach(element => element.remove());
      content.querySelector("h1")?.remove();
      const book = attachBookGuide(content, chapter);
      runtime.append(content);
      const toast = source.getElementById("toast");
      if (toast) runtime.append(toast);
      for (const link of runtime.querySelectorAll("a[href]")) {
        link.href = new URL(link.getAttribute("href"), url);
        link.target = "_blank";
        link.rel = "noopener";
      }
      if (tool.source === "commerce") {
        const plan = document.createElement("button");
        plan.type = "button";
        plan.className = "btn btn-line";
        plan.textContent = "برنامه‌ریزی اجرا";
        plan.addEventListener("click", () => open(paths.get("implementation.html"), opener, tool.path));
        const reset = runtime.querySelector("#benchReset");
        const actions = document.createElement("div");
        actions.className = "toolbox-bench-actions";
        reset.before(actions);
        actions.append(plan, reset);
      }
      view.replaceChildren(style, runtime);
      if (tool.source === "commerce") mountCommerceTool(runtime, tool.id, book?.guideIntro);
      else if (tool.id === "assess") mountAssessmentTool(runtime, printAssessment, base);
      else if (tool.id === "break-even") mountBreakEvenTool(runtime);
      else mountImplementationTool(runtime, selected || url.searchParams.get("tool"), base);
      byId("toolbox-book-help").hidden = !book;
    } catch (error) {
      if (signal.aborted) return;
      console.error("Unable to open toolbox application", error);
      status.textContent = "ابزار باز نشد. به فهرست برگردید و دوباره تلاش کنید.";
      view.replaceChildren(status);
    }
  }

  function printAssessment() {
    document.body.classList.add("toolbox-printing");
    try { window.print(); }
    finally { document.body.classList.remove("toolbox-printing"); }
  }

  function open(tool, button, selected) {
    current = tool;
    opener = button;
    byId("toolbox-app").hidden = false;
    byId("toolbox-title").textContent = tool.title;
    byId("toolbox-book-help").hidden = true;
    mount(tool, selected);
    byId("toolbox-back").focus();
  }

  function back(restoreFocus = true) {
    byId("toolbox-app").hidden = true;
    load?.abort();
    view.replaceChildren();
    const id = current?.id;
    current = null;
    if (restoreFocus) {
      (opener?.isConnected ? opener : byId("toolbox-grid").querySelector('[data-tool-launch="' + id + '"]'))?.focus();
    }
  }

  function bind(onHelp, getIssues, onIssue, notify) {
    ask = onHelp;
    readIssues = getIssues;
    openIssue = onIssue;
    byId("toolbox-scan").addEventListener("click", () => {
      analyzeIssues(true);
      if (!byId("desk-toolbox-view").hidden) render();
      const total = [...associations.values()].reduce((sum, matches) => sum + matches.length, 0);
      notify("بررسی انجام شد · " + number.format(total) + " ارتباط احتمالی");
    });
    view = byId("toolbox-content").attachShadow({mode:"open"});
    view.addEventListener("click", event => {
      const link = event.target.closest("a.as-t[href]");
      if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const tool = paths.get(link.dataset.toolPath);
      if (!tool) return;
      event.preventDefault();
      open(tool, opener);
    });
    byId("toolbox-back").addEventListener("click", () => back());
    byId("toolbox-report-button").addEventListener("click", () => current && showReport(current));
    byId("toolbox-book-help").addEventListener("click", () => {
      view.querySelector(".toolbox-guide")?.showModal();
    });
    byId("toolbox-app").addEventListener("keydown", event => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.stopPropagation();
      back();
    });
    DesktopMenu.bind(byId("toolbox-grid"), "[data-tool-launch]", button => {
      const tool = index.find(({tool}) => tool.id === button.dataset.toolLaunch)?.tool;
      if (!tool) return [];
      return [
        ["open", "باز کردن ابزار", () => open(tool, button)],
        ["help", "راهنمای دستیار", () => ask(tool)],
      ];
    });
  }

  return {bind, render, back, categoryNames};
})();
