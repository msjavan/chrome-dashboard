const grant = document.getElementById("grant");
const result = document.getElementById("result");
const pattern = "http://borna.wan.local/*";
const loaded = chrome.runtime.getManifest();
const declared = [...(loaded.optional_host_permissions || []), ...(loaded.host_permissions || [])].includes(pattern);
if (!declared) {
  result.textContent = "نسخهٔ بارگذاری‌شده (" + loaded.version + ") مجوز برنا را ندارد. افزونه را بازخوانی کنید و یک تب جدید باز کنید. اگر پیام تکرار شد، مسیر افزونه را در chrome://extensions بررسی کنید.";
  grant.textContent = "بازخوانی افزونه";
}
grant.addEventListener("click", async () => {
  if (!declared) { chrome.runtime.reload(); return; }
  grant.disabled = true;
  try {
    const allowed = await chrome.permissions.request({origins:[pattern]});
    if (allowed) {
      result.textContent = "مجوز فعال شد. به تب افزونه برگردید تا وضعیت شبکه بررسی شود.";
      return;
    }
    result.textContent = "مجوز داده نشد. می‌توانید دوباره درخواست کنید.";
  } catch (error) {
    result.textContent = "Chrome درخواست مجوز را نپذیرفت: " + error.message;
  }
  grant.disabled = false;
});
