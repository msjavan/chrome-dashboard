'use strict';
function mountCommerceTool(root, id, guideIntro) {
const CATS = {model:'طراحی مدل', market:'بازار و رقابت', sell:'فروش و بازاریابی', b2b:'B2B', now:'۱۴۰۵'};

const TOOLS = [
 {id:'type',  cat:'model',  ch:1, name:'تشخیص نوع و درجهٔ تجارت الکترونیک', en:'EC Type & Degree Finder', blurb:'طرف‌های معامله و درجهٔ دیجیتالی‌بودن محصول، فرایند و تحویل را وارد کنید تا نوع (B2C، B2B…) و «خالص یا ناقص» بودن مشخص شود.', src:'کتاب: بخش‌های ۱-۱ و ۱-۲، شکل ۱-۱ (سه بعد مکعب تجارت الکترونیک) و طبقه‌بندی بر اساس طبیعت معاملات.'},
 {id:'canvas',cat:'model',  ch:1, name:'بوم مدل کسب‌وکار دیجیتال', en:'Business Model Canvas', blurb:'مشتری، پیشنهاد ارزش، فرایند، زنجیرهٔ تأمین، مدل درآمدی و هزینه را روی یک صفحه بنویسید؛ خودکار ذخیره می‌شود و خلاصه‌اش قابل‌کپی است.', src:'کتاب: بخش ۱-۵ (ساختار مدل کسب‌وکار، مدل‌های کسب درآمد، ارزش طرح پیشنهادی، هشت مدل اتمیک).'},
 {id:'ready', cat:'model',  ch:1, name:'سنجش آمادگی و موانع', en:'Readiness & Barriers Check', blurb:'پانزده گزاره دربارهٔ فنی، اعتماد، حقوقی، عملیات و بازار؛ نمرهٔ هر محور و نقطهٔ ضعف اصلی را ببینید.', src:'کتاب: بخش ۱-۶ (مزایا و محدودیت‌های فنی و غیرفنی). گزاره‌ها جمع‌بندی همین فهرست‌اند و به شرایط امروز نزدیک شده‌اند.', now:true},
 {id:'auction',cat:'market',ch:2, name:'انتخابگر حراج و قیمت‌گذاری پویا', en:'Auction & Dynamic Pricing Selector', blurb:'بر اساس تعداد خریدار و فروشنده و هدف شما، مکانیسم مناسب (مذاکره، حراج، مناقصه، بورس) و ریسک‌هایش را پیشنهاد می‌دهد.', src:'کتاب: بخش‌های ۲-۵ و ۲-۶ (چهار ساختار قیمت‌گذاری پویا، حراج‌های الکترونیکی) و بخش ۶-۵. توصیه‌های تکمیلی، رویهٔ رایج‌اند نه متن کتاب.'},
 {id:'porter',cat:'market', ch:2, name:'پنج نیروی پورتر در اقتصاد دیجیتال', en:'Porter Five Forces, Digital Edition', blurb:'شدت هر نیرو را در صنعت خود بسنجید و ببینید اینترنت کجا فشار را بالا برده است.', src:'کتاب: بخش ۲-۸ (رقابت در اقتصاد دیجیتال، عوامل رقابتی، تحلیل رقابت پورتر).'},
 {id:'launch',cat:'sell',   ch:3, name:'چک‌لیست راه‌اندازی فروشگاه آنلاین', en:'E-Store Launch Checklist', blurb:'۲۶ گام از کاتالوگ و سبد خرید تا پرداخت، تحویل و سنجش؛ تیک‌ها در مرورگر ذخیره می‌شوند.', src:'کتاب: فصل‌های ۲ و ۳ (کاتالوگ، سبد خرید، ویژگی‌های خرده‌فروشی موفق) و فصل ۴ (بازاریابی). موارد ایران با برچسب مشخص‌اند و باید با مرجع رسمی تطبیق شوند.'},
 {id:'funnel',cat:'sell',   ch:4, name:'ماشین‌حساب قیف فروش و اقتصاد واحد', en:'Funnel & Unit Economics', blurb:'از بودجهٔ تبلیغ و نرخ تبدیل تا هزینهٔ جذب مشتری، ارزش طول عمر و نقطهٔ سربه‌سر؛ همراه مبدل CPM، CPC و CPA.', src:'کتاب: بخش‌های ۴-۷ و ۴-۸ (روش‌های تبلیغات برخط و مدل‌های قیمت‌گذاری آن). فرمول‌ها استاندارد مالی بازاریابی‌اند.'},
 {id:'ads',   cat:'sell',   ch:4, name:'انتخابگر روش تبلیغات و سطح بازاریابی', en:'Ad Method & Marketing Level Selector', blurb:'هدف، بودجه و مخاطب را بدهید تا روش‌های برتر از فهرست کتاب (و معادل امروزی‌شان) با دلیل ردیف شوند.', src:'کتاب: بخش‌های ۴-۳، ۴-۸ و ۴-۹ (بازاریابی انبوه تا یک‌به‌یک، بنر، ایمیل، موتور جستجو، عضو وابسته، ویروسی…). دو روش ۱۴۰۵ بر پایهٔ داده‌های WARC اضافه شده‌اند.', now:true},
 {id:'b2bmap',cat:'b2b',    ch:5, name:'ماتریس B2B: مدل و بازار مناسب', en:'B2B Model & Exchange Matrix', blurb:'نقش، نوع کالا و نوع خرید را انتخاب کنید تا خانهٔ ماتریس، مدل فروش یا تدارکات و نوع بورس مناسب پیدا شود.', src:'کتاب: بخش‌های ۵-۱، ۶-۱ و ۶-۴ (ماتریس انواع بورس، بورس شخص ثالث در برابر کنسرسیوم).'},
 {id:'eproc', cat:'b2b',    ch:5, name:'ماشین‌حساب صرفهٔ تدارکات الکترونیکی', en:'E-Procurement Savings', blurb:'صرفه‌جویی فرایندی و قیمتی، زمان بازگشت سرمایه و کاهش زمان چرخه را حساب کنید؛ با نمونهٔ ام‌اس‌مارکت مایکروسافت.', src:'کتاب: بخش‌های ۵-۵ تا ۵-۷ (تدارکات الکترونیکی، حراج معکوس، بازار داخلی) و مورد کاوی ام‌اس‌مارکت.'},
 {id:'exchange',cat:'b2b',  ch:6, name:'ارزیابی پایداری بورس و بازار الکترونیکی', en:'Exchange Viability Scorecard', blurb:'پنج عامل کلیدی موفقیت بورس‌ها را نمره بدهید و ریسک شکست را بسنجید.', src:'کتاب: بخش ۶-۱۰ (فاکتورهای اصلی موفقیت در بورس‌ها) و ریسک‌های بورس برای خریدار و فروشنده.'},
 {id:'agent', cat:'now',    ch:4, name:'آمادگی برای خرید با عامل هوشمند', en:'Agentic Commerce Readiness', blurb:'ده اقدام برای اینکه فروشگاه شما در جست‌وجو و خرید با دستیارهای هوش مصنوعی دیده و درست معرفی شود.', src:'راهنمای عملی این سایت، نه ادعای کتاب. زمینهٔ آمار: Adobe، Coveo، Deloitte و Gartner (بخش به‌روزرسانی). در کتاب، نمونهٔ نزدیک «عامل‌های نرم‌افزاری» است (بخش‌های ۴-۱۱ و ۵-۹).', now:true}
];

const $ = (s, r = root) => r.querySelector(s);
const $$ = (s, r = root) => [...r.querySelectorAll(s)];
const fa = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
const fmt = (n, d = 0) => (isFinite(n) ? fa(Number(n).toLocaleString('en-US', {maximumFractionDigits: d}).replace(/,/g, '٬').replace(/\./g, '٫')) : '—');
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const mem = {};
const S = {
  get(k, d) { try { const v = localStorage.getItem('ecbox_' + k); return v == null ? (k in mem ? mem[k] : d) : JSON.parse(v); } catch (e) { return k in mem ? mem[k] : d; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem('ecbox_' + k, JSON.stringify(v)); } catch (e) {} }
};
function toast(msg) { const t = $('#toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2200); }
async function copyText(txt) {
  try { await navigator.clipboard.writeText(txt); toast('کپی شد'); }
  catch (e) { toast('کپی خودکار ممکن نشد؛ متن را دستی انتخاب کنید'); }
}
const seg = (name, opts, sel) => `<div class="seg">${opts.map(([v, l]) => `<label><input type="radio" name="${name}" value="${v}"${String(v) === String(sel) ? ' checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
const val = (body, name) => { const e = $(`[name="${name}"]:checked`, body); return e ? e.value : null; };
const sel = (name, opts, cur) => `<select name="${name}">${opts.map(([v, l]) => `<option value="${v}"${String(v) === String(cur) ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
const rng = (name, min, max, cur) => `<div class="rng"><input type="range" name="${name}" min="${min}" max="${max}" value="${cur}"><output>${fa(cur)}</output></div>`;
function syncRanges(body) { $$('input[type=range]', body).forEach(r => { const o = r.parentNode.querySelector('output'); if (o) o.textContent = fa(r.value); }); }
const tone = p => p >= 70 ? 'good' : p >= 40 ? 'mid' : 'low';
function checklist(body, key, groups, resEl) {
  const saved = S.get(key, {});
  let total = 0;
  body.innerHTML = '<div class="prog"><i id="cp"></i></div><div id="cpt" class="bench-intro"></div>' + groups.map((g, gi) => `<div class="cl-group"><h4>${g[0]}</h4>${g[1].map((it, i) => { total++; const id = `${gi}_${i}`; return `<label class="cl-item"><input type="checkbox" data-k="${id}"${saved[id] ? ' checked' : ''}><span>${it[0]}${it[1] ? ` <em class="ir">${it[1]}</em>` : ''}</span></label>`; }).join('')}</div>`).join('') + '<button class="btn btn-line btn-sm" id="clReset" type="button">پاک کردن تیک‌ها</button>';
  const upd = () => {
    const st = {}; let n = 0;
    $$('input[type=checkbox]', body).forEach(c => { if (c.checked) { st[c.dataset.k] = 1; n++; } });
    S.set(key, st);
    $('#cp', body).style.width = Math.round(n / total * 100) + '%';
    $('#cpt', body).textContent = `${fa(n)} از ${fa(total)} گام انجام شده (${fa(Math.round(n / total * 100))}٪)`;
  };
  body.oninput = upd; upd();
  $('#clReset', body).onclick = () => { $$('input[type=checkbox]', body).forEach(c => c.checked = false); upd(); };
}

/* ===== TOOL IMPLEMENTATIONS ===== */
const IMPL = {};

/* 1. type */
IMPL.type = {intro: 'طرف‌های معامله و میزان دیجیتالی‌بودن سه بعد (محصول، فرایند، تحویل) را مشخص کنید. در کتاب، اگر هر سه دیجیتال باشند تجارت الکترونیک «خالص» و اگر فقط بخشی باشد «ناقص» است.',
 render(body) {
  const P = [['B', 'کسب‌وکار'], ['C', 'مصرف‌کننده / فرد'], ['G', 'دولت']];
  body.innerHTML = `<div class="form-grid">
   <div class="fld"><span class="lb">فروشنده / ارائه‌دهنده</span>${sel('a', P, 'B')}</div>
   <div class="fld"><span class="lb">خریدار / دریافت‌کننده</span>${sel('b', P, 'C')}</div></div>
   <div class="q-row"><div class="qt">۱) محصول یا خدمت چیست؟</div>${seg('d1', [[0, 'فیزیکی'], [1, 'دیجیتال']], 0)}</div>
   <div class="q-row"><div class="qt">۲) فرایند (سفارش، پرداخت، تأیید) چگونه است؟</div>${seg('d2', [[0, 'دستی / حضوری'], [1, 'دیجیتال']], 1)}</div>
   <div class="q-row"><div class="qt">۳) تحویل چگونه است؟</div>${seg('d3', [[0, 'فیزیکی (پست، پیک)'], [1, 'دیجیتال']], 0)}</div>
   <div class="result" id="res"></div>`;
  const NAMES = {BB: 'B2B (شرکت–شرکت)', BC: 'B2C (شرکت–مصرف‌کننده)', BG: 'B2G (شرکت–دولت)', CB: 'C2B (مصرف‌کننده–شرکت)', CC: 'C2C (مصرف‌کننده–مصرف‌کننده)', CG: 'C2G (فرد–دولت)', GB: 'G2B (دولت–شرکت)', GC: 'G2C (دولت–شهروند)', GG: 'G2G (دولت–دولت)'};
  const EX = {BB: 'مثل تدارکات الکترونیکی و بورس‌های فصل ۵ و ۶', BC: 'مثل آمازون و بلونیل در فصل ۳', CC: 'مثل حراج‌ها و بازار دست‌دوم', CB: 'مثل مناقصهٔ معکوس مصرف‌کننده (قیمت را خودتان بگویید)', BG: 'مثل مناقصه‌های الکترونیکی دولتی', GC: 'دولت الکترونیک (خدمات به شهروند)', GB: 'مثل مالیات و مجوز برخط', CG: 'مثل اظهار درآمد توسط فرد', GG: 'مثل تبادل داده بین سازمان‌ها'};
  const calc = () => {
    const k = val0(body, 'a') + val0(body, 'b'), d = +val(body, 'd1') + +val(body, 'd2') + +val(body, 'd3');
    const deg = d === 3 ? ['تجارت الکترونیک خالص', 'good', 'هر سه بعد دیجیتال است؛ فروش یک نرم‌افزار یا کتاب الکترونیکی با پرداخت برخط مثال خوبی است.'] : d === 0 ? ['تجارت سنتی', 'low', 'هیچ بعدی دیجیتال نیست. هنوز تجارت الکترونیک نیست؛ شروع را از فرایند سفارش و پرداخت بگیرید.'] : ['تجارت الکترونیک ناقص', 'mid', `${fa(d)} بعد از ۳ دیجیتال است. مثل خرید رایانه از وب‌سایت و تحویل با پست. برای حرکت به سمت «خالص» ببینید کدام بعد را می‌شود دیجیتال کرد.`];
    const r = $('#res', body); r.className = 'result ' + deg[1];
    r.innerHTML = `<h4>${NAMES[k]} <span class="pill info">${deg[0]}</span></h4><p>${EX[k]}.</p><p>${deg[2]}</p><div class="bars"><div class="bar-row"><span>درجهٔ دیجیتالی</span><div class="tr"><div class="fl" style="width:${d / 3 * 100}%"></div></div><span>${fa(d)}/۳</span></div></div>`;
  };
  body.oninput = calc; calc();
 }};

/* 2. canvas */
const CANVAS = [['cust', 'مشتری', 'چه کسانی؟ در چه بخش‌هایی؟'], ['vp', 'پیشنهاد ارزش', 'چه مشکلی را برایشان حل می‌کنید یا چه منفعتی (ملموس/ناملموس) می‌دهید؟'], ['chan', 'کانال و تماس', 'وب‌سایت، اپ، بازار آنلاین، شبکه اجتماعی، فروش حضوری…'], ['rev', 'مدل درآمد', 'فروش، کارمزد، اشتراک، تبلیغات، کارمزد پیوند، مجوز…'], ['proc', 'فرایندهای کلیدی', 'سفارش، پرداخت، تحویل، پشتیبانی'], ['res', 'منابع و شرکا', 'فناوری، تیم، تأمین‌کننده، لجستیک، درگاه پرداخت'], ['cost', 'ساختار هزینه', 'ثابت و متغیر، جذب مشتری، لجستیک'], ['comp', 'رقبا و مزیت', 'چه کسی همین کار را می‌کند و چرا شما؟']];
IMPL.canvas = {intro: 'هشت بلوک را کوتاه پر کنید. متن‌ها فقط در همین مرورگر ذخیره می‌شوند. هر بلوک به شش مؤلفهٔ «ساختار مدل کسب‌وکار» کتاب نزدیک است: مشتری، محصول، فرایند، منابع، زنجیرهٔ تأمین، درآمد/هزینه.',
 render(body) {
  const st = S.get('canvas', {});
  body.innerHTML = `<div class="form-grid">${CANVAS.map(c => `<div class="fld"><label for="cv_${c[0]}">${c[1]}</label><textarea id="cv_${c[0]}" data-k="${c[0]}" placeholder="${c[2]}">${esc(st[c[0]] || '')}</textarea></div>`).join('')}</div>
  <div class="result" id="res"></div><div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn btn-solid btn-sm" id="cvCopy" type="button">کپی خلاصه</button><button class="btn btn-line btn-sm" id="cvClear" type="button">پاک کردن</button></div>`;
  const text = () => CANVAS.map(c => `${c[1]}: ${($(`#cv_${c[0]}`, body).value || '—').trim()}`).join('\n');
  const upd = () => {
    const o = {}; let n = 0;
    $$('textarea', body).forEach(t => { o[t.dataset.k] = t.value; if (t.value.trim()) n++; });
    S.set('canvas', o);
    const r = $('#res', body); r.className = 'result ' + (n >= 7 ? 'good' : n >= 4 ? 'mid' : '');
    const missing = CANVAS.filter(c => !($(`#cv_${c[0]}`, body).value || '').trim()).map(c => c[1]);
    r.innerHTML = `<h4>${fa(n)} از ${fa(CANVAS.length)} بلوک پر شده</h4><p>${missing.length ? 'هنوز خالی: ' + missing.join('، ') : 'بوم کامل است؛ حالا بررسی کنید پیشنهاد ارزش با مدل درآمد و ساختار هزینه می‌خواند.'}</p>`;
  };
  body.oninput = upd; upd();
  $('#cvCopy', body).onclick = () => copyText(text());
  $('#cvClear', body).onclick = () => { $$('textarea', body).forEach(t => t.value = ''); upd(); };
 }};

/* 3. ready */
const READY = [['فنی', ['زیرساخت سایت یا اپ پایدار و امن است (سرعت، SSL، پشتیبان‌گیری)', 'موجودی، سفارش و فروش به‌هم متصل‌اند', 'پرداخت الکترونیکی آماده و آزموده شده است'], 'ظرفیت فنی'], ['اعتماد', ['نشانی، تماس و هویت کسب‌وکار شفاف است', 'سیاست بازگشت و گارانتی روشن است', 'نظر و امتیاز مشتریان نمایش داده می‌شود'], 'اعتماد مشتری'], ['حقوقی', ['مجوز یا ثبت رسمی کسب‌وکار دارید', 'شرایط استفاده و حریم خصوصی نوشته شده است', 'با قوانین مالیات و حمایت از مصرف‌کننده آشنایید'], 'الزامات حقوقی'], ['عملیات', ['تحویل و لجستیک قابل‌اتکا دارید', 'پشتیبانی با زمان پاسخ مشخص دارید', 'کسی مسئول به‌روزرسانی کاتالوگ و محتواست'], 'عملیات'], ['بازار', ['مشتری هدف را دقیق می‌شناسید', 'پیشنهاد ارزش یا مزیت مشخص دارید', 'ترافیک و نرخ تبدیل را می‌سنجید'], 'بازار']];
IMPL.ready = {intro: 'کتاب محدودیت‌های فنی و غیرفنی را فهرست می‌کند. هر گزاره را با «نه / تا حدی / بله» جواب دهید.',
 render(body) {
  const st = S.get('ready', {});
  body.innerHTML = READY.map((g, gi) => `<div class="cl-group"><h4>${g[0]}</h4>${g[1].map((t, i) => `<div class="q-row"><div class="qt">${t}</div>${seg(`r${gi}_${i}`, [[0, 'نه'], [1, 'تا حدی'], [2, 'بله']], st[`r${gi}_${i}`] ?? 0)}</div>`).join('')}</div>`).join('') + '<div class="result" id="res"></div>';
  const calc = () => {
    const ax = READY.map((g, gi) => { let s = 0; g[1].forEach((_, i) => s += +val(body, `r${gi}_${i}`)); return [g[2], Math.round(s / 6 * 100)]; });
    const st2 = {}; READY.forEach((g, gi) => g[1].forEach((_, i) => st2[`r${gi}_${i}`] = +val(body, `r${gi}_${i}`))); S.set('ready', st2);
    const tot = Math.round(ax.reduce((a, b) => a + b[1], 0) / ax.length), weak = [...ax].sort((a, b) => a[1] - b[1])[0];
    const r = $('#res', body); r.className = 'result ' + tone(tot);
    r.innerHTML = `<div class="big">${fa(tot)}٪</div><h4>${tot >= 70 ? 'آمادهٔ شروع جدی' : tot >= 40 ? 'آماده با اصلاح چند نقطه' : 'پیش از شروع پایه‌ها را بسازید'}</h4><div class="bars">${ax.map(a => `<div class="bar-row"><span>${a[0]}</span><div class="tr"><div class="fl" style="width:${a[1]}%"></div></div><span>${fa(a[1])}٪</span></div>`).join('')}</div><p style="margin-top:10px">ضعیف‌ترین محور: <b>${weak[0]}</b>. کارهای این محور را اول انجام دهید.</p>`;
  };
  body.oninput = calc; calc();
 }};

/* 4. auction */
IMPL.auction = {intro: 'چهار ساختار قیمت‌گذاری پویای فصل ۲: یک‌به‌یک، یک فروشنده–چند خریدار، یک خریدار–چند فروشنده، چند–چند. توصیه‌های تکمیلی رویهٔ رایج‌اند.',
 render(body) {
  body.innerHTML = `<div class="form-grid">
   <div class="fld"><span class="lb">تعداد فروشنده</span>${sel('s', [['1', 'یک (یا چند، ولی می‌خواهم یک نفر بفروشد)'], ['n', 'چند']], '1')}</div>
   <div class="fld"><span class="lb">تعداد خریدار</span>${sel('b', [['1', 'یک'], ['n', 'چند']], 'n')}</div>
   <div class="fld"><span class="lb">کالا</span>${sel('i', [['u', 'منحصربه‌فرد / کمیاب'], ['m', 'چند واحد مشابه'], ['p', 'فاسدشدنی / مهلت‌دار']], 'u')}</div>
   <div class="fld"><span class="lb">هدف اصلی</span>${sel('g', [['hi', 'بیشترین قیمت فروش'], ['lo', 'کمترین قیمت خرید'], ['sp', 'سرعت معامله'], ['fx', 'رابطه و قرارداد بلندمدت']], 'hi')}</div></div><div class="result" id="res"></div>`;
  const calc = () => {
    const s = val0(body, 's'), b = val0(body, 'b'), it = val0(body, 'i'), g = val0(body, 'g');
    let t, why, risk;
    if (s === '1' && b === '1') { t = 'مذاکرهٔ برخط / معامله پایاپای'; why = 'با یک طرف مقابل، گفت‌وگوی یک‌به‌یک و قیمت متغیر مناسب است. اگر قرارداد بلندمدت می‌خواهید، شرایط را مکتوب و ساختاریافته کنید.'; risk = 'قدرت چانه‌زنی یک‌طرفه و زمان‌بر بودن.'; }
    else if (s === '1' && b === 'n') {
      if (g === 'sp' || it === 'p') { t = 'حراج سقوط آزاد یا هلندی (قیمت نزولی)'; why = 'اولین خریداری که قیمت را بپذیرد می‌خرد؛ برای کالای فاسدشدنی یا مهلت‌دار سریع‌ترین راه است.'; risk = 'ممکن است زیر ارزش واقعی بفروشید.'; }
      else if (it === 'm') { t = 'حراج یانکی (چند واحد مشابه)'; why = 'خریداران برای چند واحد با قیمت صعودی پیشنهاد می‌دهند.'; risk = 'برنده‌ها ممکن است قیمت متفاوتی بپردازند؛ شفاف توضیح دهید.'; }
      else { t = 'حراج انگلیسی (قیمت صعودی)'; why = 'برای کالای منحصربه‌فرد، رقابت خریداران قیمت را بالا می‌برد.'; risk = 'تقلب در پیشنهاد (شیلینگ) و پیشنهادهای غیرجدی؛ پیش‌شرط احراز هویت و ضمانت بگذارید.'; }
    }
    else if (s === 'n' && b === '1') { t = g === 'fx' ? 'مناقصهٔ بسته با تأمین‌کنندگان منتخب' : 'مناقصه / حراج معکوس'; why = 'یک خریدار درخواست می‌دهد و تأمین‌کنندگان برای فروش رقابت می‌کنند؛ در کتاب تا حدود ۱۵٪ صرفهٔ هزینه در نمونه‌ها دیده می‌شود (نه تضمین).'; risk = 'تمرکز صرف بر قیمت می‌تواند کیفیت و رابطه را فدا کند؛ مشخصات فنی را دقیق بنویسید.'; }
    else { t = 'بورس / بازار چند–چند (تطابق خودکار)'; why = 'خریداران و فروشندگان زیاد، قیمت با عرضه و تقاضا شکل می‌گیرد. معمولاً به واسطهٔ بازار و حجم کافی معامله نیاز دارد.'; risk = 'کتاب نرخ بالای شکست بورس‌ها را گزارش می‌کند؛ پیش از ساخت، ابزار «ارزیابی پایداری بورس» را اجرا کنید.'; }
    const r = $('#res', body); r.className = 'result good';
    r.innerHTML = `<h4>${t}</h4><p>${why}</p><p><span class="pill warn">ریسک</span> ${risk}</p>`;
  };
  body.oninput = calc; calc();
 }};
const val0 = (body, n) => { const e = $(`[name="${n}"]`, body); return e ? e.value : null; };

/* 5. porter */
const FORCES = [['rivals', 'رقابت میان رقبا', 'اینترنت مقایسهٔ قیمت را آسان و رقابت را تندتر می‌کند'], ['newc', 'تهدید ورود رقیب جدید', 'هزینهٔ ورود به فروش برخط معمولاً پایین‌تر است'], ['subs', 'تهدید جانشین', 'خدمات دیجیتال می‌توانند محصول فیزیکی را کنار بزنند'], ['buyer', 'قدرت چانه‌زنی خریدار', 'جستجو و مقایسه تقریباً بی‌هزینه است'], ['supp', 'قدرت چانه‌زنی تأمین‌کننده', 'تأمین‌کنندهٔ بزرگ یا انحصاری هنوز قدرت دارد']];
IMPL.porter = {intro: 'برای هر نیرو شدت را از ۱ (ضعیف) تا ۵ (بسیار قوی) تعیین کنید. نمرهٔ بالا یعنی فشار بیشتر روی سودآوری شما.',
 render(body) {
  const st = S.get('porter', {});
  body.innerHTML = `<div class="form-grid">${FORCES.map(f => `<div class="fld"><label>${f[1]}</label>${rng(f[0], 1, 5, st[f[0]] || 3)}<span class="hint">${f[2]}</span></div>`).join('')}</div><div class="result" id="res"></div>`;
  const calc = () => {
    syncRanges(body);
    const v = FORCES.map(f => [f[1], +val0(body, f[0])]); const o = {}; FORCES.forEach((f, i) => o[f[0]] = v[i][1]); S.set('porter', o);
    const avg = v.reduce((a, b) => a + b[1], 0) / 5, top = [...v].sort((a, b) => b[1] - a[1])[0];
    const r = $('#res', body); r.className = 'result ' + (avg < 2.6 ? 'good' : avg < 3.6 ? 'mid' : 'low');
    r.innerHTML = `<h4>فشار کلی صنعت: ${fa(avg.toFixed(1))} از ۵ <span class="pill ${avg < 2.6 ? 'ok' : avg < 3.6 ? 'warn' : 'bad'}">${avg < 2.6 ? 'جذاب' : avg < 3.6 ? 'متوسط' : 'پرفشار'}</span></h4><div class="bars">${v.map(a => `<div class="bar-row"><span>${a[0]}</span><div class="tr"><div class="fl" style="width:${a[1] * 20}%"></div></div><span>${fa(a[1])}</span></div>`).join('')}</div><p style="margin-top:10px">بزرگ‌ترین فشار: <b>${top[0]}</b>. راهبردتان باید پاسخ مشخصی به همین نیرو داشته باشد (تمایز، هزینهٔ پایین‌تر یا تمرکز بر بخش خاص).</p>`;
  };
  body.oninput = calc; calc();
 }};

/* 6. launch */
IMPL.launch = {intro: 'گام‌ها را تیک بزنید. برچسب «ایران» یعنی نیاز به تطبیق با مرجع رسمی دارد؛ این سایت ادعای حقوقی نمی‌کند.',
 render(body) {
  checklist(body, 'launch', [
   ['کاتالوگ و محصول', [['فهرست محصولات با نام، عکس و ویژگی‌های روشن'], ['جستجو و دسته‌بندی که مشتری بتواند محصول را پیدا کند'], ['قیمت و موجودی همیشه به‌روز'], ['مقایسه یا راهنمای انتخاب برای محصولات پیچیده'], ['اطلاعات هزینهٔ ارسال و مالیات پیش از پرداخت']]],
   ['سبد و پرداخت', [['سبد خرید که محصول را نگه دارد و ساده ویرایش شود'], ['پرداخت با حداقل مرحله و حداقل فیلد'], ['خرید مهمان (بدون اجبار به ثبت‌نام)'], ['درگاه پرداخت معتبر', 'ایران'], ['صفحهٔ تأیید سفارش و ایمیل/پیامک تأیید'], ['آزمون پرداخت در موبایل']]],
   ['تحویل و پشتیبانی', [['گزینه‌های تحویل و زمان تقریبی'], ['پیگیری وضعیت سفارش'], ['روند بازگرداندن کالا و بازپرداخت'], ['پشتیبانی با زمان پاسخ مشخص'], ['پرسش‌های متداول']]],
   ['اعتماد و حقوقی', [['اطلاعات تماس، نشانی و هویت کسب‌وکار'], ['شرایط استفاده و سیاست حریم خصوصی'], ['نماد اعتماد الکترونیکی (اینماد)', 'ایران'], ['رعایت قانون تجارت الکترونیکی و حقوق مصرف‌کننده', 'ایران'], ['امنیت سایت: SSL، به‌روزرسانی، پشتیبان‌گیری']]],
   ['بازاریابی و سنجش', [['روش‌های جذب ترافیک برای ماه اول (جستجو، ایمیل، شبکه‌ها…)'], ['ابزار تحلیل: ترافیک، نرخ تبدیل، رهاشدن سبد'], ['هدف عددی اول (سفارش در ماه یا هزینهٔ جذب مشتری)']]]
  ]);
 }};

/* 7. funnel */
IMPL.funnel = {intro: 'اعداد خود را وارد کنید (مقادیر پیش‌فرض فقط نمونه‌اند). مبلغ‌ها را به یک واحد (مثلاً تومان) بدهید.',
 render(body) {
  const st = S.get('funnel', {bud: 50000000, cpc: 4000, cvr: 2, aov: 800000, gm: 30, rep: 1.5, cm: 20000, ctr: 1});
  const f = (n, l, h, step) => `<div class="fld"><label>${l}</label><input type="number" name="${n}" value="${st[n]}" min="0" step="${step || 'any'}"><span class="hint">${h || ''}</span></div>`;
  body.innerHTML = `<div class="form-grid">${f('bud', 'بودجهٔ تبلیغ ماهانه', 'کل هزینهٔ تبلیغ')}${f('cpc', 'هزینهٔ هر کلیک (CPC)')}${f('cvr', 'نرخ تبدیل بازدید به سفارش (٪)', '', 0.1)}${f('aov', 'میانگین ارزش سفارش')}${f('gm', 'حاشیهٔ سود ناخالص (٪)', 'پیش از هزینهٔ تبلیغ')}${f('rep', 'تعداد سفارش در طول عمر مشتری', 'اولین سفارش هم حساب شود', 0.1)}</div><div class="result" id="res"></div>
   <h4 style="margin:18px 0 6px;font-size:.9rem">مبدل CPM ← CPC ← CPA</h4><div class="form-grid">${f('cm', 'هزینهٔ هر هزار نمایش (CPM)')}${f('ctr', 'نرخ کلیک (CTR، ٪)', '', 0.1)}</div><div class="result" id="res2"></div>`;
  const calc = () => {
    const g = n => +val0(body, n) || 0, o = {}; ['bud', 'cpc', 'cvr', 'aov', 'gm', 'rep', 'cm', 'ctr'].forEach(n => o[n] = g(n)); S.set('funnel', o);
    const visits = o.cpc > 0 ? o.bud / o.cpc : 0, orders = visits * o.cvr / 100, rev = orders * o.aov, cac = orders > 0 ? o.bud / orders : NaN;
    const gp1 = o.aov * o.gm / 100, ltv = gp1 * o.rep, ratio = cac > 0 ? ltv / cac : NaN, profit1 = orders * gp1 - o.bud, be = o.gm > 0 ? 100 / o.gm : NaN;
    const r = $('#res', body); r.className = 'result ' + (isNaN(ratio) ? '' : ratio >= 3 ? 'good' : ratio >= 1 ? 'mid' : 'low');
    r.innerHTML = `<div class="kpis"><div class="kpi"><div class="v">${fmt(visits)}</div><div class="l">بازدید</div></div><div class="kpi"><div class="v">${fmt(orders, 1)}</div><div class="l">سفارش</div></div><div class="kpi"><div class="v">${fmt(rev)}</div><div class="l">فروش</div></div><div class="kpi"><div class="v">${fmt(cac)}</div><div class="l">هزینهٔ جذب مشتری (CAC)</div></div><div class="kpi"><div class="v">${fmt(ltv)}</div><div class="l">سود ناخالص طول عمر (LTV)</div></div><div class="kpi ${ratio >= 3 ? 'ok' : ratio >= 1 ? 'warn' : 'bad'}"><div class="v">${isNaN(ratio) ? '—' : fa(ratio.toFixed(1))}</div><div class="l">LTV ÷ CAC</div></div><div class="kpi ${profit1 >= 0 ? 'ok' : 'bad'}"><div class="v">${fmt(profit1)}</div><div class="l">سود سفارش اول پس از تبلیغ</div></div><div class="kpi"><div class="v">${fmt(be, 1)}×</div><div class="l">ROAS سربه‌سر سفارش اول</div></div></div><p style="margin-top:10px">${isNaN(ratio) ? 'برای نتیجه ورودی‌ها را کامل کنید.' : ratio >= 3 ? 'نسبت LTV به CAC سالم است (قاعدهٔ رایج ≥ ۳؛ حدّ تجربی، نه قانون).' : ratio >= 1 ? 'مرز سودآوری است؛ نرخ تبدیل، ارزش سفارش یا تکرار خرید را بهبود دهید.' : 'جذب مشتری از ارزش او گران‌تر است؛ پیش از افزایش بودجه قیف را اصلاح کنید.'}</p>`;
    const cpcE = o.ctr > 0 ? o.cm / (1000 * o.ctr / 100) : NaN, cpa = o.cvr > 0 ? cpcE / (o.cvr / 100) : NaN;
    $('#res2', body).innerHTML = `<p>با این CPM و CTR: هزینهٔ هر کلیک ≈ <b>${fmt(cpcE)}</b>، و با نرخ تبدیل بالا، هزینهٔ هر اکتساب (CPA) ≈ <b>${fmt(cpa)}</b>.</p>`;
  };
  body.oninput = calc; calc();
 }};

/* 8. ads */
const METHODS = [
 ['بنر ثابت و پویا', {aw: 4, tr: 3, sl: 2, rt: 1, ld: 2}, 2, 'نمایش گسترده؛ نرخ کلیک معمولاً پایین است'],
 ['ایمیل (با رضایت مخاطب)', {aw: 2, tr: 3, sl: 4, rt: 5, ld: 4}, 1, 'ارزان و قابل‌سنجش؛ هرزنامه اعتبار را می‌سوزاند (فصل ۴)'],
 ['موتور جستجو (کلیدواژه)', {aw: 2, tr: 5, sl: 5, rt: 2, ld: 4}, 2, 'مخاطب با قصد خرید؛ هزینه با رقابت بالا می‌رود'],
 ['عضو وابسته (کارمزدی)', {aw: 2, tr: 3, sl: 5, rt: 1, ld: 3}, 1, 'فقط برای نتیجه می‌پردازید؛ نیاز به مدیریت شرکا'],
 ['بازاریابی ویروسی', {aw: 5, tr: 4, sl: 2, rt: 3, ld: 3}, 1, 'ارزان ولی کنترل کم؛ به محتوای ارزش‌دار نیاز دارد'],
 ['آگهی طبقه‌بندی‌شده', {aw: 2, tr: 3, sl: 3, rt: 1, ld: 3}, 1, 'مناسب خدمات و کالای مشخص'],
 ['اینترستیشیال', {aw: 4, tr: 3, sl: 2, rt: 1, ld: 1}, 3, 'جلب‌توجه بالا، اما می‌تواند مزاحم باشد'],
 ['مبادلهٔ بنر', {aw: 3, tr: 3, sl: 1, rt: 1, ld: 1}, 1, 'کم‌هزینه ولی کنترل کیفیت محدود'],
 ['تبلیغ در شبکه‌های اجتماعی', {aw: 5, tr: 4, sl: 3, rt: 3, ld: 3}, 2, 'هدف‌گیری مخاطب و فرمت‌های ویدیویی؛ در داده‌های WARC بزرگ‌ترین سهم تبلیغات جهان', true],
 ['رسانهٔ خرده‌فروشی (تبلیغ داخل بازار آنلاین)', {aw: 3, tr: 4, sl: 5, rt: 3, ld: 1}, 3, 'نزدیک‌ترین نقطه به خرید؛ نیازمند حضور در بازار آنلاین', true]
];
IMPL.ads = {intro: 'هدف، بودجه و مخاطب را بدهید. امتیازها داوری تقریبی بر پایهٔ ماهیت هر روش‌اند، نه نتیجهٔ آماری. روش‌های دارای برچسب «۱۴۰۵» در کتاب نیستند.',
 render(body) {
  body.innerHTML = `<div class="form-grid"><div class="fld"><span class="lb">هدف</span>${sel('g', [['aw', 'شناخته‌شدن'], ['tr', 'جذب بازدید'], ['sl', 'فروش مستقیم'], ['rt', 'حفظ و فروش مجدد'], ['ld', 'جمع‌آوری سرنخ']], 'sl')}</div>
   <div class="fld"><span class="lb">بودجه</span>${sel('bu', [['1', 'کم'], ['2', 'متوسط'], ['3', 'زیاد']], '2')}</div>
   <div class="fld"><span class="lb">مخاطب</span>${sel('au', [['m', 'عموم مردم'], ['s', 'چند بخش مشخص'], ['o', 'مشتریان شناخته‌شده']], 's')}</div>
   <div class="fld"><span class="lb">داده از مشتری</span>${sel('da', [['0', 'تقریباً هیچ'], ['1', 'مقداری'], ['2', 'غنی (سابقهٔ خرید، علایق)']], '1')}</div></div><div class="result" id="res"></div>`;
  const calc = () => {
    const g = val0(body, 'g'), bu = +val0(body, 'bu'), au = val0(body, 'au'), da = +val0(body, 'da');
    const sc = METHODS.map(m => ({m, s: m[1][g] * 2 + (3 - Math.abs(m[2] - bu)) + (['rt', 'ld'].includes(g) && da === 0 && m[0].includes('ایمیل') ? -2 : 0)})).sort((a, b) => b.s - a.s).slice(0, 4);
    const lvl = au === 'o' && da >= 1 ? ['بازاریابی یک‌به‌یک', 'مخاطب شناخته‌شده و داده دارید؛ پیشنهاد را برای هر فرد شخصی کنید (مثل توصیه‌گر نت‌فلیکس).'] : au === 'm' || da === 0 ? ['بازاریابی انبوه', 'مخاطب پراکنده یا داده کم است؛ یک پیام برای همه، و همزمان شروع به جمع‌آوری داده کنید.'] : ['تقسیم‌بندی بازار', 'برای هر بخش پیام و پیشنهاد جدا بسازید.'];
    const r = $('#res', body); r.className = 'result good';
    r.innerHTML = `<h4>سطح پیشنهادی: ${lvl[0]}</h4><p>${lvl[1]}</p><ul>${sc.map(x => `<li><b>${x.m[0]}</b>${x.m[4] ? ' <span class="pill bad">۱۴۰۵</span>' : ''}: ${x.m[3]}.</li>`).join('')}</ul>`;
  };
  body.oninput = calc; calc();
 }};

/* 9. b2bmap */
IMPL.b2bmap = {intro: 'ماتریس فصل ۶ (کاپلان–ساونی): نوع کالا (مستقیم یا غیرمستقیم) در برابر روش خرید (راهبردی یا نقطه‌ای).',
 render(body) {
  body.innerHTML = `<div class="form-grid"><div class="fld"><span class="lb">نقش شما</span>${sel('role', [['sell', 'فروشنده'], ['buy', 'خریدار'], ['mid', 'می‌خواهم بازار بسازم']], 'buy')}</div>
   <div class="fld"><span class="lb">کالا</span>${sel('it', [['dir', 'مستقیم (در محصول مصرف می‌شود)'], ['ind', 'غیرمستقیم / MRO (لوازم عملیاتی)']], 'ind')}</div>
   <div class="fld"><span class="lb">روش خرید</span>${sel('how', [['str', 'راهبردی (قرارداد و رابطه)'], ['spot', 'نقطه‌ای (فوری، قیمت بازار)']], 'str')}</div>
   <div class="fld"><span class="lb">ساختار بازار</span>${sel('mk', [['frag', 'پراکنده (خریدار و فروشنده زیاد)'], ['conc', 'متمرکز (چند بازیگر بزرگ)']], 'frag')}</div></div><div class="matrix" id="mx"></div><div class="result" id="res"></div>`;
  const CELLS = {'ind_str': ['هاب MRO', 'سمت خریدار: کاتالوگ تجمیعی لوازم عملیاتی با قرارداد'], 'ind_spot': ['مدیر بهره‌وری (Yield manager)', 'کالا و خدمات غیرمستقیم برای تأمین فوری؛ ظرفیت مازاد'], 'dir_str': ['هاب کاتالوگ', 'مواد مستقیم با قرارداد بلندمدت و کاتالوگ'], 'dir_spot': ['بورس (Exchange)', 'کالای مستقیم با قیمت پویا، مناقصه و حراج']};
  const calc = () => {
    const k = val0(body, 'it') + '_' + val0(body, 'how'), role = val0(body, 'role'), mk = val0(body, 'mk');
    $('#mx', body).innerHTML = Object.keys(CELLS).map(c => `<div class="mx${c === k ? ' on' : ''}"><b>${CELLS[c][0]}</b>${CELLS[c][1]}</div>`).join('');
    const model = role === 'sell' ? 'مدل سمت فروشنده: کاتالوگ الکترونیکی (حتی خصوصی برای هر مشتری)، حراج برای ظرفیت مازاد و مذاکرهٔ یک‌به‌یک؛ مراقب تعارض کانال با توزیع‌کنندگان باشید.' : role === 'buy' ? 'مدل سمت خریدار: تدارکات الکترونیکی، حراج معکوس برای قیمت، و بازار داخلی برای خرید غیرمستقیم کارکنان.' : 'مدل بازارساز: واسطهٔ شخص ثالث یا کنسرسیوم.';
    const own = mk === 'frag' ? 'بازار پراکنده با بورس شخص ثالث بهتر می‌خواند.' : 'بازار متمرکز را کنسرسیوم صنعت بهتر پوشش می‌دهد (اما مراقب نگرانی‌های رقابتی و بی‌اعتمادی رقبای بیرون کنسرسیوم باشید).';
    const r = $('#res', body); r.className = 'result good';
    r.innerHTML = `<h4>خانهٔ شما: ${CELLS[k][0]}</h4><p>${model}</p>${role === 'mid' ? `<p>${own}</p>` : ''}`;
  };
  body.oninput = calc; calc();
 }};

/* 10. eproc */
IMPL.eproc = {intro: 'صرفهٔ فرایندی (هزینهٔ هر سفارش) را از صرفهٔ قیمتی (مناقصه و اطلاعات بهتر) جدا ببینید. دکمهٔ نمونه، عددهای ام‌اس‌مارکت مایکروسافت را از کتاب می‌گذارد.',
 render(body) {
  const st = S.get('eproc', {orders: 100000, c0: 60, c1: 5, spend: 0, ps: 0, impl: 0, run: 0, d0: 10, d1: 2});
  const f = (n, l, h) => `<div class="fld"><label>${l}</label><input type="number" name="${n}" value="${st[n]}" min="0" step="any"><span class="hint">${h || ''}</span></div>`;
  body.innerHTML = `<div class="form-grid">${f('orders', 'تعداد سفارش در سال')}${f('c0', 'هزینهٔ هر سفارش، پیش از اجرا')}${f('c1', 'هزینهٔ هر سفارش، پس از اجرا')}${f('spend', 'خرید سالانهٔ مشمول', 'برای صرفهٔ قیمتی')}${f('ps', 'صرفهٔ قیمتی انتظاری (٪)', 'با احتیاط، مثلاً ۲ تا ۵')}${f('impl', 'هزینهٔ راه‌اندازی (یک‌بار)')}${f('run', 'هزینهٔ سالانهٔ اجرا')}${f('d0', 'زمان چرخهٔ خرید پیش از اجرا (روز)')}${f('d1', 'زمان چرخهٔ خرید پس از اجرا (روز)')}</div>
   <button class="btn btn-line btn-sm" id="ms" type="button" style="margin-top:10px">نمونهٔ ام‌اس‌مارکت (۶۰ دلار ← حدود ۵ دلار)</button><div class="result" id="res"></div>`;
  const calc = () => {
    const g = n => +val0(body, n) || 0, o = {}; ['orders', 'c0', 'c1', 'spend', 'ps', 'impl', 'run', 'd0', 'd1'].forEach(n => o[n] = g(n)); S.set('eproc', o);
    const pr = o.orders * (o.c0 - o.c1), pc = o.spend * o.ps / 100, tot = pr + pc - o.run, pb = tot > 0 ? o.impl / tot * 12 : NaN, cyc = o.d0 > 0 ? (o.d0 - o.d1) / o.d0 * 100 : NaN;
    const r = $('#res', body); r.className = 'result ' + (tot > 0 ? 'good' : 'low');
    r.innerHTML = `<div class="kpis"><div class="kpi"><div class="v">${fmt(pr)}</div><div class="l">صرفهٔ فرایندی سالانه</div></div><div class="kpi"><div class="v">${fmt(pc)}</div><div class="l">صرفهٔ قیمتی سالانه</div></div><div class="kpi ${tot > 0 ? 'ok' : 'bad'}"><div class="v">${fmt(tot)}</div><div class="l">صرفهٔ خالص سالانه</div></div><div class="kpi"><div class="v">${isNaN(pb) ? '—' : fmt(pb, 1) + ' ماه'}</div><div class="l">بازگشت سرمایه</div></div><div class="kpi"><div class="v">${isNaN(cyc) ? '—' : fa(Math.round(cyc)) + '٪'}</div><div class="l">کاهش زمان چرخه</div></div></div><p style="margin-top:10px">${tot > 0 ? 'برآورد خوش‌بینانه نیست؛ بخشی از صرفه به پذیرش کاربران و رعایت خرید از کانال تعیین‌شده بستگی دارد.' : 'با این ورودی‌ها اجرا توجیه ندارد؛ هزینهٔ فعلی هر سفارش و حجم را بازبینی کنید.'}</p>`;
  };
  body.oninput = calc; calc();
  $('#ms', body).onclick = () => { const m = {orders: 100000, c0: 60, c1: 5, spend: 0, ps: 0, impl: 0, run: 0, d0: 10, d1: 2}; Object.keys(m).forEach(k => $(`[name=${k}]`, body).value = m[k]); calc(); toast('نمونهٔ کتاب بارگذاری شد؛ تعداد سفارش فرضی است'); };
 }};

/* 11. exchange */
const EXF = [['crit', 'رسیدن سریع به تسویه‌پذیری', 'تعداد کافی عضو و حجم معامله در زمان کوتاه'], ['own', 'مالکان واقعی با حجم معامله', 'خریداران یا فروشندگان بزرگ که واقعاً معامله می‌کنند'], ['gov', 'نظارت و ساختار حکمرانی سالم', 'قوانین روشن و داور بی‌طرف'], ['open', 'باز بودن به روی همهٔ شرکت‌کنندگان', 'امکان ورود رقبا و فناوری‌های مختلف'], ['svc', 'سرویس‌های کامل پشتیبان', 'لجستیک، مالی، اطلاعات، تضمین']];
IMPL.exchange = {intro: 'پنج عامل فهرست‌شدهٔ کتاب برای موفقیت بورس. نمره از ۱ تا ۵ بدهید؛ کتاب نرخ شکست بالایی را برای بورس‌های دههٔ ۲۰۰۰ گزارش می‌کند (۷۰٪ تا ۹۰٪ بسته به بخش).',
 render(body) {
  const st = S.get('exchange', {});
  body.innerHTML = `<div class="form-grid">${EXF.map(f => `<div class="fld"><label>${f[1]}</label>${rng(f[0], 1, 5, st[f[0]] || 3)}<span class="hint">${f[2]}</span></div>`).join('')}</div><div class="result" id="res"></div>`;
  const calc = () => {
    syncRanges(body);
    const v = EXF.map(f => [f[1], +val0(body, f[0])]); const o = {}; EXF.forEach((f, i) => o[f[0]] = v[i][1]); S.set('exchange', o);
    const p = Math.round(v.reduce((a, b) => a + b[1], 0) / 25 * 100), weak = [...v].sort((a, b) => a[1] - b[1])[0];
    const r = $('#res', body); r.className = 'result ' + tone(p);
    r.innerHTML = `<div class="big">${fa(p)}٪</div><h4>${p >= 70 ? 'پایداری مناسب' : p >= 50 ? 'ریسک متوسط؛ ضعف‌ها را جبران کنید' : 'ریسک شکست بالا'}</h4><div class="bars">${v.map(a => `<div class="bar-row"><span>${a[0]}</span><div class="tr"><div class="fl" style="width:${a[1] * 20}%"></div></div><span>${fa(a[1])}</span></div>`).join('')}</div><p style="margin-top:10px">ضعیف‌ترین عامل: <b>${weak[0]}</b>. اگر خریدار یا فروشنده هستید، پیش از عضویت همین پنج پرسش را از بورس بپرسید.</p>`;
  };
  body.oninput = calc; calc();
 }};

/* 12. agent */
IMPL.agent = {intro: 'این فهرست راهنمای عملی این سایت است و در کتاب نیست. هدف: دیده‌شدن و درست معرفی‌شدن در جستجو و خرید با دستیارهای هوش مصنوعی. آمار پشتیبان در بخش به‌روزرسانی (کارت ۶) آمده است.',
 render(body) {
  checklist(body, 'agent', [
   ['داده و محتوا', [['اطلاعات محصول ساختاریافته (نام، قیمت، موجودی، مشخصات) به‌صورت قابل‌خواندن برای ماشین'], ['فید محصول یا API همیشه به‌روز'], ['توضیحات یکتا و پرسش‌های متداول به زبان طبیعی'], ['سیاست ارسال و بازگشت به شکل روشن و ساختاریافته']]],
   ['اعتماد و کنترل', [['نظرات و امتیازهای واقعی منتشر و مدیریت می‌شود'], ['تصمیم دربارهٔ اجازه یا محدودیت ربات‌ها (robots) گرفته و مستند شده است'], ['برای سفارش‌های خودکار، تقلب و تأیید پرداخت ملاحظه شده است'], ['مسیر ارجاع به انسان برای پرسش و مشکل وجود دارد']]],
   ['سنجش', [['ترافیک ارجاعی از دستیارهای هوش مصنوعی در ابزار تحلیل جدا دیده می‌شود'], ['به‌طور دوره‌ای می‌پرسید دستیارها دربارهٔ برند شما چه می‌گویند و اشتباهات را اصلاح می‌کنید']]]
  ]);
 }};
/* ===== MAIN ===== */
let curTool = null;
function openTool(id, scroll) {
  const t = TOOLS.find(x => x.id === id); if (!t) return;
  curTool = id;
  $('#benchTitle').textContent = t.name;
  $('#benchSub').textContent = t.en + ' · فصل ' + fa(t.ch);
  const body = $('#benchBody'); body.oninput = null;
  body.innerHTML = '';
  IMPL[id].render(body);
  if (guideIntro) guideIntro.innerHTML = IMPL[id].intro;
  else body.insertAdjacentHTML('afterbegin', `<p class="bench-intro">${IMPL[id].intro}</p>`);
  $('#benchSrc').innerHTML = '<b>پشتوانه:</b> ' + esc(t.src);
  if (scroll) $('#bench').scrollIntoView({behavior: 'smooth', block: 'start'});
}

openTool(id, false);
$('#benchReset').addEventListener('click', () => {
  delete mem[id];
  try { localStorage.removeItem('ecbox_' + id); } catch {}
  openTool(id, false);
  toast('ابزار بازنشانی شد');
});
}

const standaloneCommerceTool = document.querySelector('main[data-tool]');
if (standaloneCommerceTool) {
  document.documentElement.dataset.theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  mountCommerceTool(document, standaloneCommerceTool.dataset.tool);
}
