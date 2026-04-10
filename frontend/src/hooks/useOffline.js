import { useEffect, useState } from "react";

export default function useOffline() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const toOnline = () => setIsOnline(true);
    const toOffline = () => setIsOnline(false);
    const refresh = () => setIsOnline(navigator.onLine);

    window.addEventListener("online", toOnline);
    window.addEventListener("offline", toOffline);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);

    return () => {
      window.removeEventListener("online", toOnline);
      window.removeEventListener("offline", toOffline);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  return {
    isOnline,
    networkLabel: isOnline ? "Online" : "Offline - local login",
  };
}
