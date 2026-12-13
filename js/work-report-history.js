const year = 366 * 86400000;
const eventLimit = 8000;
const list = value => Array.isArray(value) ? value : [];
const byId = values => new Map(list(values).map(item => [item.id, item]));
const short = (value, limit = 180) => typeof value === "string" ? value.slice(0, limit) : "";

function taskEvent(task, kind, at) {
  return {kind, at, taskId: task.id, title: short(task.title), project: short(task.project),
    goalId: task.agentGoalId || "", urgent: ["high", "urgent"].includes(task.priority),
    assisted: ["auto", "inbox"].includes(task.source) || Boolean(task.agentScope)};
}

function taskChanges(change, at) {
  const before = byId(change.oldValue);
  return list(change.newValue).flatMap(task => {
    if (!task?.id || !task.title) return [];
    const old = before.get(task.id);
    if (!old) return task.sample ? [] : [taskEvent(task, "created", task.created || at)];
    if (Boolean(task.done) !== Boolean(old.done)) return [taskEvent(task, task.done ? "completed" : "reopened", at)];
    if (["project", "agentGoalId", "agentKpiId", "title", "note", "due", "priority"].some(key => (old[key] || "") !== (task[key] || "")) ||
        list(task.fileRefs).some(ref => !list(old.fileRefs).some(previous => previous.path === ref.path))) {
      return [taskEvent(task, "updated", at)];
    }
    return [];
  });
}

export function workEventsFromChanges(changes, at = Date.now()) {
  const events = changes.tasks && !changes.inboxRecoveryDirectory ? taskChanges(changes.tasks, at) : [];
  const inbox = changes.lastInboxReport?.newValue;
  if (inbox?.at !== changes.lastInboxReport?.oldValue?.at) {
    for (const move of list(inbox?.moves)) {
      if (move.status === "moved") events.push({kind: "document", at: inbox.at, title: short(move.file), project: short(move.project)});
    }
  }
  const scan = changes.lastScanReport?.newValue;
  if (scan?.at !== changes.lastScanReport?.oldValue?.at) {
    for (const project of list(scan?.folders)) {
      events.push({kind: "scan", at: scan.at, title: short(project), project: short(project)});
    }
  }
  if (changes.okrGoals) {
    const oldGoals = byId(changes.okrGoals.oldValue);
    for (const goal of list(changes.okrGoals.newValue)) {
      if (JSON.stringify(goal) === JSON.stringify(oldGoals.get(goal.id))) continue;
      events.push({kind: "goal", at, title: short(goal.title), goalId: goal.id});
    }
  }
  if (changes.meetings) {
    const key = item => [item.date, item.time, item.url, item.title, item.project].join("|");
    const before = new Set(list(changes.meetings.oldValue).map(key));
    for (const item of list(changes.meetings.newValue)) {
      if (!before.has(key(item))) events.push({kind: "meeting", at,
        title: short(item.title), project: short(item.project), meetingDate: item.date});
    }
  }
  return events;
}

export function observeWorkReport() {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !["tasks", "lastInboxReport", "lastScanReport", "okrGoals", "meetings"].some(key => changes[key])) return;
    const now = Date.now();
    const events = workEventsFromChanges(changes, now);
    if (!events.length) return;
    const save = async () => {
      const {workReportEvents = []} = await chrome.storage.local.get("workReportEvents");
      const journal = events.concat(workReportEvents).filter(event => Number.isFinite(event.at) && now - event.at <= year)
        .sort((a, b) => b.at - a.at).slice(0, eventLimit);
      await chrome.storage.local.set({workReportEvents: journal});
    };
    (navigator.locks ? navigator.locks.request("addon-work-report", save) : save())
      .catch(error => console.warn("Could not record work report activity", error));
  });
}

export function collectWorkEvents(records, tasks, activity) {
  const events = [...list(records)];
  const recordedCreations = new Set(events.filter(event => event.kind === "created").map(event => event.taskId));
  for (const task of tasks) {
    if (!task.sample && task.id && Number.isFinite(task.created) && !recordedCreations.has(task.id)) {
      events.push(taskEvent(task, "created", task.created));
    }
  }
  // Older installations retained completion timestamps only in the recent activity log.
  const byTitle = new Map();
  for (const task of tasks) {
    byTitle.set(task.title, byTitle.has(task.title) ? null : task);
  }
  const recordedTransitions = new Map();
  for (const event of events) {
    if (!["completed", "reopened"].includes(event.kind)) continue;
    const key = event.kind + "|" + event.taskId;
    if (!recordedTransitions.has(key)) recordedTransitions.set(key, []);
    recordedTransitions.get(key).push(event.at);
  }
  for (const entry of activity) {
    const match = /^«(.+)» (انجام شد|دوباره باز شد|به موارد باز برگشت)\.$/.exec(entry.message || "");
    if (!match || !Number.isFinite(entry.at)) continue;
    const task = byTitle.get(match[1]);
    if (!task) continue;
    const kind = match[2] === "انجام شد" ? "completed" : "reopened";
    const key = kind + "|" + task.id;
    const times = recordedTransitions.get(key) || [];
    if (times.some(at => Math.abs(at - entry.at) < 15000)) continue;
    recordedTransitions.set(key, [...times, entry.at]);
    events.push(taskEvent(task, kind, entry.at));
  }
  return events;
}
