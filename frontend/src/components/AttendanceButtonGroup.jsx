const statuses = [
  { key: "Present", label: "Present", css: "present" },
  { key: "Absent", label: "Absent", css: "absent" },
  { key: "Late", label: "Late", css: "late" },
  { key: "Excused", label: "Excused", css: "excused" },
];

export default function AttendanceButtonGroup({ value, onSelect }) {
  return (
    <div className="status-grid">
      {statuses.map((status) => (
        <button
          key={status.key}
          className={`status-btn ${status.css} ${value === status.key ? "active" : ""}`}
          onClick={() => onSelect(status.key)}
          type="button"
        >
          {status.label}
        </button>
      ))}
    </div>
  );
}
