/*
 * سرور شبیهساز ساده OpenCode برای تست رابط افزونه بدون اجرای واقعی opencode.
 * اجرا: node tools/mock-opencode.js   (پیشفرض پورت 4096)
 */
const http = require("node:http");

const PORT = Number(process.env.PORT || 4096);
const sessions = new Map();

function json(res, status, data) {
  const body = JSON.stringify(data === undefined ? {} : data);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "access-control-allow-headers": "content-type, authorization",
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (chunk) => (data += chunk));
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (_) {
        resolve({});
      }
    });
  });
}

function replyFor(text) {
  if (String(text || "").includes("کارتابل ورودی هستید")) {
    return JSON.stringify({
      moves: [
        {
          file: "00-inbox/README.md",
          project: "Addon",
          destination: "Addon/README.md",
          status: "moved",
          reason: "مستندات افزونه",
        },
      ],
      tasks: [
        {
          title: "مرور سند ورودی کارتابل",
          note: "",
          priority: "high",
          project: "Addon",
          source: "README.md",
        },
      ],
    });
  }
  if (String(text || "").includes("میخواهم یک مورد کاری جدید")) {
    return JSON.stringify({
      title: "تکمیل مستندات افزونه",
      note: "بخش نصب و تنظیمات",
      project: "Addon",
      priority: "high",
    });
  }
  if (String(text || "").includes("فقط پوشه")) {
    const folder = (String(text || "").match(/پوشه "([^"]+)"/) || [, "ناشناس"])[1];
    return JSON.stringify({
      summary: `خلاصه ${folder}`,
      status: "فعال",
      nextSteps: [`مرور ${folder}`, "بهروزرسانی مستندات"],
      urgent:
        folder === "Addon"
          ? [{ title: "تکمیل مستندات افزونه", note: "", priority: "high", due: "" }]
          : [],
    });
  }
  if (String(text || "").includes("JSON معتبر")) {
    return JSON.stringify({
      urgent: [
        { title: "تکمیل مستندات افزونه", note: "بخش نصب و تنظیمات", priority: "high", due: "" },
        { title: "رفع خطای CORS سرور محلی", note: "", priority: "medium", due: "" },
        { title: "مرور تستهای خودکار", note: "پوشه tools", priority: "low", due: "" },
      ],
      projects: [
        {
          folder: "Addon",
          name: "افزونه دستیار",
          summary: "صفحه تب جدید و اتصال به OpenCode",
          status: "فعال",
          nextSteps: ["تست نهایی", "بهروزرسانی README"],
        },
        {
          folder: "Cloud-ITRC",
          name: "ابر دولت",
          summary: "معماری مرجع ابری",
          status: "در حال بررسی",
          nextSteps: ["مرور مستندات معماری"],
        },
      ],
    });
  }
  const question = String(text || "").split("پرسش کاربر:").pop().trim();
  return (
    "پاسخ شبیهساز OpenCode:\n\n" +
    `پرسش شما: ${question || "(خالی)"}\n\n` +
    "پیشنهاد: ابتدا مورد با اولویت بالا را مشخص کنید، سپس یک گام کوچک و قابل اندازهگیری " +
    "برای آن بردارید و بقیه موارد را در صف بعدی قرار دهید.\n\n" +
    "کد نمونه:\n```js\nconst tasks = await getOpenTasks();\nconsole.log(tasks[0].title);\n```"
  );
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return json(res, 204, {});

  const url = new URL(req.url, `http://localhost:${PORT}`);
  const path = url.pathname;

  if (req.method === "GET" && path === "/api/info") {
    return json(res, 200, {
      version: "mock-1.0",
      status: "ok",
      message: "Mock server",
    });
  }

  if (req.method === "POST" && path === "/api/session") {
    const id = "mock_" + Math.random().toString(36).slice(2, 10);
    sessions.set(id, { messages: [] });
    return json(res, 200, {
      data: { id, title: "دستیار هوشمند برنا", time: { created: Date.now() } },
    });
  }

  if (req.method === "POST" && path === "/api/location/reload") {
    return json(res, 200, { data: {} });
  }

  if (req.method === "GET" && path === "/api/model") {
    return json(res, 200, {
      data: [
        { id: "glm-5.4", modelID: "glm-5.4", providerID: "mock-go", name: "GLM-5.4", type: "chat", enabled: true },
        { id: "beam", modelID: "beam", providerID: "mock-go", name: "Beam", type: "chat", enabled: true },
        { id: "off", modelID: "off", providerID: "mock-go", name: "غیرفعال", type: "chat", enabled: false },
      ],
    });
  }

  const modelSwitchMatch = path.match(/^\/api\/session\/([^/]+)\/model$/);
  if (req.method === "POST" && modelSwitchMatch) {
    await readBody(req);
    return json(res, 200, { data: {} });
  }

  if (req.method === "GET" && path === "/api/fs/list") {
    const target = url.searchParams.get("path") || "";
    if (!target) {
      return json(res, 200, {
        data: [
          { path: "Addon", type: "directory" },
          { path: ".opencode", type: "directory" },
          { path: "Cloud-ITRC", type: "directory" },
          { path: "GCloud", type: "directory" },
          { path: "README.md", type: "file" },
        ],
      });
    }
    // شبیهسازی پوشههای تودرتو
    const parts = target.split("/").filter(Boolean);
    const last = parts[parts.length - 1] || target;
    if (last === "js") {
      return json(res, 200, {
        data: [
          { path: `${target}/app.js`, type: "file" },
          { path: `${target}/opencode.js`, type: "file" },
          { path: `${target}/borna.js`, type: "file" },
          { path: `${target}/calendar.js`, type: "file" },
        ],
      });
    }
    if (last === "tools") {
      return json(res, 200, {
        data: [
          { path: `${target}/mock-opencode.js`, type: "file" },
          { path: `${target}/make_icons.py`, type: "file" },
        ],
      });
    }
    return json(res, 200, {
      data: [
        { path: `${target}/README.md`, type: "file" },
        { path: `${target}/js`, type: "directory" },
        { path: `${target}/tools`, type: "directory" },
      ],
    });
  }

  if (req.method === "POST" && path === "/api/experimental/fs/write") {
    await readBody(req);
    return json(res, 200, { data: { path: url.searchParams.get("path") || "" } });
  }
  if (req.method === "GET" && path.startsWith("/api/fs/read/")) {
    return json(res, 404, { data: { name: "FileNotFoundError" } });
  }

  const sessionMatch = path.match(/^\/api\/session\/([^/]+)$/);
  if (req.method === "DELETE" && sessionMatch) {
    sessions.delete(sessionMatch[1]);
    res.writeHead(204, { "access-control-allow-origin": "*" });
    return res.end();
  }
  if (req.method === "GET" && sessionMatch) {
    const session = sessions.get(sessionMatch[1]);
    if (!session) return json(res, 404, { data: { name: "SessionNotFoundError" } });
    return json(res, 200, { data: { id: sessionMatch[1] } });
  }

  const promptMatch = path.match(/^\/api\/session\/([^/]+)\/prompt$/);
  if (req.method === "POST" && promptMatch) {
    const session = sessions.get(promptMatch[1]);
    if (!session) return json(res, 404, { data: { name: "SessionNotFoundError" } });
    const body = await readBody(req);
    const time = Date.now();
    const delay = Number(process.env.MOCK_DELAY || 0);
    session.messages.push({
      user: { id: "u_" + time, type: "user", text: body.text || "", time: { created: time } },
      answer: {
        id: "a_" + time,
        type: "assistant",
        time: { created: time + 50, completed: time + 400 + delay },
        finish: "stop",
        content: [{ type: "text", text: replyFor(body.text) }],
      },
    });
    return json(res, 200, { data: { id: "in_" + time } });
  }

  const messageMatch = path.match(/^\/api\/session\/([^/]+)\/message$/);
  if (req.method === "GET" && messageMatch) {
    const session = sessions.get(messageMatch[1]);
    if (!session) return json(res, 404, { data: { name: "SessionNotFoundError" } });
    const delay = Number(process.env.MOCK_DELAY || 0);
    const now = Date.now();
    const data = [];
    session.messages.forEach((pair) => {
      data.push(pair.user);
      if (delay && now < pair.answer.time.completed) {
        data.push({
          ...pair.answer,
          finish: undefined,
          time: { ...pair.answer.time, completed: undefined },
        });
      } else {
        data.push(pair.answer);
      }
    });
    return json(res, 200, { data, cursor: { previous: null, next: null } });
  }

  const interruptMatch = path.match(/^\/api\/session\/([^/]+)\/interrupt$/);
  if (req.method === "POST" && interruptMatch) {
    return json(res, 200, { data: {} });
  }

  if (req.method === "POST" && path === "/api/experimental/fs/write") {
    await readBody(req);
    return json(res, 200, { data: { path: url.searchParams.get("path") || "" } });
  }
  if (req.method === "GET" && path.startsWith("/api/fs/read/")) {
    return json(res, 404, { data: { name: "FileNotFoundError" } });
  }
  if (req.method === "POST" && path === "/api/location/reload") {
    return json(res, 200, { data: {} });
  }

  return json(res, 404, { data: { name: "NotFoundError", message: path } });
});

server.listen(PORT, () => {
  console.log(`Mock OpenCode server listening on http://localhost:${PORT}`);
});
