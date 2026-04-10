import { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  LineChart,
  Line,
  CartesianGrid,
} from "recharts";
import { fetchStudentReport } from "../services/api";
import { localDB } from "../offline/db";

const pieColors = ["#6cc08b", "#ffc29f", "#f28d60", "#7fb5ff"];

export default function StudentReportPage() {
  const [students, setStudents] = useState([]);
  const [studentId, setStudentId] = useState("");
  const [report, setReport] = useState(null);

  useEffect(() => {
    const loadStudents = async () => {
      const cachedStudents = await localDB.students.toArray();
      setStudents(cachedStudents);
      if (cachedStudents[0]) setStudentId(cachedStudents[0].student_id);
    };

    loadStudents();
  }, []);

  useEffect(() => {
    const loadReport = async () => {
      if (!studentId) return;

      try {
        const apiReport = await fetchStudentReport(studentId);
        setReport(apiReport);
      } catch {
        const localAttendance = await localDB.attendanceQueue
          .where("student_id")
          .equals(studentId)
          .toArray();

        const totalDays = localAttendance.length;
        const presentOrExcused = localAttendance.filter((entry) => entry.status === "Present" || entry.status === "Excused").length;

        setReport({
          data: localAttendance,
          summary: {
            totalDays,
            presentOrExcused,
            attendancePercentage: totalDays ? Number(((presentOrExcused / totalDays) * 100).toFixed(2)) : 0,
          },
        });
      }
    };

    loadReport();
  }, [studentId]);

  const statusData = useMemo(() => {
    if (!report?.data) return [];
    const map = report.data.reduce((acc, row) => {
      acc[row.status] = (acc[row.status] || 0) + 1;
      return acc;
    }, {});
    return Object.entries(map).map(([status, count]) => ({ status, count }));
  }, [report]);

  const subjectData = useMemo(() => {
    if (!report?.data) return [];
    const map = report.data.reduce((acc, row) => {
      const key = row.subject_id || "Unknown";
      if (!acc[key]) acc[key] = { subject: key, total: 0, presentOrExcused: 0 };
      acc[key].total += 1;
      if (row.status === "Present" || row.status === "Excused") acc[key].presentOrExcused += 1;
      return acc;
    }, {});

    return Object.values(map).map((item) => ({
      subject: item.subject,
      percentage: Number(((item.presentOrExcused / item.total) * 100).toFixed(2)),
    }));
  }, [report]);

  const monthlyTrend = useMemo(() => {
    if (!report?.data) return [];
    const map = report.data.reduce((acc, row) => {
      const month = (row.date || "").slice(0, 7);
      if (!month) return acc;
      if (!acc[month]) acc[month] = { month, total: 0, presentOrExcused: 0 };
      acc[month].total += 1;
      if (row.status === "Present" || row.status === "Excused") acc[month].presentOrExcused += 1;
      return acc;
    }, {});

    return Object.values(map).map((item) => ({
      month: item.month,
      percentage: Number(((item.presentOrExcused / item.total) * 100).toFixed(2)),
    }));
  }, [report]);

  return (
    <section className="page-grid">
      <div className="glass-card page-card">
        <h2>Student Report</h2>
        <select value={studentId} onChange={(event) => setStudentId(event.target.value)}>
          {students.map((student) => (
            <option key={student.student_id} value={student.student_id}>
              {student.name} ({student.student_id})
            </option>
          ))}
        </select>
        <p>Attendance Percentage: <strong>{report?.summary?.attendancePercentage || 0}%</strong></p>
      </div>

      <div className="chart-grid">
        <div className="glass-card chart-card">
          <h3>Status Pie Chart</h3>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={statusData} dataKey="count" nameKey="status" outerRadius={90}>
                {statusData.map((item, index) => <Cell key={item.status} fill={pieColors[index % pieColors.length]} />)}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="glass-card chart-card">
          <h3>Subject-wise Bar Chart</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={subjectData}>
              <XAxis dataKey="subject" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="percentage" fill="#0b5d7a" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="glass-card chart-card full-width">
          <h3>Monthly Trend Line</h3>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={monthlyTrend}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip />
              <Line dataKey="percentage" stroke="#f28d60" strokeWidth={3} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}
