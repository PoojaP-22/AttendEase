import { db } from "../db/dexie";

export async function getPendingRecords(limit = 100) {
  const all = await db.attendance.toArray();
  return all
    .filter((item) => item.submitted && (item.syncStatus === "pending" || item.syncStatus === "failed"))
    .slice(0, limit);
}

export async function markSyncedByIds(ids = []) {
  if (!ids.length) return;
  await Promise.all(
    ids.map(async (id) => {
      const row = await db.attendance.get(id);
      if (row) {
        await db.attendance.put({ ...row, syncStatus: "synced", syncedAt: new Date().toISOString() });
      }
    })
  );
}

export async function markFailedByIds(ids = []) {
  if (!ids.length) return;
  await Promise.all(
    ids.map(async (id) => {
      const row = await db.attendance.get(id);
      if (row) {
        await db.attendance.put({ ...row, syncStatus: "failed" });
      }
    })
  );
}

export async function pendingCountByClass() {
  const all = await db.attendance.toArray();
  const map = {};

  all
    .filter((item) => item.submitted && item.syncStatus !== "synced")
    .forEach((item) => {
      const key = String(item.class);
      map[key] = (map[key] || 0) + 1;
    });

  return map;
}
