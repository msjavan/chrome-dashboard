/*
 * ابزارهای مشترک تاریخ جلالی — بر پایه Intl مرورگر (تقویم persian).
 * در صفحههای افزونه و پیشنمایش فایلی هر دو کار میکند.
 */
const Jalali = (() => {
  const fa = (value) => String(value).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);

  const jalaliFormat = new Intl.DateTimeFormat("en-u-ca-persian-nu-latn", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
  });
  const monthNameFormat = new Intl.DateTimeFormat("fa-IR", {
    month: "long",
    calendar: "persian",
  });

  const weekdays = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];

  function toJalali(date) {
    const parts = jalaliFormat.formatToParts(date);
    const get = (type) => Number((parts.find((part) => part.type === type) || {}).value);
    return { jy: get("year"), jm: get("month"), jd: get("day") };
  }

  function monthName(date) {
    return monthNameFormat.format(date);
  }

  // اولین روز گرجی که تاریخ جلالی آن (jy, jm, 1) باشد
  function findMonthStart(jy, jm) {
    const atLeast = (date) => {
      const jalali = toJalali(date);
      return jalali.jy > jy || (jalali.jy === jy && jalali.jm >= jm);
    };
    let low = new Date(jy + 621, 0, 1);
    let high = new Date(jy + 621 + 1, 11, 31);
    if (atLeast(low) || !atLeast(high)) return null;
    while (high.getTime() - low.getTime() > 1) {
      const mid = new Date(Math.round((low.getTime() + high.getTime()) / 2));
      if (atLeast(mid)) high = mid;
      else low = mid;
    }
    const first = toJalali(high);
    return first.jy === jy && first.jm === jm && first.jd === 1 ? high : null;
  }

  function monthStartOf(date) {
    const jalali = toJalali(date);
    return findMonthStart(jalali.jy, jalali.jm) || new Date(date.getFullYear(), date.getMonth(), 1);
  }

  // طول ماه بر اساس Date آغازین آن ماه
  function monthLength(start) {
    const info = toJalali(start);
    let length = 0;
    let probe = new Date(start);
    while (length < 32) {
      const probeInfo = toJalali(probe);
      if (probeInfo.jy !== info.jy || probeInfo.jm !== info.jm) break;
      length += 1;
      probe = addDays(probe, 1);
    }
    return length;
  }

  function dateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function addDays(date, days) {
    const copy = new Date(date);
    copy.setDate(copy.getDate() + days);
    return copy;
  }

  return { toJalali, monthName, findMonthStart, monthStartOf, monthLength, dateKey, addDays, fa, weekdays };
})();
