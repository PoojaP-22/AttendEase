import useOffline from "../hooks/useOffline";
import { AlertCircle, CheckCircle2, CloudOff, Loader2 } from "lucide-react";

const labels = {
  offline: {
    Icon: CloudOff,
    text: "Offline",
    className: "border-rose-300/70 bg-rose-100 text-rose-700",
    dotClass: "status-offline",
    hint: "Offline: using cached data, sync resumes when online",
  },
  syncing: {
    Icon: Loader2,
    text: "Syncing",
    className: "border-amber-300/70 bg-amber-100 text-amber-700",
    dotClass: "status-syncing",
    hint: "Sync in progress",
  },
  synced: {
    Icon: CheckCircle2,
    text: "Synced",
    className: "border-emerald-300/70 bg-emerald-100 text-emerald-700",
    dotClass: "status-synced",
    hint: "All records synced",
  },
  failed: {
    Icon: AlertCircle,
    text: "Sync Failed",
    className: "border-amber-300/70 bg-amber-100 text-amber-700",
    dotClass: "status-syncing",
    hint: "Internet is on, but server sync failed. Will retry automatically.",
  },
};

export default function SyncBadge({ syncState = "synced" }) {
  const { isOnline } = useOffline();
  const normalized = isOnline ? syncState : "offline";
  const item = labels[normalized] || labels.failed;
  const Icon = item.Icon;

  return (
    <span className={`pill ${item.className}`} role="status" aria-live="polite" title={item.hint}>
      <span className={`status-dot ${item.dotClass}`} aria-hidden />
      <Icon size={14} className={normalized === "syncing" ? "animate-spin" : ""} aria-hidden />
      <span>{item.text}</span>
    </span>
  );
}
