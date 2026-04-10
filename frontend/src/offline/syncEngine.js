import { getUnsyncedAttendanceBatch, markAttendanceSynced } from "./db";
import { postBulkAttendance } from "../services/api";

export async function syncUnsyncedAttendance({
  batchSize = 50,
  onStatusChange,
  maxRetries = 3,
} = {}) {
  if (!navigator.onLine) {
    onStatusChange?.("offline");
    return { syncedCount: 0, remaining: null };
  }

  onStatusChange?.("syncing");

  let totalSynced = 0;
  let batch = await getUnsyncedAttendanceBatch(batchSize);

  while (batch.length > 0) {
    let success = false;
    let attempts = 0;

    while (!success && attempts < maxRetries) {
      try {
        await postBulkAttendance(batch);
        await markAttendanceSynced(batch.map((record) => record.attendance_id));
        totalSynced += batch.length;
        success = true;
      } catch (error) {
        attempts += 1;
        if (attempts >= maxRetries) {
          onStatusChange?.("offline");
          return { syncedCount: totalSynced, remaining: batch.length, error };
        }
      }
    }

    batch = await getUnsyncedAttendanceBatch(batchSize);
  }

  onStatusChange?.("synced");
  return { syncedCount: totalSynced, remaining: 0 };
}
