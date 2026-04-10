/* eslint-disable no-restricted-globals */
import { precacheAndRoute } from "workbox-precaching";
import { registerRoute } from "workbox-routing";
import { CacheFirst, NetworkOnly, StaleWhileRevalidate } from "workbox-strategies";
import { BackgroundSyncPlugin } from "workbox-background-sync";
import { ExpirationPlugin } from "workbox-expiration";

precacheAndRoute(self.__WB_MANIFEST);

registerRoute(
  ({ url, request }) => request.method === "GET" && url.pathname.startsWith("/api/students"),
  new CacheFirst({
    cacheName: "students-cache",
    plugins: [
      new ExpirationPlugin({ maxEntries: 80, maxAgeSeconds: 7 * 24 * 60 * 60 }),
    ],
  })
);

registerRoute(
  ({ url, request }) => request.method === "GET" && url.pathname.startsWith("/api/reports/"),
  new StaleWhileRevalidate({
    cacheName: "reports-cache",
    plugins: [
      new ExpirationPlugin({ maxEntries: 120, maxAgeSeconds: 2 * 24 * 60 * 60 }),
    ],
  })
);

registerRoute(
  ({ request }) => request.destination === "image",
  new CacheFirst({
    cacheName: "image-cache",
    plugins: [new ExpirationPlugin({ maxEntries: 100, maxAgeSeconds: 30 * 24 * 60 * 60 })],
  })
);

const bgSyncPlugin = new BackgroundSyncPlugin("attendanceBulkQueue", {
  maxRetentionTime: 24 * 60,
});

registerRoute(
  ({ url, request }) => request.method === "POST" && url.pathname.startsWith("/api/attendance/bulk"),
  new NetworkOnly({
    plugins: [bgSyncPlugin],
  }),
  "POST"
);

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("VidhyalayaAttendanceDB", 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

function getPendingRows() {
  return new Promise(async (resolve, reject) => {
    try {
      const db = await openDB();
      const tx = db.transaction("attendance", "readonly");
      const store = tx.objectStore("attendance");
      const request = store.getAll();
      request.onsuccess = () => {
        const rows = (request.result || []).filter((row) => row.submitted && row.syncStatus === "pending");
        resolve(rows);
      };
      request.onerror = () => reject(request.error);
    } catch (error) {
      reject(error);
    }
  });
}

function updateRows(rows) {
  return new Promise(async (resolve, reject) => {
    try {
      const db = await openDB();
      const tx = db.transaction("attendance", "readwrite");
      const store = tx.objectStore("attendance");
      rows.forEach((row) => store.put(row));
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    } catch (error) {
      reject(error);
    }
  });
}

async function syncPendingAttendance() {
  const pending = await getPendingRows();
  if (!pending.length) return 0;

  const payload = pending.map((row) => ({
    attendance_id: row.attendance_id,
    student_id: row.student_id,
    date: row.date,
    status: row.status,
    subject_id: row.subject_id,
    teacher_id: row.teacher_id,
    attendance_timestamp: row.attendance_timestamp,
  }));

  const authToken = pending[0]?.authToken;
  const response = await fetch("/api/attendance/bulk", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    },
    body: JSON.stringify({ records: payload }),
  });

  if (!response.ok) {
    throw new Error("Background sync request failed");
  }

  const syncedRows = pending.map((row) => ({ ...row, syncStatus: "synced", syncedAt: new Date().toISOString() }));
  await updateRows(syncedRows);
  return syncedRows.length;
}

self.addEventListener("sync", (event) => {
  if (event.tag !== "sync-attendance") return;

  event.waitUntil(
    (async () => {
      let retries = 0;
      let synced = 0;
      while (retries < 5) {
        try {
          synced = await syncPendingAttendance();
          break;
        } catch (error) {
          retries += 1;
          const delay = 2 ** retries * 500;
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }

      const clients = await self.clients.matchAll({ includeUncontrolled: true, type: "window" });
      clients.forEach((client) => client.postMessage({ type: "SYNC_DONE", count: synced }));
    })()
  );
});
