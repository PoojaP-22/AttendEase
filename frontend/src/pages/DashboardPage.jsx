import { useEffect, useMemo, useState } from "react";
import Papa from "papaparse";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  CartesianGrid,
} from "recharts";
import { Download } from "lucide-react";
import { fetchAttendanceReport } from "../services/api";
import { getLocalAttendanceByFilters, localDB } from "../offline/db";

const pieColors = ["#6cc08b", "#ffc29f", "#f28d60", "#7fb5ff"];

export default function DashboardPage() {
  const [report, setReport] = useState(null);

  useEffect(() => {
    const loadReport = async () => {
      try {
        const apiReport = await fetchAttendanceReport();
        setReport(apiReport);
      } catch {
        const localRecords = await getLocalAttendanceByFilters({});
        const students = await localDB.students.toArray();

        const byStatusMap = localRecords.reduce((acc, row) => {
          acc[row.status] = (acc[row.status] || 0) + 1;
          return acc;
        }, {});

        const byStatus = Object.entries(byStatusMap).map(([status, count]) => ({ _id: status, count }));
        const totalAttendance = localRecords.length;
        const presentOrExcused = (byStatusMap.Present || 0) + (byStatusMap.Excused || 0);

        setReport({
          totals: {
            totalStudents: students.length,
            totalAttendance,
            presentOrExcused,
            attendancePercentage: totalAttendance ? Number(((presentOrExcused / totalAttendance) * 100).toFixed(2)) : 0,
          },
          byStatus,
          classWise: [],
        });
      }
    };

    loadReport();
  }, []);

  const monthlyTrend = useMemo(() => {
    if (!report?.classWise?.length) return [];
    return report.classWise.slice(0, 6).map((item, index) => ({
      month: `M${index + 1}`,
      percentage: item.percentage,
    }));
  }, [report]);

  const exportCsv = () => {
    if (!report?.classWise?.length) {
      alert("No class-wise data available for export.");
      return;
    }

    const csv = Papa.unparse(report.classWise);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "attendance_report.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="page-grid">
      <div className="kpi-grid">
        <article className="glass-card kpi-card"><h3>Total Students</h3><p>{report?.totals?.totalStudents || 0}</p></article>
        <article className="glass-card kpi-card"><h3>Present + Excused</h3><p>{report?.totals?.presentOrExcused || 0}</p></article>
        <article className="glass-card kpi-card"><h3>Attendance %</h3><p>{report?.totals?.attendancePercentage || 0}%</p></article>
        <article className="glass-card kpi-card"><button className="small-btn" onClick={exportCsv}><Download size={16} /> Export CSV</button></article>
      </div>

      <div className="chart-grid">
        <div className="glass-card chart-card">
          <h3>Class-wise Comparison</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={report?.classWise || []}>
              <XAxis dataKey="class" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="percentage" fill="#0b5d7a" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="glass-card chart-card">
          <h3>Status Distribution</h3>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={report?.byStatus || []} dataKey="count" nameKey="_id" outerRadius={90}>
                {(report?.byStatus || []).map((entry, index) => (
                  <Cell key={entry._id} fill={pieColors[index % pieColors.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="glass-card chart-card full-width">
          <h3>Monthly Trend</h3>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={monthlyTrend}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip />
              <Line type="monotone" dataKey="percentage" stroke="#f28d60" strokeWidth={3} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}
