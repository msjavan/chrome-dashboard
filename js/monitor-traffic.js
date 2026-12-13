import { monitorCutoff } from "./monitor-window.js";

const DATABASE = "addon-network-monitor";
const TABLE = "requests";
const encoder = new TextEncoder();
let database;

function openDatabase() {
  if (!database) {
    database = new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE, 1);
      request.onupgradeneeded = () => {
        const rows = request.result.createObjectStore(TABLE, {keyPath:"id", autoIncrement:true});
        rows.createIndex("time", "at");
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); database = undefined; };
        resolve(db);
      };
      request.onerror = () => reject(request.error);
    }).catch(error => { database = undefined; throw error; });
  }
  return database;
}

function removeExpired(store, now) {
  const cursor = store.index("time").openCursor(IDBKeyRange.upperBound(monitorCutoff(now), true));
  cursor.onsuccess = () => {
    const row = cursor.result;
    if (!row) return;
    row.delete();
    row.continue();
  };
}

async function record(entry) {
  const db = await openDatabase();
  const tx = db.transaction(TABLE, "readwrite");
  const store = tx.objectStore(TABLE);
  removeExpired(store, entry.at);
  store.add(entry);
}

export async function readNetworkHistory(now = Date.now()) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(TABLE,"readwrite");
    const store = tx.objectStore(TABLE);
    removeExpired(store, now);
    const request = store.index("time").getAll(IDBKeyRange.lowerBound(monitorCutoff(now)));
    tx.oncomplete = () => resolve(request.result.reverse());
    tx.onabort = () => reject(tx.error);
  });
}

function bodySize(body) {
  if (body == null) return 0;
  if (typeof body === "string" || body instanceof URLSearchParams) return encoder.encode(String(body)).length;
  if (body instanceof Blob) return body.size;
  if (body instanceof ArrayBuffer || ArrayBuffer.isView(body)) return body.byteLength;
  return null;
}

function responseSize(response) {
  const length = response.headers.get("content-length");
  const size = length && /^\d+$/.test(length) ? Number(length) : NaN;
  return Number.isSafeInteger(size) ? size : null;
}

export async function monitoredFetch(service, operation, address, options = {}) {
  const start = performance.now();
  let response;
  let failure;
  try {
    response = await fetch(address, options);
    return response;
  } catch (error) {
    failure = error;
    throw error;
  } finally {
    try {
      const origin = new URL(address).origin;
      const status = response?.status || null;
      const result = response
        ? status ? response.ok ? "success" : "http-error" : "opaque"
        : failure?.name === "TimeoutError" ? "timeout"
          : failure?.name === "AbortError" || options.signal?.aborted ? "aborted" : "network-error";
      void record({
        service, operation, origin,
        at:Date.now(), method:options.method || "GET",
        duration:Math.round(performance.now() - start),
        status, result, redirected:response?.redirected || false,
        sent:bodySize(options.body),
        received:response ? responseSize(response) : null,
      }).catch(() => {});
    } catch {
      // Telemetry must not affect the service request.
    }
  }
}
