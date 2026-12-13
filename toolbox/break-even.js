'use strict';
function mountBreakEvenTool(root) {
const format = new Intl.NumberFormat('fa-IR', {maximumFractionDigits: 2});
const calculator = root.querySelector('#break-even');
function amount(value) {
  const digits = '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩';
  const clean = value.trim().replace(/[۰-۹٠-٩]/g, digit => digits.indexOf(digit) % 10)
    .replace(/[٬,]/g, '').replace('٫', '.');
  return /^\d+(\.\d+)?$/.test(clean) ? Number(clean) : NaN;
}
calculator.addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(calculator);
  const [fixed, price, variable] = ['fixed', 'price', 'variable'].map(key => amount(data.get(key)));
  const output = calculator.querySelector('output');
  if (![fixed, price, variable].every(Number.isFinite)) {
    output.textContent = 'برای هر سه مبلغ عدد معتبر و نامنفی وارد کنید.';
    return;
  }
  if (price <= variable) {
    output.textContent = 'با این قیمت، فروش هر واحد هزینهٔ متغیر آن را پوشش نمی‌دهد یا حاشیهٔ مثبتی ندارد.';
    return;
  }
  const units = Math.ceil(fixed / (price - variable));
  output.textContent = Number.isFinite(units * price)
    ? 'حداقل فروش برای سربه‌سر شدن: ' + format.format(units) + ' واحد، معادل ' + format.format(units * price)
    : 'مبلغ واردشده برای محاسبه بیش از حد بزرگ است.';
});
}

if (document.querySelector('#break-even')) mountBreakEvenTool(document);
