import { CloudOff, RefreshCw, CloudCheck } from "lucide-react";

const STATUS_MAP = {
  offline: {
    icon: CloudOff,
    label: "Offline",
    className: "status-dot status-offline",
  },
  syncing: {
    icon: RefreshCw,
    label: "Syncing",
    className: "status-dot status-syncing",
  },
  synced: {
    icon: CloudCheck,
    label: "Synced",
    className: "status-dot status-synced",
  },
};

export default function SyncStatusIndicator({ syncState = "offline" }) {
  const config = STATUS_MAP[syncState] || STATUS_MAP.offline;
  const Icon = config.icon;

  return (
    <div className={`sync-status ${config.className}`}>
      <Icon size={16} className={syncState === "syncing" ? "spin" : ""} />
      <span>{config.label}</span>
    </div>
  );
}
