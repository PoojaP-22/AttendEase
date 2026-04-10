import { useCallback, useEffect } from "react";
import { db } from "../db/dexie";
import { postBulkAttendance } from "../services/api";
import { getPendingRecords, markFailedByIds, markSyncedByIds } from "../utils/syncQueue";
import useAttendanceStore from "../store/attendanceStore";

async function registerBackgroundSync() {
  if (!("serviceWorker" in navigator)) return;
  const registration = await navigator.serviceWorker.ready;
  if ("sync" in registration) {
    await registration.sync.register("sync-attendance");
  }
}

export default function useSync() {
  const setSyncState = useAttendanceStore((s) => s.setSyncState);
  const notify = useAttendanceStore((s) => s.notify);

  const runSync = useCallback(async () => {
    if (!navigator.onLine) {
      setSyncState("offline");
      return { synced: 0 };
    }

    const token = localStorage.getItem("att_jwt") || "";
    if (!token || token.startsWith("offline-")) {
      setSyncState("failed");
      notify({ type: "info", message: "Online sync requires login. Please login again to sync cached attendance." });
      return { synced: 0, authRequired: true };
    }

    setSyncState("syncing");
    let totalSynced = 0;

    for (;;) {
      const batch = await getPendingRecords(100);
      if (!batch.length) break;

      try {
        const payload = batch.map((row) => ({
          attendance_id: row.attendance_id,
          student_id: row.student_id,
          date: row.date,
          status: row.status,
          subject_id: row.subject_id,
          teacher_id: row.teacher_id,
          attendance_timestamp: row.attendance_timestamp,
        }));

        await postBulkAttendance(payload);
        await markSyncedByIds(batch.map((item) => item.id));
        totalSynced += batch.length;
      } catch (error) {
        await markFailedByIds(batch.map((item) => item.id));
        if (error?.response?.status === 401) {
          notify({ type: "error", message: "Session expired. Login again to sync cached attendance." });
        }
        setSyncState("failed");
        await registerBackgroundSync();
        return { synced: totalSynced };
      }
    }

    setSyncState("synced");
    window.dispatchEvent(new CustomEvent("attendance-synced", { detail: { count: totalSynced } }));
    if (totalSynced > 0) {
      notify({ type: "success", message: `${totalSynced} records synced successfully` });
    }

    return { synced: totalSynced };
  }, [notify, setSyncState]);

  const queueSubmit = useCallback(
    async (records) => {
      const now = new Date().toISOString();
      await db.attendance.bulkPut(
        records.map((row) => ({
          ...row,
          submitted: true,
          syncStatus: "pending",
          queuedAt: now,
        }))
      );

      await runSync();
      await registerBackgroundSync();
    },
    [runSync]
  );

  useEffect(() => {
    const onOnline = () => {
      runSync();
    };

    const onSwMessage = (event) => {
      if (event.data?.type === "SYNC_DONE") {
        window.dispatchEvent(new CustomEvent("attendance-synced"));
        if (event.data.count > 0) {
          notify({ type: "success", message: `${event.data.count} records synced successfully` });
        }
      }
    };

    window.addEventListener("online", onOnline);
    navigator.serviceWorker?.addEventListener("message", onSwMessage);

    return () => {
      window.removeEventListener("online", onOnline);
      navigator.serviceWorker?.removeEventListener("message", onSwMessage);
    };
  }, [notify, runSync]);

  return {
    runSync,
    queueSubmit,
  };
}
