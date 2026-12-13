export const activityLimit = 250;

export function activityEntry(message) {
  return {at: Date.now(), message: String(message).slice(0, 1000)};
}

export async function persistActivity(entry, storage = chrome.storage.local) {
  const write = async () => {
    const {activityLog = []} = await storage.get("activityLog");
    const recent = [entry, ...activityLog].sort((a, b) => b.at - a.at).slice(0, activityLimit);
    await storage.set({activityLog: recent});
  };
  return navigator.locks ? navigator.locks.request("addon-activity-log", write) : write();
}
