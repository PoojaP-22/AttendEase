import AttendanceButtonGroup from "./AttendanceButtonGroup";

export default function StudentRowCard({ student, value, onSelect }) {
  return (
    <article className="student-card glass-card">
      <div>
        <h3>{student.name}</h3>
        <p>{student.student_id} | Roll {student.roll_number || "-"}</p>
      </div>
      <AttendanceButtonGroup value={value} onSelect={onSelect} />
    </article>
  );
}
