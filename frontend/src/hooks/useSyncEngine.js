import { useCallback, useEffect, useState } from "react";
import { syncUnsyncedAttendance } from "../offline/syncEngine";
import useOnlineStatus from "./useOnlineStatus";

export default function useSyncEngine() {
  const isOnline = useOnlineStatus();
  const [syncState, setSyncState] = useState(isOnline ? "synced" : "offline");
  const [lastSyncedCount, setLastSyncedCount] = useState(0);

  const runSync = useCallback(async () => {
    const result = await syncUnsyncedAttendance({
      batchSize: 50,
      onStatusChange: setSyncState,
    });
    if (result?.syncedCount) setLastSyncedCount(result.syncedCount);
  }, []);

  useEffect(() => {
    if (!isOnline) {
      setSyncState("offline");
      return;
    }

    runSync();
    const intervalId = setInterval(runSync, 20000);
    return () => clearInterval(intervalId);
  }, [isOnline, runSync]);

  return {
    isOnline,
    syncState,
    lastSyncedCount,
    runSync,
  };
}
