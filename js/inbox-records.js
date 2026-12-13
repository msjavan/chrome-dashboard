export const inboxFolder = "00-inbox";

export function inboxFileName(value) {
  return String(value || "").trim().split(/[\\/]/).filter(Boolean).at(-1) || "";
}

const pathKey = value => String(value || "").trim().replace(/\\/g, "/").replace(/\/+$/, "");
const absolute = value => /^(?:[a-z]:\/|\/)/i.test(value);
const validComponents = value => !/[\x00-\x1f]/.test(value) && !value.split("/").some(part => part === "." || part === "..");

export function inboxDestination(directory, {file, destination, project}) {
  const root = pathKey(directory);
  const target = pathKey(destination);
  const folder = pathKey(project);
  if (!/^(?:[a-z]:(?:\/|$)|\/)/i.test(root) || /^[a-z][a-z0-9+.-]*:/i.test(target) && !absolute(target) ||
      !validComponents(root) || !validComponents(target) ||
      !validComponents(folder) || !file || !validComponents(file)) return "";
  const windows = /^[a-z]:|^\/\//i.test(root);
  const comparable = value => windows ? value.toLowerCase() : value;
  let relative = target;
  if (absolute(target)) {
    if (!comparable(target).startsWith(comparable(root + "/"))) return "";
    relative = target.slice(root.length + 1);
  } else if (folder && relative && comparable(relative) !== comparable(folder) &&
      !comparable(relative).startsWith(comparable(folder + "/"))) {
    relative = folder + "/" + relative;
  }
  if (!relative) relative = folder;
  if (!relative) return "";
  if (!relative.includes("/") || folder && comparable(relative) === comparable(folder) ||
      /[\\/]$/.test(String(destination || ""))) relative += "/" + file;
  const first = relative.split("/")[0];
  if (!first || comparable(first) === comparable(inboxFolder)) return "";
  return root + "/" + relative;
}

export function sameInboxDestination(first, second) {
  const a = pathKey(first);
  const b = pathKey(second);
  return /^[a-z]:\/|^\/\//i.test(a) ? a.toLowerCase() === b.toLowerCase() : a === b;
}

export function inboxTaskSource(task) {
  const marker = "منبع: " + inboxFolder + "/";
  const firstLine = String(task.note || "").split(/\r?\n/, 1)[0];
  return task.inboxFile || (firstLine.startsWith(marker) ? inboxFileName(firstLine.slice(marker.length)) : "");
}

export function attachInboxFile(task, record) {
  if (record.status !== "moved" || !record.destination) return task;
  const refs = task.fileRefs || [];
  if (refs.some(ref => sameInboxDestination(ref.path, record.destination))) return task;
  return {...task, fileRefs: [...refs, {name: inboxFileName(record.destination), path: record.destination, at: record.at}]};
}

export function mergeInboxDocuments(previous, incoming) {
  const documents = [...previous];
  for (const record of incoming) {
    const index = documents.findIndex(doc => inboxFileName(doc.file) === inboxFileName(record.file) &&
      (doc.status === "moved" && record.status === "moved"
        ? sameInboxDestination(doc.destination, record.destination)
        : doc.status !== "moved" && record.status !== "moved"));
    if (index >= 0) {
      const current = documents[index];
      documents[index] = {
        ...(current.at > record.at ? current : record),
        taskIds: [...new Set([...(current.taskIds || []), ...(record.taskIds || [])])],
      };
    } else {
      documents.push(record);
    }
  }
  return documents.sort((a, b) => b.at - a.at);
}

export function recoverInboxDocuments(directory, records, activity) {
  const known = records.map(record => ({
    ...record,
    file: inboxFileName(record.file),
    destination: record.status === "moved" ? inboxDestination(directory, record) || record.destination : record.destination,
  }));
  const recovered = [];
  for (const entry of activity) {
    const match = /^کارتابل ورودی — (.+?): منتقل شد \((.+)\)$/.exec(entry.message || "");
    if (!match || !Number.isFinite(entry.at)) continue;
    const file = inboxFileName(match[1]);
    const destination = inboxDestination(directory, {file, destination: match[2]});
    if (destination && !known.some(record => record.status === "moved" &&
        record.file === file && sameInboxDestination(record.destination, destination))) recovered.push({file, destination, status: "moved", reason: "بازیابی‌شده از گزارش فعالیت‌ها", at: entry.at, taskIds: []});
  }
  return mergeInboxDocuments(known, recovered);
}
