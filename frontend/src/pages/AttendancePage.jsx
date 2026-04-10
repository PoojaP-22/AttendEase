import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Download, MessageSquareWarning, QrCode } from "lucide-react";
import StudentRowCard from "../components/StudentRowCard";
import VoiceAttendancePanel from "../components/VoiceAttendancePanel";
import QrScannerModal from "../components/QrScannerModal";
import { fetchStudents } from "../services/api";
import {
  getCachedStudentsByClassSection,
  queueAttendanceRecord,
  saveStudentsToCache,
} from "../offline/db";

const PAGE_LIMIT = 50;

export default function AttendancePage() {
  const [searchParams] = useSearchParams();
  const className = searchParams.get("class") || "10";
  const section = searchParams.get("section") || "A";
  const subjectId = searchParams.get("subject") || "SUB001";
  const teacherId = searchParams.get("teacher") || "T001";

  const [students, setStudents] = useState([]);
  const [attendanceMap, setAttendanceMap] = useState({});
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [showScanner, setShowScanner] = useState(false);

  const date = useMemo(() => new Date().toISOString().slice(0, 10), []);

  useEffect(() => {
    const loadStudents = async () => {
      try {
        const response = await fetchStudents({ class: className, section, page, limit: PAGE_LIMIT });
        setStudents(response.data || []);
        setTotal(response.pagination?.total || response.data?.length || 0);
        await saveStudentsToCache(response.data || []);
      } catch {
        const cached = await getCachedStudentsByClassSection(className, section, page, PAGE_LIMIT);
        setStudents(cached.data || []);
        setTotal(cached.total || 0);
      }
    };

    loadStudents();
  }, [className, section, page]);

  const markAttendance = async (student, status) => {
    setAttendanceMap((prev) => ({ ...prev, [student.student_id]: status }));

    await queueAttendanceRecord({
      attendance_id: `${date}_${student.student_id}_${subjectId}`,
      student_id: student.student_id,
      date,
      status,
      subject_id: subjectId,
      teacher_id: teacherId,
      attendance_timestamp: Math.floor(Date.now() / 1000),
      class: className,
      section,
    });
  };

  const simulateSmsAlert = () => {
    const absentees = Object.values(attendanceMap).filter((status) => status === "Absent").length;
    alert(`SMS simulation: alerts sent for ${absentees} absent students.`);
  };

  const handleVoiceMark = (transcript) => {
    const lower = transcript.toLowerCase();
    const student = students.find((entry) => lower.includes(entry.name.toLowerCase()) || lower.includes(entry.student_id.toLowerCase()));
    if (!student) return;

    if (lower.includes("absent")) markAttendance(student, "Absent");
    else if (lower.includes("late")) markAttendance(student, "Late");
    else if (lower.includes("excused")) markAttendance(student, "Excused");
    else markAttendance(student, "Present");
  };

  const handleScanSuccess = (studentId) => {
    const student = students.find((entry) => entry.student_id === studentId.trim());
    if (student) markAttendance(student, "Present");
  };

  return (
    <section className="page-grid">
      <div className="glass-card page-card">
        <h2>Attendance | Class {className}-{section}</h2>
        <div className="actions-row">
          <VoiceAttendancePanel onVoiceMark={handleVoiceMark} />
          <button className="small-btn" onClick={() => setShowScanner(true)} type="button">
            <QrCode size={16} /> Scan QR
          </button>
          <button className="small-btn" onClick={simulateSmsAlert} type="button">
            <MessageSquareWarning size={16} /> SMS Alert Demo
          </button>
          <button className="small-btn" onClick={() => alert("CSV export is available from Dashboard") } type="button">
            <Download size={16} /> Export CSV
          </button>
        </div>
      </div>

      <div className="student-list">
        {students.map((student) => (
          <StudentRowCard
            key={student.student_id}
            student={student}
            value={attendanceMap[student.student_id]}
            onSelect={(status) => markAttendance(student, status)}
          />
        ))}
      </div>

      <div className="pagination-row">
        <button disabled={page === 1} onClick={() => setPage((p) => p - 1)} className="small-btn" type="button">Previous</button>
        <span>Page {page} of {Math.max(1, Math.ceil(total / PAGE_LIMIT))}</span>
        <button disabled={page >= Math.ceil(total / PAGE_LIMIT)} onClick={() => setPage((p) => p + 1)} className="small-btn" type="button">Next</button>
      </div>

      <QrScannerModal open={showScanner} onClose={() => setShowScanner(false)} onScanSuccess={handleScanSuccess} />
    </section>
  );
}
