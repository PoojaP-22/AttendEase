import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Player } from "@lottiefiles/react-lottie-player";
import { CalendarDays, ChartNoAxesCombined, Filter, Sparkles, UserSearch } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import ChartPanel from "../components/ChartPanel";
import { cacheReport, getCachedReport } from "../db/dexie";
import { fetchClasswiseReport, fetchMonthlyReport, fetchStudentById, fetchStudentReport } from "../services/api";

const statusColors = {
  Present: "#22c55e",
  Absent: "#ef4444",
  Late: "#f59e0b",
  Excused: "#3b82f6",
};

const personalizedViz = {
  sectionA: "#1d9e75",
  sectionB: "#14b8a6",
  sectionC: "#4f46e5",
  accentSoft: "#93c5fd",
  accentWarm: "#f9a8d4",
};

export default function Dashboard() {
  const [tab, setTab] = useState("overview");
  const [classwise, setClasswise] = useState([]);
  const [monthly, setMonthly] = useState([]);
  const [studentId, setStudentId] = useState("");
  const [studentReport, setStudentReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState(new Date(Date.now() - 1000 * 60 * 60 * 24 * 30).toISOString().slice(0, 10));
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        if (navigator.onLine) {
          const [cw, mo] = await Promise.all([
            fetchClasswiseReport({ from, to }),
            fetchMonthlyReport({}),
          ]);
          setClasswise(cw);
          setMonthly(mo);
          await cacheReport("classwise", cw);
          await cacheReport("monthly", mo);
        } else {
          const cachedClasswise = await getCachedReport("classwise");
          const cachedMonthly = await getCachedReport("monthly");
          setClasswise(cachedClasswise?.data || []);
          setMonthly(cachedMonthly?.data || []);
        }
      } catch {
        const cachedClasswise = await getCachedReport("classwise");
        const cachedMonthly = await getCachedReport("monthly");
        setClasswise(cachedClasswise?.data || []);
        setMonthly(cachedMonthly?.data || []);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [from, to]);

  const totals = useMemo(() => {
    const totalStudents = classwise.reduce((acc, item) => acc + item.Present + item.Absent + item.Late + item.Excused, 0);
    const presentLike = classwise.reduce((acc, item) => acc + item.Present + item.Excused, 0);
    const chronicAbsentees = classwise.reduce((acc, item) => acc + item.Absent, 0);
    const pendingSync = 0;

    return {
      totalStudents,
      presentPct: totalStudents ? ((presentLike / totalStudents) * 100).toFixed(2) : "0.00",
      chronicAbsentees,
      pendingSync,
    };
  }, [classwise]);

  const statusDistribution = useMemo(() => {
    const accum = classwise.reduce(
      (acc, item) => {
        acc.Present += item.Present || 0;
        acc.Absent += item.Absent || 0;
        acc.Late += item.Late || 0;
        acc.Excused += item.Excused || 0;
        return acc;
      },
      { Present: 0, Absent: 0, Late: 0, Excused: 0 }
    );

    return Object.entries(accum).map(([name, value]) => ({ name, value }));
  }, [classwise]);

  const topAbsentClasses = useMemo(
    () => [...classwise].sort((a, b) => (b.Absent || 0) - (a.Absent || 0)).slice(0, 4),
    [classwise]
  );

  const avgMonthlyAttendance = useMemo(() => {
    if (!monthly.length) return 0;
    const total = monthly.reduce((acc, item) => acc + Number(item.percentage || 0), 0);
    return +(total / monthly.length).toFixed(1);
  }, [monthly]);

  const monthlyLineData = useMemo(() => {
    const map = {};
    monthly.forEach((item) => {
      if (!map[item.date]) map[item.date] = { date: item.date };
      map[item.date][item.section] = item.percentage;
    });
    return Object.values(map);
  }, [monthly]);

  const heatMap = useMemo(() => {
    return monthlyLineData.map((item) => {
      const values = Object.keys(item)
        .filter((k) => k !== "date")
        .map((k) => Number(item[k] || 0));
      const avg = values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
      return { date: item.date, avg };
    });
  }, [monthlyLineData]);

  const monthlySummary = useMemo(() => {
    if (!heatMap.length) {
      return { avg: 0, best: null, risk: null };
    }

    const avg = Math.round(heatMap.reduce((acc, item) => acc + item.avg, 0) / heatMap.length);
    const sorted = [...heatMap].sort((a, b) => b.avg - a.avg);
    return {
      avg,
      best: sorted[0] || null,
      risk: sorted[sorted.length - 1] || null,
    };
  }, [heatMap]);

  const studentKpis = useMemo(() => {
    if (!studentReport) return null;
    const total = Object.values(studentReport.statusCounts || {}).reduce((acc, v) => acc + v, 0);
    const presentLike = (studentReport.statusCounts?.Present || 0) + (studentReport.statusCounts?.Excused || 0);
    const pct = total ? Math.round((presentLike / total) * 100) : 0;
    return { total, pct };
  }, [studentReport]);

  const searchStudent = async () => {
    if (!studentId.trim()) return;
    const [student, report] = await Promise.all([fetchStudentById(studentId.trim()), fetchStudentReport(studentId.trim())]);
    setStudentReport({ ...report, student });
  };

  return (
    <main className="app-shell space-y-4">
      <header className="glass sticky top-2 z-20 flex flex-wrap items-center justify-between gap-3 p-4 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 inline-flex items-center gap-2"><ChartNoAxesCombined size={20} /> Attendance Analytics</h1>
          <p className="mt-1 text-sm text-slate-600">Track attendance trends with cached reporting support.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setTab("overview")} className={`btn-ghost ${tab === "overview" ? "border-emerald-300 bg-emerald-50 text-emerald-700" : ""}`} type="button">Overview</button>
          <button onClick={() => setTab("classwise")} className={`btn-ghost ${tab === "classwise" ? "border-emerald-300 bg-emerald-50 text-emerald-700" : ""}`} type="button">Class-wise</button>
          <button onClick={() => setTab("monthly")} className={`btn-ghost ${tab === "monthly" ? "border-emerald-300 bg-emerald-50 text-emerald-700" : ""}`} type="button">Monthly</button>
          <button onClick={() => setTab("student")} className={`btn-ghost ${tab === "student" ? "border-emerald-300 bg-emerald-50 text-emerald-700" : ""}`} type="button">Student</button>
        </div>
      </header>

      {loading ? (
        <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div className="glass p-4"><div className="skeleton h-4 w-28" /><div className="skeleton mt-3 h-8 w-20" /></div>
          <div className="glass p-4"><div className="skeleton h-4 w-28" /><div className="skeleton mt-3 h-8 w-20" /></div>
          <div className="glass p-4"><div className="skeleton h-4 w-28" /><div className="skeleton mt-3 h-8 w-20" /></div>
          <div className="glass p-4"><div className="skeleton h-4 w-28" /><div className="skeleton mt-3 h-8 w-20" /></div>
        </section>
      ) : null}

      <AnimatePresence mode="wait">
        {tab === "overview" ? (
          <motion.section
            key="overview"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="grid gap-3 md:grid-cols-2 xl:grid-cols-4"
          >
            <article className="glass card-hover relative overflow-hidden p-4 md:col-span-2">
              <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-emerald-200/50 blur-2xl" aria-hidden />
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700"><Sparkles size={14} /> Live Attendance Health</h2>
                  <p className="mt-2 text-3xl font-bold text-slate-900">{totals.presentPct}%</p>
                  <p className="mt-1 text-sm text-slate-600">Average monthly attendance: {avgMonthlyAttendance}%</p>
                </div>
                <Player
                  autoplay
                  loop
                  src="https://assets10.lottiefiles.com/packages/lf20_jcikwtux.json"
                  style={{ height: 90, width: 90 }}
                />
              </div>
            </article>

            <article className="glass card-hover p-4">
              <h2 className="text-sm text-slate-500">Total Records</h2>
              <p className="mt-2 text-3xl font-bold text-slate-900">{totals.totalStudents}</p>
              <p className="mt-1 text-xs text-slate-500">From selected date range</p>
            </article>

            <article className="glass card-hover p-4">
              <h2 className="text-sm text-slate-500">Chronic Absences</h2>
              <p className="mt-2 text-3xl font-bold text-slate-900">{totals.chronicAbsentees}</p>
              <p className="mt-1 text-xs text-slate-500">Needs intervention focus</p>
            </article>

            <article className="glass card-hover p-4">
              <h2 className="text-sm text-slate-500">Pending Sync</h2>
              <p className="mt-2 text-3xl font-bold text-slate-900">{totals.pendingSync}</p>
              <p className="mt-1 text-xs text-slate-500">Queued updates to server</p>
            </article>

            <article className="glass card-hover p-4">
              <h2 className="text-sm text-slate-500">Status Distribution</h2>
              {statusDistribution.some((item) => item.value > 0) ? (
                <div className="mt-2 h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={statusDistribution}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={44}
                        outerRadius={72}
                        paddingAngle={2}
                        animationDuration={500}
                      >
                        {statusDistribution.map((entry) => (
                          <Cell key={entry.name} fill={statusColors[entry.name]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                  <Player
                    autoplay
                    loop
                    src="https://assets5.lottiefiles.com/packages/lf20_t9gkkhz4.json"
                    style={{ height: 48, width: 48 }}
                  />
                  No attendance distribution data yet.
                </div>
              )}
            </article>

            <article className="glass card-hover p-4 md:col-span-2">
              <h2 className="text-sm text-slate-500">Top Absent Classes</h2>
              {topAbsentClasses.length ? (
                <div className="mt-3 space-y-2">
                  {topAbsentClasses.map((item) => {
                    const total = (item.Present || 0) + (item.Absent || 0) + (item.Late || 0) + (item.Excused || 0);
                    const absentPct = total ? Math.round(((item.Absent || 0) / total) * 100) : 0;
                    return (
                      <div key={item.class} className="rounded-xl border border-slate-200 bg-white/85 p-2.5">
                        <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
                          <span>Class {item.class}</span>
                          <span>{item.Absent} absent ({absentPct}%)</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-rose-100">
                          <div className="h-full rounded-full bg-linear-to-r from-rose-300 to-rose-500" style={{ width: `${absentPct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-2 text-sm text-slate-500">No absence trends available.</p>
              )}
            </article>

            <article className="glass card-hover p-4 xl:col-span-2">
              <h2 className="text-sm text-slate-500">Recent Trend Snapshot</h2>
              {monthlyLineData.length ? (
                <div className="mt-3 h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={monthlyLineData.slice(-12)}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#dbe3ee" />
                      <XAxis dataKey="date" stroke="#6b7280" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 100]} stroke="#6b7280" tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Line type="monotone" dataKey="A" stroke="#1d9e75" strokeWidth={2.5} dot={false} />
                      <Line type="monotone" dataKey="B" stroke="#f59e0b" strokeWidth={2.5} dot={false} />
                      <Line type="monotone" dataKey="C" stroke="#3b82f6" strokeWidth={2.5} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="mt-2 text-sm text-slate-500">No monthly trend data available yet.</p>
              )}
            </article>
          </motion.section>
        ) : null}

        {tab === "classwise" ? (
          <motion.section
            key="classwise"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="glass p-4"
          >
            <div className="mb-3 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
              <span className="inline-flex items-center gap-1 text-sm font-medium text-slate-600"><Filter size={14} /> Filter</span>
              <input className="input-glass max-w-52" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              <input className="input-glass max-w-52" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
            <ChartPanel title="Class-wise Status Comparison">
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={classwise}>
                  <defs>
                    <linearGradient id="presentGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#34d399" />
                      <stop offset="100%" stopColor="#22c55e" />
                    </linearGradient>
                    <linearGradient id="absentGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#f87171" />
                      <stop offset="100%" stopColor="#ef4444" />
                    </linearGradient>
                    <linearGradient id="lateGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#fbbf24" />
                      <stop offset="100%" stopColor="#f59e0b" />
                    </linearGradient>
                    <linearGradient id="excusedGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#60a5fa" />
                      <stop offset="100%" stopColor="#3b82f6" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#d1d5db" />
                  <XAxis dataKey="class" stroke="#6b7280" />
                  <YAxis stroke="#6b7280" />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Present" fill="url(#presentGrad)" radius={[6, 6, 0, 0]} animationDuration={420} />
                  <Bar dataKey="Absent" fill="url(#absentGrad)" radius={[6, 6, 0, 0]} animationDuration={500} />
                  <Bar dataKey="Late" fill="url(#lateGrad)" radius={[6, 6, 0, 0]} animationDuration={560} />
                  <Bar dataKey="Excused" fill="url(#excusedGrad)" radius={[6, 6, 0, 0]} animationDuration={620} />
                </BarChart>
              </ResponsiveContainer>
            </ChartPanel>
          </motion.section>
        ) : null}

        {tab === "monthly" ? (
          <motion.section
            key="monthly"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="glass space-y-4 p-4"
          >
            <div className="grid gap-3 md:grid-cols-3">
              <article className="glass card-hover p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Monthly Average</p>
                <p className="mt-2 text-3xl font-bold text-slate-900">{monthlySummary.avg}%</p>
                <p className="text-xs text-slate-500">Across last 30 days</p>
              </article>
              <article className="glass card-hover p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Best Day</p>
                <p className="mt-2 text-xl font-bold text-slate-900">{monthlySummary.best ? monthlySummary.best.date : "N/A"}</p>
                <p className="text-xs text-emerald-600">{monthlySummary.best ? `${Math.round(monthlySummary.best.avg)}% attendance` : "No data"}</p>
              </article>
              <article className="glass card-hover p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Need Attention</p>
                <p className="mt-2 text-xl font-bold text-slate-900">{monthlySummary.risk ? monthlySummary.risk.date : "N/A"}</p>
                <p className="text-xs text-rose-600">{monthlySummary.risk ? `${Math.round(monthlySummary.risk.avg)}% attendance` : "No data"}</p>
              </article>
            </div>

            <article className="glass flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Monthly Performance Story</h2>
                <p className="text-sm text-slate-600">Personalized theme visualization for section-wise attendance trend.</p>
              </div>
              <Player
                autoplay
                loop
                src="https://assets3.lottiefiles.com/packages/lf20_iorpbol0.json"
                style={{ height: 96, width: 96 }}
              />
            </article>

            <ChartPanel title="Monthly Trend by Section">
              <ResponsiveContainer width="100%" height={320}>
                <LineChart data={monthlyLineData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#d1d5db" />
                  <XAxis dataKey="date" stroke="#6b7280" />
                  <YAxis domain={[0, 100]} stroke="#6b7280" />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="A" stroke={personalizedViz.sectionA} strokeWidth={3} dot={{ r: 2 }} animationDuration={450} />
                  <Line type="monotone" dataKey="B" stroke={personalizedViz.sectionB} strokeWidth={3} dot={{ r: 2 }} animationDuration={520} />
                  <Line type="monotone" dataKey="C" stroke={personalizedViz.sectionC} strokeWidth={3} dot={{ r: 2 }} animationDuration={580} />
                </LineChart>
              </ResponsiveContainer>
            </ChartPanel>

            <ChartPanel title="Heatmap Calendar">
              <div className="grid grid-cols-5 gap-2 sm:grid-cols-7 lg:grid-cols-10">
                {heatMap.map((item) => {
                  const tone = item.avg >= 90 ? "bg-teal-100 text-teal-700" : item.avg >= 75 ? "bg-sky-100 text-sky-700" : "bg-rose-100 text-rose-700";
                  return (
                    <div key={item.date} className={`rounded-lg border border-white/70 p-2 text-center text-xs shadow-sm ${tone}`}>
                      <span>{item.date.slice(8, 10)}</span>
                      <small className="block font-semibold">{Math.round(item.avg)}%</small>
                    </div>
                  );
                })}
              </div>
            </ChartPanel>
          </motion.section>
        ) : null}

        {tab === "student" ? (
          <motion.section
            key="student"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="glass space-y-4 p-4"
          >
            <div className="mb-3 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
              <span className="inline-flex items-center gap-1 text-sm font-medium text-slate-600"><UserSearch size={14} /> Student</span>
              <input
                className="input-glass max-w-sm"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                placeholder="Enter student ID"
              />
              <button className="btn-primary" type="button" onClick={searchStudent}>Load Student</button>
              <button className="btn-ghost" type="button" onClick={() => window.print()}><CalendarDays size={14} /> Download PDF report</button>
            </div>

            {studentReport ? (
              <div className="space-y-3 print-scope">
                <article className="glass flex flex-wrap items-center justify-between gap-3 p-4">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">{studentReport.student.name}</h2>
                    <p className="text-sm text-slate-600">Class {studentReport.student.class} - {studentReport.student.section}</p>
                    <p className="text-sm text-slate-600">{studentReport.student.village}</p>
                  </div>
                  <Player
                    autoplay
                    loop
                    src="https://assets9.lottiefiles.com/packages/lf20_6wutsrox.json"
                    style={{ height: 84, width: 84 }}
                  />
                </article>

                <div className="grid gap-3 md:grid-cols-3">
                  <article className="glass p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Attendance Score</p>
                    <p className="mt-2 text-3xl font-bold text-slate-900">{studentKpis?.pct || 0}%</p>
                  </article>
                  <article className="glass p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total Sessions</p>
                    <p className="mt-2 text-3xl font-bold text-slate-900">{studentKpis?.total || 0}</p>
                  </article>
                  <article className="glass p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Absent Days</p>
                    <p className="mt-2 text-3xl font-bold text-slate-900">{studentReport.absentDates?.length || 0}</p>
                  </article>
                </div>

                <ChartPanel title="Personal P/A/L/E Breakdown">
                  <ResponsiveContainer width="100%" height={260}>
                    <PieChart>
                      <Pie data={Object.entries(studentReport.statusCounts).map(([name, value]) => ({ name, value }))} dataKey="value" nameKey="name" outerRadius={90} animationDuration={480}>
                        {Object.keys(studentReport.statusCounts).map((name) => (
                          <Cell key={name} fill={statusColors[name]} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </ChartPanel>

                <ChartPanel title="Last 30 Days">
                  <ResponsiveContainer width="100%" height={260}>
                    <LineChart data={studentReport.daily.slice(-30)}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#d1d5db" />
                      <XAxis dataKey="date" stroke="#6b7280" />
                      <YAxis domain={[0, 100]} stroke="#6b7280" />
                      <Tooltip />
                      <Line dataKey="attendancePercent" stroke={personalizedViz.sectionA} strokeWidth={3} dot={{ r: 2 }} animationDuration={500} />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartPanel>

                <article className="glass p-4">
                  <h2 className="font-semibold text-slate-900">Absent Dates</h2>
                  <ul className="mt-2 list-disc pl-5 text-sm text-slate-600">
                    {studentReport.absentDates.map((date) => <li key={date}>{date}</li>)}
                  </ul>
                </article>
              </div>
            ) : (
              <article className="glass flex items-center gap-3 p-4 text-sm text-slate-600">
                <Player
                  autoplay
                  loop
                  src="https://assets2.lottiefiles.com/packages/lf20_xwmj0hsk.json"
                  style={{ height: 72, width: 72 }}
                />
                Enter a student ID and tap Load Student to view the personalized report.
              </article>
            )}
          </motion.section>
        ) : null}
      </AnimatePresence>
    </main>
  );
}
