/*
 * کلاینت کوچک REST برای سرور OpenCode (V2).
 * مستندات: https://opencode.ai/docs/api
 *
 * مسیرهای استفاده شده:
 *   GET  /api/info                       بررسی سلامت سرور
 *   GET  /api/session/{id}               بررسی وجود جلسه ذخیرهشده
 *   POST /api/session                    ساخت جلسه
 *   POST /api/session/{id}/prompt        ارسال پرسش
 *   GET  /api/session/{id}/message       خواندن پاسخ
 *   POST /api/session/{id}/interrupt     توقف پاسخ در جریان
 *   DELETE /api/session/{id}             حذف جلسه موقت اسکن
 *   POST /api/experimental/fs/write      نوشتن فایل SKILL.md
 *   GET  /api/fs/read/*                  خواندن مهارت موجود برای محافظت از آن
 *   POST /api/location/reload            بارگذاری مجدد مهارتها
 *   GET  /api/model                      فهرست مدلها
 *   POST /api/session/{id}/model         تغییر مدل جلسه
 *   GET  /api/fs/list                    فهرست پوشههای پروژه
 */
import { monitoredFetch } from "./monitor-traffic.js";

export const OpenCode = (() => {
  function operationOf(path) {
    const endpoint = path.split("?")[0];
    const session = endpoint.match(/^\/api\/session\/[^/]+(?:\/(prompt|message|interrupt|model|permission))?$/);
    if (session) return session[1] ? "/api/session/{id}/" + session[1] : "/api/session/{id}";
    if (endpoint.startsWith("/api/fs/read/")) return "/api/fs/read/{path}";
    if (["/api/info", "/api/session", "/api/model", "/api/fs/list", "/api/location/reload",
      "/api/experimental/fs/write", "/api/permission"].includes(endpoint)) return endpoint;
    return "OpenCode API";
  }
  function baseUrl(settings) {
    return String((settings && settings.baseUrl) || DEFAULT_SETTINGS.baseUrl)
      .trim()
      .replace(/\/+$/, "");
  }

  function makeError(message, status, providerError) {
    const error = new Error(message);
    error.status = status;
    error.providerError = providerError;
    return error;
  }

  // سرویس مشترک OpenCode V2 از Basic Auth با نام کاربری «opencode» استفاده میکند.
  function basicAuth(password) {
    const bytes = new TextEncoder().encode(`opencode:${password}`);
    let binary = "";
    bytes.forEach((byte) => (binary += String.fromCharCode(byte)));
    return `Basic ${btoa(binary)}`;
  }

  async function request(settings, path, options = {}) {
    const {
      method = "GET",
      body,
      rawBody,
      contentType,
      timeout = 12000,
      signal,
    } = options;

    const controller = new AbortController();
    const relayAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) controller.abort();
      else signal.addEventListener("abort", relayAbort, { once: true });
    }
    const timer = setTimeout(() => controller.abort(new DOMException("OpenCode request timed out", "TimeoutError")), timeout);

    const headers = {
      "content-type": contentType || (rawBody !== undefined ? "application/octet-stream" : "application/json"),
    };
    if (settings && settings.token) {
      headers.authorization = basicAuth(settings.token);
    }

    let response;
    try {
      response = await monitoredFetch("OpenCode", operationOf(path), baseUrl(settings) + path, {
        method,
        headers,
        body: rawBody !== undefined ? rawBody : body === undefined ? undefined : JSON.stringify(body),
        redirect: settings?.rejectRedirects ? "error" : "follow",
        signal: controller.signal,
      });
    } catch (error) {
      clearTimeout(timer);
      if (controller.signal.aborted && !(signal && signal.aborted)) {
        throw makeError("زمان اتصال به سرور OpenCode به پایان رسید.", 0);
      }
      if (signal && signal.aborted) throw error;
      throw makeError(
        "نمیتوان به سرور OpenCode متصل شد. مطمئن شوید دستور opencode serve اجرا است و آدرس سرور در تنظیمات درست است.",
        0
      );
    } finally {
      if (signal) signal.removeEventListener("abort", relayAbort);
    }

    let payload = null;
    let rawText = "";
    try {
      rawText = await response.text();
      payload = rawText ? JSON.parse(rawText) : null;
    } catch (_) {
      payload = null;
    }
    clearTimeout(timer);

    if (!response.ok) {
      const detail =
        (payload && payload.data && (payload.data.message || payload.data.name)) ||
        (payload && payload.message) ||
        "";
      throw makeError(
        `سرور OpenCode خطا داد (${response.status})${detail ? `: ${detail}` : ""}`,
        response.status,
        payload || rawText
      );
    }

    if (payload && Object.prototype.hasOwnProperty.call(payload, "data")) {
      return payload.data;
    }
    return payload === null ? rawText : payload;
  }

  function check(settings) {
    return request(settings, "/api/info", { timeout: 5000 });
  }

  function getSession(settings, sessionID) {
    return request(settings, `/api/session/${encodeURIComponent(sessionID)}`, {
      timeout: 6000,
    });
  }

  async function createSession(settings, options = {}) {
    const body = {
      title: options.title || "دستیار تب جدید",
      metadata: { source: "chrome-newtab-assistant" },
    };
    if (options.agent) body.agent = options.agent;
    if (options.model) body.model = options.model;
    if (Array.isArray(options.permissions) && options.permissions.length) {
      body.permissions = options.permissions;
    }
    if (settings && settings.directory) {
      body.location = { directory: settings.directory };
    }
    return request(settings, "/api/session", { method: "POST", body });
  }

  function removeSession(settings, sessionID) {
    return request(settings, `/api/session/${encodeURIComponent(sessionID)}`, {
      method: "DELETE",
      timeout: 6000,
    });
  }

  async function ensureSession(settings, sessionID, options = {}) {
    if (sessionID) {
      try {
        await getSession(settings, sessionID);
        return sessionID;
      } catch (error) {
        if (error.status !== 404) throw error;
      }
    }
    const session = await createSession(settings, options);
    if (!session || !session.id) {
      throw makeError("سرور شناسه جلسه جدیدی برنگرداند.", 0);
    }
    return session.id;
  }

  function writeFile(settings, filePath, content) {
    return request(
      settings,
      `/api/experimental/fs/write?path=${encodeURIComponent(filePath)}`,
      { method: "POST", rawBody: content, timeout: 10000 }
    );
  }

  function readFile(settings, filePath, locationDirectory) {
    const location = locationDirectory
      ? `?location%5Bdirectory%5D=${encodeURIComponent(locationDirectory)}`
      : "";
    return request(settings, `/api/fs/read/${encodeURIComponent(filePath)}${location}`, {
      timeout: 8000,
    });
  }

  function reloadLocation(settings) {
    return request(settings, "/api/location/reload", { method: "POST", timeout: 8000 });
  }

  function listModels(settings, locationDirectory) {
    const location = locationDirectory
      ? `?location%5Bdirectory%5D=${encodeURIComponent(locationDirectory)}`
      : "";
    return request(settings, `/api/model${location}`, { timeout: 10000 });
  }

  function defaultModel(settings, locationDirectory) {
    const location = locationDirectory
      ? `?location%5Bdirectory%5D=${encodeURIComponent(locationDirectory)}`
      : "";
    return request(settings, `/api/model/default${location}`, { timeout: 10000 });
  }

  function switchModel(settings, sessionID, model) {
    return request(settings, `/api/session/${encodeURIComponent(sessionID)}/model`, {
      method: "POST",
      body: { model },
      timeout: 10000,
    });
  }

  function listDirectory(settings, path, locationDirectory) {
    const params = [];
    if (path) params.push(`path=${encodeURIComponent(path)}`);
    if (locationDirectory) {
      params.push(`location%5Bdirectory%5D=${encodeURIComponent(locationDirectory)}`);
    }
    return request(settings, `/api/fs/list${params.length ? `?${params.join("&")}` : ""}`, {
      timeout: 10000,
    });
  }

  function prompt(settings, sessionID, text, options = {}) {
    const body = {text};
    if (options.system) body.system = options.system;
    return request(
      settings,
      `/api/session/${encodeURIComponent(sessionID)}/prompt`,
      { method: "POST", body, timeout: 15000, signal: options.signal }
    );
  }

  function sleep(ms, signal) {
    return new Promise((resolve, reject) => {
      if (signal && signal.aborted) {
        reject(new DOMException("Aborted", "AbortError"));
        return;
      }
      const timer = setTimeout(() => {
        signal && signal.removeEventListener("abort", onAbort);
        resolve();
      }, ms);
      const onAbort = () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      };
      if (signal) signal.addEventListener("abort", onAbort, { once: true });
    });
  }

  function textOf(assistantMessage) {
    const parts = assistantMessage.content || [];
    return parts
      .filter((part) => part && part.type === "text" && part.text)
      .map((part) => part.text)
      .join("\n")
      .trim();
  }

  /*
   * پاسخ بهصورت نهایی ازGET /message خوانده میشود (نه SSE) تا نیازی به
   * مجوزهای اضافی یا نگهداری اتصال طولانی در صفحه تب جدید نباشد.
   */
  async function waitForReply(settings, sessionID, since, options = {}) {
    const {
      signal,
      timeout = 180000,
      interval = 800,
      excludeIds = [],
      onProgress = () => {},
    } = options;
    const deadline = Date.now() + timeout;
    let lastText = "";
    let partialText = "";

    while (Date.now() < deadline) {
      if (signal && signal.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }
      const messages = await request(
        settings,
        `/api/session/${encodeURIComponent(sessionID)}/message?limit=30&order=desc`,
        { timeout: 8000, signal }
      );
      const list = Array.isArray(messages) ? messages : [];

      const streamCandidates = list.filter(
        (message) =>
          message &&
          message.type === "assistant" &&
          !excludeIds.includes(message.id) &&
          (message.time?.created || 0) >= since - 1000
      );
      for (const streaming of streamCandidates) {
        const streamingText = textOf(streaming);
        if (streamingText) {
          partialText = streamingText;
          break;
        }
        if (streaming.error) break;
      }

      const candidates = streamCandidates.filter(
        (message) =>
          message.error ||
          (message.time?.completed && message.time.completed <= Date.now()) ||
          message.finish
      );

      for (const candidate of candidates) {
        if (candidate.error) {
          const failure = candidate.error;
          throw makeError(
            failure.message || failure.data?.message ||
              (typeof failure === "string" ? failure : failure.name) || "خطایی در هنگام تولید پاسخ رخ داد.",
            failure.status ?? failure.statusCode ?? failure.data?.statusCode ?? 0,
            failure
          );
        }
        const text = textOf(candidate);
        if (!text) continue;
        if (candidate.finish !== "tool-calls") {
          return { id: candidate.id, text };
        }
        lastText = text;
      }

      const elapsed = Math.round((timeout - (deadline - Date.now())) / 1000);
      onProgress(elapsed, partialText);
      await sleep(interval, signal);
    }

    if (lastText) return { id: null, text: lastText };
    throw makeError(
      "پاسخ در زمان مقرر دریافت نشد. میتوانید دوباره تلاش کنید یا جلسه جدیدی آغاز کنید.",
      0
    );
  }

  function listPermissions(settings, sessionID) {
    return request(
      settings,
      `/api/session/${encodeURIComponent(sessionID)}/permission`,
      { timeout: 8000 }
    );
  }

  function interrupt(settings, sessionID) {
    return request(
      settings,
      `/api/session/${encodeURIComponent(sessionID)}/interrupt`,
      { method: "POST", timeout: 5000 }
    );
  }

  return {
    check,
    ensureSession,
    prompt,
    waitForReply,
    interrupt,
    getSession,
    createSession,
    removeSession,
    writeFile,
    readFile,
    reloadLocation,
    listModels,
    defaultModel,
    switchModel,
    listDirectory,
    listPermissions,
  };
})();
