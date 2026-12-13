import {bindPrivateMessageReport, contactKey} from "./private-message-report.js";
import {activityEntry, persistActivity} from "./activity-log.js";
import {baleWebOrigin, readBalePersonalConversations} from "./bale-web.js";

const originPattern = baleWebOrigin + "/*";
const sourcesKey = "socialReaderSources";
const preferencesKey = "socialReaderPreferences";
const projectLinksKey = "socialReaderProjectLinks";
const allowlistKey = "socialReaderAllowlist";
const autoAlarmName = "social-reader-auto";

function readerPreferences(stored) {
  function count(key, maximum, fallback) {
    const value = stored?.[key];
    return Number.isInteger(value) && value >= 1 && value <= maximum ? value : fallback;
  }
  const hours = stored?.lookbackHours;
  return {
    recentLimit: count("recentLimit", 30, 10),
    contextLimit: count("contextLimit", 40, 12),
    autoMinutes: stored?.autoMinutes === 0 ? 0 : count("autoMinutes", 1440, 10),
    lookbackHours: [0, 6, 12, 24, 72, 168, 336, 720].includes(hours) ? hours : 0,
  };
}

function accountSources(stored) {
  const byTab = new Map();
  for (const {id, label, tabId, provider, mode} of stored || []) {
    if (provider !== "bale" || !Number.isInteger(tabId)) continue;
    if (mode === "dialogs" || !byTab.has(tabId)) {
      byTab.set(tabId, {id, label, tabId, provider, mode: "dialogs"});
    }
  }
  return [...byTab.values()];
}

export function bindSocialReader({readWorkItems, prepareTask}) {
  const panel = document.querySelector('[data-news-language="fa"]');
  const dialog = document.getElementById("social-reader-settings");
  const form = dialog.querySelector("[data-social-account-form]");
  const limitsForm = dialog.querySelector("[data-social-limits]");
  const linksForm = dialog.querySelector("[data-social-project-links]");
  const linksList = dialog.querySelector("[data-social-project-list]");
  const projectSettings = dialog.querySelector("[data-social-project-settings]");
  const currentContact = linksForm.elements.contact;
  const editor = dialog.querySelector("[data-rule-editor]");
  const ruleStatus = dialog.querySelector("[data-rule-status]");
  const limitsStatus = limitsForm.querySelector("[role=status]");
  const filters = dialog.querySelectorAll("[data-social-filter]");
  const pages = dialog.querySelectorAll("[data-social-page]");
  let selectedOnly = false;
  const contactSource = projectSettings.querySelector("[data-social-contact-source] select");
  const contactRefresh = projectSettings.querySelector("[data-social-contact-refresh]");
  const contactSearch = projectSettings.querySelector("[data-social-contact-search]");
  const contactList = projectSettings.querySelector("[data-social-allowlist]");
  const cancelRule = linksForm.querySelector("[data-social-rule-cancel]");
  const saveRule = linksForm.querySelector('button[type="submit"]');
  const contactStatus = dialog.querySelector("[data-social-contact-status]");
  const accountButton = dialog.querySelector("[data-bale-account]");
  const list = dialog.querySelector("[data-social-accounts]");
  const setupStatus = dialog.querySelector('[data-social-view="accounts"] [role=status]');
  const status = panel.querySelector(".news-status");
  const number = new Intl.NumberFormat("fa-IR");
  let sources = [];
  let preferences = readerPreferences();
  let projectLinks = [];
  let recentContacts = [];
  let allowlist = [];
  let editingRuleId;
  let contactRequest = 0;

  function renderSources() {
    list.replaceChildren(...sources.map(source => {
      const row = document.createElement("li");
      const title = document.createElement("bdi");
      title.textContent = source.label + " · بله وب";
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "ghost-btn";
      remove.textContent = "حذف اتصال";
      remove.addEventListener("click", async () => {
        remove.disabled = true;
        try {
          await changeSources(current => current.filter(item => item.id !== source.id));
        } catch {
          setupStatus.textContent = "حذف اتصال انجام نشد.";
          remove.disabled = false;
        }
      });
      row.append(title, remove);
      return row;
    }));
    report.syncSources();
    if (dialog.open) { syncContactSources(); renderRules(); }
  }

  function updateIssues(selected = "") {
    const project = linksForm.elements.project.value;
    const issues = readWorkItems().issues.filter(issue => !project || !issue.project || issue.project === project);
    linksForm.elements.issue.replaceChildren(
      new Option("بدون مسئله", ""),
      ...issues.map(issue => new Option(issue.title, issue.id)),
    );
    if (issues.some(issue => issue.id === selected)) linksForm.elements.issue.value = selected;
  }

  linksForm.elements.project.addEventListener("change", () => updateIssues(linksForm.elements.issue.value));

  function resetRule() {
    editingRuleId = undefined;
    linksForm.elements.keywords.value = "";
    linksForm.elements.project.value = "";
    updateIssues();
    cancelRule.hidden = true;
    saveRule.textContent = "افزودن قاعده";
    ruleStatus.textContent = "";
  }

  function selectContact(id, openEditor = false) {
    if (id !== currentContact.value) {
      resetRule();
      currentContact.value = id;
      editor.parentElement.scrollTop = 0;
    }
    projectSettings.classList.toggle("editing", openEditor && !!id);
    renderRules();
    if (openEditor) editor.querySelector("h3").focus({preventScroll: true});
  }

  function renderRules() {
    const active = allowlist.find(contact => contact.enabled !== false && contact.id === currentContact.value);
    for (const row of contactList.querySelectorAll("[data-edit-contact]")) {
      row.setAttribute("aria-pressed", String(row.dataset.editContact === active?.id));
    }
    editor.hidden = !active;
    dialog.querySelector("[data-rule-empty]").hidden = !!active;
    dialog.querySelector("[data-social-connect]").hidden = !!sources.length;
    if (!active) {
      projectSettings.classList.remove("editing");
      return;
    }
    editor.querySelector("[data-rule-name]").textContent = active.name;
    saveRule.disabled = false;
    const {issues} = readWorkItems();
    linksList.replaceChildren(...(active?.rules || []).map(rule => {
      const row = document.createElement("li");
      const label = document.createElement("span");
      const issue = issues.find(item => item.id === rule.issueId);
      const target = document.createElement("small");
      target.textContent = [rule.project, issue?.title || (rule.issueId && "مسئله خارج از فهرست باز")].filter(Boolean).join(" · ");
      label.append(rule.keywords.join("، "), target);
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "ghost-btn";
      edit.textContent = "ویرایش";
      edit.addEventListener("click", () => {
        editingRuleId = rule.id;
        ruleStatus.textContent = "";
        saveRule.textContent = "ذخیرهٔ تغییرات";
        linksForm.elements.keywords.value = rule.keywords.join("، ");
        linksForm.elements.project.value = rule.project || "";
        updateIssues(rule.issueId);
        cancelRule.hidden = false;
        linksForm.elements.keywords.focus();
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "ghost-btn";
      remove.textContent = "حذف";
      remove.addEventListener("click", async () => {
        remove.disabled = true;
        try {
          await changeAllowlist(items => items.map(contact => contact.id === active.id
            ? {...contact, rules: (contact.rules || []).filter(item => item.id !== rule.id)} : contact));
          if (editingRuleId === rule.id) resetRule();
        } catch {
          ruleStatus.textContent = "حذف قاعده انجام نشد.";
          remove.disabled = false;
        }
      });
      row.append(label, edit, remove);
      return row;
    }));
  }

  function renderContacts() {
    const focused = document.activeElement?.dataset.baleContact;
    const allowed = new Map(allowlist.filter(contact => contact.enabled !== false).map(contact => [contact.id, contact]));
    const recent = new Map(recentContacts.map(contact => [contact.id, contact]));
    const query = contactKey(contactSearch.value);
    const contacts = [...recent.values(), ...allowlist.filter(contact => !recent.has(contact.id))];
    const visible = contacts.filter(contact => (!selectedOnly || allowed.has(contact.id)) && contactKey(contact.name).includes(query));
    dialog.querySelector("[data-social-count]").textContent = number.format(allowed.size) + " نفر";
    filters.forEach(button => button.setAttribute("aria-pressed", String(selectedOnly === (button.dataset.socialFilter === "selected"))));
    contactList.replaceChildren(...visible.map(contact => {
      const row = document.createElement("li");
      const label = document.createElement("label");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.dataset.baleContact = contact.id;
      checkbox.checked = allowed.has(contact.id);
      checkbox.setAttribute("aria-label", "بررسی پیام‌های " + contact.name);
      checkbox.addEventListener("change", async () => {
        const add = checkbox.checked;
        checkbox.disabled = true;
        try {
          await changeAllowlist(items => {
            if (items.some(item => item.id === contact.id)) {
              return items.map(item => item.id === contact.id ? {...item, enabled: add} : item);
            }
            return add ? [...items, {...contact, enabled: true, rules: []}] : items;
          });
          if (add && !linksForm.elements.keywords.value.trim()) selectContact(contact.id);
          const next = Array.from(contactList.querySelectorAll("input")).find(input => input.dataset.baleContact === contact.id);
          (next || contactSearch).focus({preventScroll: true});
        } catch {
          checkbox.checked = !add;
          contactStatus.textContent = "ذخیرهٔ فهرست سفید انجام نشد.";
        } finally {
          checkbox.disabled = false;
        }
      });
      const name = document.createElement("bdi");
      name.textContent = contact.name;
      label.append(checkbox);
      row.append(label);
      if (checkbox.checked) {
        const edit = document.createElement("button");
        edit.type = "button";
        edit.dataset.editContact = contact.id;
        const ruleCount = allowed.get(contact.id).rules?.length || 0;
        const caption = document.createElement("span");
        caption.textContent = ruleCount ? number.format(ruleCount) + " قاعده" : "افزودن قاعده";
        edit.append(name, caption);
        edit.addEventListener("click", () => selectContact(contact.id, true));
        row.append(edit);
      } else {
        label.append(name);
      }
      return row;
    }));
    if (!visible.length) {
      const empty = document.createElement("li");
      empty.className = "social-hint";
      empty.textContent = query ? "نامی با این جست‌وجو پیدا نشد." : selectedOnly ? "هنوز کسی را انتخاب نکرده‌اید." :
        sources.length ? "مخاطبان اخیر بله اینجا نمایش داده می‌شوند." : "ابتدا یک حساب بله متصل کنید.";
      contactList.append(empty);
    }
    if (focused) {
      Array.from(contactList.querySelectorAll("input")).find(input => input.dataset.baleContact === focused)?.focus({preventScroll: true});
    }
    if (!allowed.has(currentContact.value)) selectContact(allowed.keys().next().value || "");
    else renderRules();
  }

  function showPage(page) {
    pages.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.socialPage === page)));
    dialog.querySelectorAll("[data-social-view]").forEach(view => { view.hidden = view.dataset.socialView !== page; });
    if (page === "contacts") {
      syncContactSources();
      if (dialog.open && !recentContacts.length && !contactRefresh.disabled) loadRecentContacts();
    }
  }

  function syncContactSources() {
    const previous = contactSource.value;
    contactSource.replaceChildren(...sources.map(source => new Option(source.label, source.id)));
    if (sources.some(source => source.id === previous)) contactSource.value = previous;
    contactSource.closest("label").hidden = sources.length < 2;
    if (!contactSource.value) contactRefresh.disabled = true;
    if (previous !== contactSource.value) {
      contactRefresh.disabled = !contactSource.value;
      contactStatus.textContent = "";
      recentContacts = [];
      contactRequest++;
      renderContacts();
      if (dialog.open && !projectSettings.hidden) loadRecentContacts();
    }
  }

  async function loadRecentContacts() {
    const request = ++contactRequest;
    const source = sources.find(item => item.id === contactSource.value);
    contactRefresh.disabled = true;
    if (!source) {
      contactStatus.textContent = "برای دریافت مخاطبان اخیر، ابتدا تب بله را متصل کنید.";
      return;
    }
    contactStatus.textContent = "در حال خواندن فهرست مخاطبان بله…";
    try {
      const result = await scanTab(source.tabId, undefined, true);
      if (request !== contactRequest || !dialog.open) return;
      if (result?.unavailable === "personal-folder") {
        contactStatus.textContent = "فهرست شخصی بله در دسترس نبود. پوشهٔ «شخصی» را در بله وب فعال کنید.";
      } else if (!result) {
        contactStatus.textContent = "تب بله در دسترس نیست یا بررسی دیگری در جریان است.";
      } else {
        recentContacts = result.contacts || [];
        renderContacts();
        contactStatus.textContent = recentContacts.length
          ? number.format(recentContacts.length) + " مخاطب اخیر دریافت شد." +
            (result.incomplete ? " بخشی از فهرست قابل دسترسی نبود." : "")
          : "مخاطبی در فهرست شخصی پیدا نشد.";
      }
    } catch {
      if (request === contactRequest && dialog.open) contactStatus.textContent = "دریافت نام مخاطبان انجام نشد. تب بله را بررسی کنید.";
    } finally {
      if (request === contactRequest) contactRefresh.disabled = !contactSource.value;
    }
  }

  async function changeAllowlist(change) {
    await navigator.locks.request(allowlistKey, async () => {
      const stored = await chrome.storage.local.get(allowlistKey);
      const next = change(stored[allowlistKey] || []);
      await chrome.storage.local.set({[allowlistKey]: next});
    });
  }

  async function changeSources(change) {
    await navigator.locks.request(sourcesKey, async () => {
      const stored = await chrome.storage.local.get(sourcesKey);
      await chrome.storage.local.set({[sourcesKey]: change(accountSources(stored[sourcesKey]))});
    });
  }

  async function loadTabs(openIfMissing = false) {
    const tabs = await chrome.tabs.query({url: originPattern});
    const selected = form.elements.tab.value;
    form.elements.tab.replaceChildren(...tabs.map((tab, i) => {
      const title = tab.title?.trim().slice(0, 70);
      return new Option(["تب " + number.format(i + 1), title || "بله"].join(" · "), tab.id);
    }));
    if (tabs.some(tab => String(tab.id) === selected)) form.elements.tab.value = selected;
    if (!tabs.length) form.elements.tab.add(new Option("تب بله پیدا نشد", ""));
    accountButton.disabled = !tabs.length;
    if (!tabs.length && openIfMissing) {
      await chrome.tabs.create({url: baleWebOrigin});
      setupStatus.textContent = "پس از ورود به بله وب، به اینجا برگردید و تب را دوباره پیدا کنید.";
    }
  }

  function log(message) {
    persistActivity(activityEntry("پیام‌خوان · " + message)).catch(() => {});
  }

  async function syncAutoAlarm() {
    await navigator.locks.request(autoAlarmName, async () => {
      const stored = await chrome.storage.local.get([preferencesKey, sourcesKey, allowlistKey]);
      const {autoMinutes} = readerPreferences(stored[preferencesKey]);
      if (!autoMinutes || !accountSources(stored[sourcesKey]).length || !stored[allowlistKey]?.some(contact => contact.enabled !== false)) {
        await chrome.alarms.clear(autoAlarmName);
      } else {
        const alarm = await chrome.alarms.get(autoAlarmName);
        if (alarm?.periodInMinutes !== autoMinutes) {
          await chrome.alarms.create(autoAlarmName, {periodInMinutes: autoMinutes});
        }
      }
    });
  }

  async function scanTab(tabId, scheduledTime, contactsOnly = false) {
    const currentPreferences = preferences;
    return navigator.locks.request("bale-scan-" + tabId, {ifAvailable: true}, async lock => {
      if (!lock) return scheduledTime == null ? null : {skipped: true};
      const allowedContactIds = contactsOnly ? [] : (await chrome.storage.local.get(allowlistKey))[allowlistKey]?.filter(contact => contact.enabled !== false).map(contact => contact.id) || [];
      if (!contactsOnly && !allowedContactIds.length) return {unavailable: "allowlist"};
      const limits = {...currentPreferences, contactsOnly, allowedContactIds};
      if (scheduledTime != null) {
        const key = autoAlarmName + ":" + tabId;
        const stored = await chrome.storage.session.get(key);
        if ((stored[key] || 0) >= scheduledTime) return {skipped: true};
        await chrome.storage.session.set({[key]: scheduledTime});
      }
      const [{result}] = await chrome.scripting.executeScript({
        target: {tabId}, func: readBalePersonalConversations, args: [limits],
      });
      return result;
    });
  }

  panel.querySelector(".news-settings-button").addEventListener("click", () => {
    limitsForm.elements.recentLimit.value = preferences.recentLimit;
    limitsForm.elements.contextLimit.value = preferences.contextLimit;
    limitsForm.elements.lookbackHours.value = preferences.lookbackHours;
    limitsForm.elements.autoMinutes.value = preferences.autoMinutes;
    const {projects} = readWorkItems();
    linksForm.elements.project.replaceChildren(
      new Option("بدون پروژه", ""),
      ...projects.map(project => new Option(project.title, project.title)),
    );
    resetRule();
    contactSearch.value = "";
    contactList.scrollTop = 0;
    selectedOnly = false;
    projectSettings.classList.remove("editing");
    setupStatus.textContent = limitsStatus.textContent = "";
    renderContacts();
    showPage(sources.length ? "contacts" : "accounts");
    dialog.showModal();
    if (!projectSettings.hidden && !contactRefresh.disabled) loadRecentContacts();
    dialog.querySelector('[data-social-page][aria-pressed="true"]').focus();
    loadTabs().catch(() => { setupStatus.textContent = "برای یافتن تب، دکمهٔ بله وب را بزنید."; });
  });
  dialog.querySelector("[data-social-close]").addEventListener("click", () => dialog.close());
  dialog.querySelector("[data-bale-tabs]").addEventListener("click", async () => {
    try {
      const allowed = await chrome.permissions.request({origins: [originPattern]});
      if (allowed) await loadTabs(true);
      else setupStatus.textContent = "برای بررسی گفتگوها، دسترسی به تب بله وب لازم است.";
    } catch {
      setupStatus.textContent = "تب بله پیدا نشد.";
    }
  });

  limitsForm.addEventListener("submit", async event => {
    event.preventDefault();
    const save = limitsForm.querySelector('button[type="submit"]');
    const next = readerPreferences({
      recentLimit: limitsForm.elements.recentLimit.valueAsNumber,
      contextLimit: limitsForm.elements.contextLimit.valueAsNumber,
      lookbackHours: Number(limitsForm.elements.lookbackHours.value),
      autoMinutes: limitsForm.elements.autoMinutes.valueAsNumber,
    });
    save.disabled = true;
    try {
      await chrome.storage.local.set({[preferencesKey]: next});
      preferences = next;
      limitsStatus.textContent = "تنظیمات ذخیره شد و از تازه‌سازی بعدی اعمال می‌شود.";
    } catch {
      limitsStatus.textContent = "ذخیرهٔ تنظیمات انجام نشد.";
    } finally {
      save.disabled = false;
    }
  });

  pages.forEach(button => button.addEventListener("click", () => showPage(button.dataset.socialPage)));
  dialog.querySelector("[data-social-connect]").addEventListener("click", () => showPage("accounts"));
  dialog.querySelector("[data-directory-back]").addEventListener("click", () => {
    projectSettings.classList.remove("editing");
    contactSearch.focus();
  });
  filters.forEach(button => button.addEventListener("click", () => {
    selectedOnly = button.dataset.socialFilter === "selected";
    contactList.scrollTop = 0;
    renderContacts();
  }));
  limitsForm.addEventListener("input", () => { limitsStatus.textContent = ""; });
  contactRefresh.addEventListener("click", loadRecentContacts);
  contactSource.addEventListener("change", () => {
    recentContacts = [];
    renderContacts();
    loadRecentContacts();
  });
  contactSearch.addEventListener("input", () => {
    contactList.scrollTop = 0;
    renderContacts();
  });
  linksForm.addEventListener("input", () => { ruleStatus.textContent = ""; });
  cancelRule.addEventListener("click", resetRule);
  dialog.addEventListener("close", () => {
    contactRequest++;
    contactRefresh.disabled = !contactSource.value;
  });

  linksForm.addEventListener("submit", async event => {
    event.preventDefault();
    const id = currentContact.value;
    const keywords = [...new Set(linksForm.elements.keywords.value.split(/[،,\n]+/u).map(word => word.trim()).filter(Boolean))];
    const project = linksForm.elements.project.value;
    const issueId = linksForm.elements.issue.value;
    if (!id || !keywords.length || !project && !issueId) {
      ruleStatus.textContent = !keywords.length ? "حداقل یک کلیدواژه بنویسید." : "یک پروژه یا مسئله انتخاب کنید.";
      (keywords.length ? linksForm.elements.project : linksForm.elements.keywords).focus();
      return;
    }
    const issueProject = readWorkItems().issues.find(issue => issue.id === issueId)?.project;
    if (project && issueProject && project !== issueProject) {
      ruleStatus.textContent = "مسئلهٔ انتخاب‌شده به پروژهٔ دیگری تعلق دارد.";
      return;
    }
    const rule = {id: editingRuleId || crypto.randomUUID(), keywords, project, issueId};
    saveRule.disabled = true;
    try {
      await changeAllowlist(items => items.map(contact => {
        if (contact.id !== id) return contact;
        const rules = contact.rules || [];
        return {...contact, rules: [...rules.filter(item => item.id !== rule.id), rule]};
      }));
      if (currentContact.value !== id) return;
      resetRule();
      ruleStatus.textContent = "قاعده ذخیره شد و در بررسی بعدی اعمال می‌شود.";
    } catch {
      ruleStatus.textContent = "ذخیرهٔ قاعده انجام نشد.";
    } finally {
      renderRules();
    }
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const label = form.elements.label.value.trim();
    const tabId = Number(form.elements.tab.value);
    if (!label || !tabId) return;
    accountButton.disabled = true;
    try {
      const allowed = await chrome.permissions.request({origins: [originPattern]});
      if (!allowed) {
        setupStatus.textContent = "برای بررسی گفتگوهای شخصی، دسترسی به تب بله لازم است.";
        return;
      }
      const tab = await chrome.tabs.get(tabId);
      if (new URL(tab.url).origin !== baleWebOrigin) throw new Error("Bale tab unavailable");
      const source = {id: crypto.randomUUID(), label, tabId, provider: "bale", mode: "dialogs"};
      await changeSources(current => [...current.filter(item => item.tabId !== tabId && item.label !== label), source]);
      setupStatus.textContent = "اتصال ثبت شد. مخاطبان را در بخش «مخاطبان و قواعد» انتخاب کنید.";
      if (dialog.open) showPage("contacts");
    } catch {
      setupStatus.textContent = "ثبت اتصال انجام نشد. تب بله را بررسی کنید.";
    } finally {
      accountButton.disabled = false;
    }
  });

  const report = bindPrivateMessageReport({
    panel, readSources: () => sources, scan: scanTab, log,
    readWorkItems: () => ({...readWorkItems(), projectLinks, allowlist}),
    prepareTask,
  });

  chrome.alarms.onAlarm.addListener(alarm => {
    if (alarm.name === autoAlarmName && preferences.autoMinutes && !dialog.open) {
      report.refreshAutomatically(alarm.scheduledTime);
    }
  });

  function scheduleAutomaticReview() {
    syncAutoAlarm().catch(() => { console.warn("Could not schedule personal message review"); });
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes[preferencesKey]) preferences = readerPreferences(changes[preferencesKey].newValue);
    if (changes[preferencesKey] || changes[sourcesKey] || changes[allowlistKey]) scheduleAutomaticReview();
    if (changes[projectLinksKey]) projectLinks = changes[projectLinksKey].newValue || [];
    if (changes[allowlistKey]) {
      allowlist = changes[allowlistKey].newValue || [];
      if (dialog.open) renderContacts();
      report.syncAllowlist();
    }
    if (!changes[sourcesKey]) return;
    sources = accountSources(changes[sourcesKey].newValue);
    renderSources();
  });
  chrome.storage.local.get([sourcesKey, preferencesKey, projectLinksKey, allowlistKey]).then(stored => {
    preferences = readerPreferences(stored[preferencesKey]);
    projectLinks = stored[projectLinksKey] || [];
    allowlist = stored[allowlistKey] || [];
    if (dialog.open) renderContacts();
    sources = accountSources(stored[sourcesKey]);
    renderSources();
    scheduleAutomaticReview();
  }).catch(() => { status.textContent = "تنظیمات پیام‌خوان بارگیری نشد."; });
}
