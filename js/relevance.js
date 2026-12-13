const Relevance = (() => {
  const aliases = [
    ["هوش مصنوعی", "یادگیری ماشین", "artificial intelligence", "machine learning", "generative ai", "llm"],
    ["تحول دیجیتال", "digital transformation", "digitization"],
    ["تحلیل داده", "تحلیل پیشرفته", "data analytics", "advanced analytics", "business intelligence"],
    ["زنجیره تامین", "تدارکات", "supply chain", "procurement", "logistics"],
    ["تجارت الکترونیک", "فروشگاه آنلاین", "ecommerce", "e commerce", "online retail"],
    ["بازاریابی", "تبلیغات", "marketing", "advertising"],
    ["مدیریت ارتباط با مشتری", "crm", "customer relationship management"],
    ["سفر مشتری", "customer journey", "customer experience"],
    ["بخش بندی مشتریان", "customer segmentation"],
    ["رضایت مشتری", "customer satisfaction", "nps"],
    ["برنامه ریزی راهبردی", "برنامه ریزی استراتژیک", "strategic planning"],
    ["کارت امتیازی متوازن", "balanced scorecard", "bsc"],
    ["مدیریت چابک", "اسکرام", "agile management", "scrum"],
    ["نقطه سربه سر", "نقطه سر به سر", "break even", "unit economics"],
    ["محیط زیست", "پایداری", "تغییر اقلیم", "sustainability", "climate change", "esg"],
    ["انرژی تجدیدپذیر", "renewable energy", "solar energy"],
    ["امنیت سایبری", "cybersecurity", "cyber security", "data breach"],
    ["حریم خصوصی", "data privacy", "privacy regulation"],
    ["مدیریت تغییر", "change management"],
    ["مهندسی مجدد فرایند", "مهندسی مجدد فرآیند", "business process reengineering"],
    ["مشارکت کارکنان", "employee engagement"],
    ["کار ترکیبی", "دورکاری", "hybrid work", "remote work"],
    ["معیارسنجی", "الگوبرداری", "benchmarking"],
    ["شایستگی محوری", "core competencies"],
    ["مزایده", "auction", "bidding"],
    ["مدل کسب و کار", "business model", "business canvas"],
    ["قیف فروش", "sales funnel", "conversion funnel"],
    ["اقتصاد", "تورم", "inflation", "economic growth"],
    ["سلامت", "بهداشت", "public health", "healthcare"],
    ["پژوهش", "تحقیقات", "research"],
    ["نرم افزار", "software"],
    ["ابر رایانشی", "رایانش ابری", "cloud computing"],
  ];
  const stop = new Set((
    "برای های شده شدن دارد دارند باشد است این آن های کردن کرد کنید شود می شود باید یک روی درباره " +
    "بررسی مسئله مسائل پروژه اهداف هدف ابزار مدیریت استفاده ایجاد انجام وضعیت کار موارد مورد امکان راه روش " +
    "with from about into some over their there this that which what when where could would should " +
    "project projects issue issues tool tools using based work plan planning report study system new"
  ).split(/\s+/));
  const normalize = value => String(value ?? "").toLowerCase().normalize("NFKC")
    .replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/آ/g, "ا")
    .replace(/[\p{M}ـ]/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const tokens = value => new Set(normalize(value).split(" ").filter(word => word.length >= 3 && !stop.has(word)));
  const has = (text, phrase) => (" " + text + " ").includes(" " + phrase + " ");
  const groups = aliases.map(group => group.map(normalize));

  function profile(text) {
    const normalized = normalize(text);
    return {
      normalized,
      words: tokens(normalized),
      topics: groups.filter(group => group.some(phrase => has(normalized, phrase))),
    };
  }

  function shared(left, right) {
    const phrases = left.topics.flatMap(group => {
      if (!right.topics.includes(group)) return [];
      return [group.find(phrase => has(right.normalized, phrase))];
    });
    const covered = new Set(phrases.flatMap(phrase => phrase.split(" ")));
    const words = [...right.words].filter(word => left.words.has(word) && !covered.has(word));
    return {phrases, words};
  }

  return {profile, shared, has};
})();
