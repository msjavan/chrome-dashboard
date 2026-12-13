export const baleWebOrigin = "https://web.bale.ai";

// Runs in the Bale tab using only rendered controls, rows and message text.
export async function readBalePersonalConversations({recentLimit = 10, contextLimit = 12, lookbackHours = 0, contactsOnly = false, allowedContactIds = []} = {}) {
  if (location.origin !== "https://web.bale.ai") return null;
  const allowed = new Set(allowedContactIds);
  if (!contactsOnly && !allowed.size) return {unavailable: "allowlist"};
  const tabs = document.querySelector('[aria-label="dialog-tab-list"]');
  const rowSelector = '[data-dialog-list-item][data-dialog-key]';
  const contentSelector = ".dialog-item-content";
  const listSelector = '[data-sentry-component="MessagesListFC"]';
  const messageSelector = '[data-sid]';
  const result = {conversations: [], contacts: [], attempted: 0, incomplete: false, outsideRange: 0, undated: 0};
  const started = Date.now();
  const cutoff = lookbackHours > 0 ? started - lookbackHours * 3600000 : 0;
  let stopped = false;


  function stopOnInteraction(event) {
    if (event.isTrusted) stopped = true;
  }

  function canContinue() {
    return !stopped && Date.now() - started < Math.max(35000, recentLimit * 2200);
  }

  function visible(element) {
    return element?.getClientRects().length && !element.closest('[aria-hidden="true"], [inert]') &&
      getComputedStyle(element).visibility === "visible";
  }

  function tab(id) {
    return tabs?.querySelector('[data-testid="dialog-tab"][id="' + id + '"]');
  }

  function isActive(item) {
    const line = item?.parentElement?.querySelector('[aria-label="active-tab-line"]');
    if (!line || !visible(item)) return false;
    const underline = line.getBoundingClientRect();
    const bounds = item.getBoundingClientRect();
    return underline.width > 0 && Math.abs(underline.left + underline.width / 2 -
      bounds.left - bounds.width / 2) < 3;
  }

  async function waitFor(check, milliseconds) {
    const until = Date.now() + milliseconds;
    while (canContinue() && Date.now() <= until) {
      if (check()) return true;
      await new Promise(resolve => setTimeout(resolve, 75));
    }
    return false;
  }

  async function select(item) {
    if (!visible(item) || !canContinue()) return false;
    if (isActive(item)) return true;
    item.click();
    if (!await waitFor(() => isActive(item), 1500)) return false;
    await new Promise(resolve => setTimeout(resolve, 275));
    return canContinue() && isActive(item);
  }

  function rows() {
    return Array.from(document.querySelectorAll(rowSelector)).filter(row =>
      visible(row) && row.querySelector(contentSelector),
    );
  }

  function dialogTitle(row) {
    const content = row.querySelector(contentSelector);
    // Bale renders the contact label in a bdi and the last-message time in a sibling span.
    const name = content?.firstElementChild?.querySelector("bdi");
    return (name?.textContent || "").trim().slice(0, 150);
  }

  function scrollParent(row) {
    for (let parent = row?.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
      if (parent.clientHeight > 0 && parent.scrollHeight > parent.clientHeight + 8 &&
          /^(auto|scroll|hidden)$/.test(getComputedStyle(parent).overflowY)) return parent;
    }
    return null;
  }

  function messageRows() {
    const list = document.querySelector(listSelector);
    return visible(list) ? Array.from(list.querySelectorAll(messageSelector)).filter(visible) : [];
  }

  function timestamp(row) {
    const dated = row.matches("[data-date]") ? row : row.querySelector("[data-date]");
    const date = dated?.getAttribute("data-date")?.trim();
    if (!date) return NaN;
    if (/^\d{10}$/.test(date)) return Number(date) * 1000;
    if (/^\d{13}$/.test(date)) return Number(date);
    return /^\d{4}-\d{2}-\d{2}T/.test(date) ? Date.parse(date) : NaN;
  }

  function messageDirection(row) {
    // Bale's message wrapper applies hviPrH when messageContainer.isOut is true.
    // Require the wrapper marker before treating the absence of that class as incoming.
    const selector = ".message-item.SBvq3B";
    const bubble = row.matches(selector) ? row : row.querySelector(selector);
    if (!bubble) return "unknown";
    return bubble.classList.contains("hviPrH") ? "outgoing" : "incoming";
  }

  async function inspectRow(row, key) {
    const value = Number(key);
    // The personal folder and a signed 32-bit dialog key are both required.
    // Group and channel keys in Bale include an additional 2^32 tag.
    if (!/^-?\d+$/.test(key) || !Number.isSafeInteger(value) ||
        value < -2147483648 || value > 2147483647) return;
    const title = dialogTitle(row);
    const normalizedTitle = title.normalize("NFKC").toLowerCase().replace(/[يى]/g, "ی")
      .replace(/[\s\u200c]+/gu, " ").trim();
    if (!normalizedTitle || normalizedTitle === "فضای شخصی" || normalizedTitle === "saved messages") return;
    if (contactsOnly) {
      result.contacts.push({id: key, name: title});
      return;
    }
    if (!allowed.has(key)) return;
    result.attempted++;
    const alreadySelected = row.classList.contains("IRzoCT");
    const previous = new Map(messageRows().map(message => [message, message.getAttribute("data-sid")]));
    row.click();
    const loaded = await waitFor(() => row.isConnected &&
      row.getAttribute("data-dialog-key") === key && row.classList.contains("IRzoCT") &&
      messageRows().some(message => alreadySelected || previous.get(message) !== message.getAttribute("data-sid")), 1900);
    if (!canContinue() || !loaded) {
      result.incomplete = true;
      return;
    }
    const messages = messageRows().slice(-contextLimit).flatMap(message => {
      const text = message.innerText.trim();
      if (!text) return [];
      if (cutoff) {
        const date = timestamp(message);
        if (!Number.isFinite(date) || date > started + 300000) {
          result.undated++;
          return [];
        }
        if (date < cutoff) {
          result.outsideRange++;
          return [];
        }
      }
      return [{text, direction: messageDirection(message)}];
    });
    if (messages.length) result.conversations.push({id: key, title, messages});
    else if (!cutoff) result.incomplete = true;
  }

  async function scanRows(item) {
    const seen = new Set();
    const scroller = scrollParent(rows()[0]);
    const oldScroll = scroller?.scrollTop;
    if (scroller) {
      scroller.scrollTop = 0;
      await new Promise(resolve => setTimeout(resolve, 200));
    }
    try {
      while (canContinue() && (!item || isActive(item))) {
        const bounds = scroller?.getBoundingClientRect();
        for (const row of rows()) {
          if (!canContinue() || (item && !isActive(item))) return false;
          if (!row.isConnected) continue;
          const box = row.getBoundingClientRect();
          if (bounds && (box.bottom <= bounds.top || box.top >= bounds.bottom)) continue;
          const key = row.getAttribute("data-dialog-key");
          if (seen.has(key)) continue;
          seen.add(key);
          await inspectRow(row, key);
          if (contactsOnly ? result.contacts.length >= 100 : result.attempted >= Math.min(recentLimit, allowed.size)) return canContinue();
        }
        if (!scroller) return true;
        if (!scroller.isConnected || !rows().length) return false;
        if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2) {
          const height = scroller.scrollHeight;
          if (!await waitFor(() => scroller.scrollHeight > height, 650)) return canContinue();
        }
        const before = scroller.scrollTop;
        scroller.scrollTop += Math.max(1, Math.floor(scroller.clientHeight * 0.8));
        if (scroller.scrollTop <= before) return false;
        await new Promise(resolve => setTimeout(resolve, 200));
      }
      return false;
    } finally {
      if (scroller?.isConnected && !stopped) scroller.scrollTop = oldScroll;
    }
  }

  if (!tabs && !rows().length) return null;
  const originalTab = Array.from(tabs?.querySelectorAll('[data-testid="dialog-tab"]') || []).find(isActive);
  document.addEventListener("pointerdown", stopOnInteraction, true);
  document.addEventListener("keydown", stopOnInteraction, true);
  document.addEventListener("wheel", stopOnInteraction, true);
  try {
    const personal = tab("1");
    if (!await select(personal)) return {...result, unavailable: "personal-folder"};
    if (!await scanRows(personal) || !canContinue()) result.incomplete = true;
  } finally {
    if (!stopped && originalTab?.isConnected && !isActive(originalTab)) originalTab.click();
    document.removeEventListener("pointerdown", stopOnInteraction, true);
    document.removeEventListener("keydown", stopOnInteraction, true);
    document.removeEventListener("wheel", stopOnInteraction, true);
  }
  result.incomplete ||= !canContinue();
  return result;
}
