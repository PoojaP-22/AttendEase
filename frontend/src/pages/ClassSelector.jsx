import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Calendar, Layers3, LayoutGrid, LogOut, NotebookPen } from "lucide-react";
import { useNavigate } from "react-router-dom";
import SyncBadge from "../components/SyncBadge";
import { upsertStudents } from "../db/dexie";
import useSync from "../hooks/useSync";
import { fetchStudents, fetchSubjects } from "../services/api";
import useAttendanceStore from "../store/attendanceStore";
import { pendingCountByClass } from "../utils/syncQueue";

const classes = Array.from({ length: 12 }, (_, index) => String(index + 1));
const sections = ["A", "B", "C"];

export default function ClassSelector() {
  const navigate = useNavigate();
  const teacher = useAttendanceStore((s) => s.teacher);
  const logout = useAttendanceStore((s) => s.logout);
  const selection = useAttendanceStore((s) => s.selection);
  const setSelection = useAttendanceStore((s) => s.setSelection);
  const syncState = useAttendanceStore((s) => s.syncState);
  const notify = useAttendanceStore((s) => s.notify);
  const { runSync } = useSync();

  const [expandedClass, setExpandedClass] = useState("");
  const [pendingMap, setPendingMap] = useState({});
  const [subjects, setSubjects] = useState([]);

  const assignedSubjects = (teacher?.assigned_subjects || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  useEffect(() => {
    const loadStudents = async () => {
      try {
        if (navigator.onLine) {
          const students = await fetchStudents();
          await upsertStudents(students);
        }
      } catch (error) {
        notify({ type: "error", message: error.message || "Student sync failed" });
      }
    };

    loadStudents();
  }, [notify]);

  useEffect(() => {
    const loadPending = async () => {
      setPendingMap(await pendingCountByClass());
    };

    loadPending();
    runSync();
  }, [runSync]);

  useEffect(() => {
    const loadSubjects = async () => {
      try {
        const data = await fetchSubjects();
        setSubjects(Array.isArray(data) ? data : []);
      } catch {
        setSubjects([]);
      }
    };

    loadSubjects();
  }, []);

  const classTiles = useMemo(
    () => classes.map((item) => ({ className: item, pending: pendingMap[item] || 0 })),
    [pendingMap]
  );

  const subjectOptions = useMemo(() => {
    const byId = new Map(subjects.map((item) => [item.subject_id, item]));
    return assignedSubjects.map((subjectId) => {
      const matched = byId.get(subjectId);
      return {
        subject_id: subjectId,
        subject_name: matched?.subject_name || subjectId,
      };
    });
  }, [assignedSubjects, subjects]);

  const chooseSection = (className, section) => {
    if (!selection.subject_id) {
      notify({ type: "info", message: "Select a subject before continuing" });
      return;
    }

    setSelection({ className, section });
    navigate(`/attendance/${className}/${section}`);
  };

  return (
    <main className="app-shell">
      <section className="glass-strong space-y-4 p-4 md:p-6">
        <header className="glass sticky top-2 z-20 flex flex-wrap items-center justify-between gap-3 p-4 shadow-sm">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-emerald-700/80">Rural School Attendance</p>
            <h1 className="text-3xl font-bold text-slate-900 md:text-4xl">{teacher?.name || "Teacher"}</h1>
            <p className="text-sm text-slate-600">Select class and section</p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <SyncBadge syncState={syncState} />
            <button type="button" className="btn-ghost" onClick={() => navigate("/dashboard")}><NotebookPen size={16} /> View Reports</button>
            <button type="button" className="btn-ghost" onClick={logout}><LogOut size={16} /> Logout</button>
          </div>
        </header>

        <section className="glass grid gap-3 p-4 md:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">
            <span className="mb-1 inline-flex items-center gap-2"><Calendar size={14} /> Date</span>
            <input
              className="input-glass"
              type="date"
              value={selection.date}
              onChange={(event) => setSelection({ date: event.target.value })}
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            <span className="mb-1 inline-flex items-center gap-2"><Layers3 size={14} /> Subject</span>
            <select
              className="input-glass"
              value={selection.subject_id}
              onChange={(event) => setSelection({ subject_id: event.target.value })}
            >
              <option value="">Select subject</option>
              {subjectOptions.map((subject) => (
                <option key={subject.subject_id} value={subject.subject_id}>
                  {subject.subject_name}
                </option>
              ))}
            </select>
          </label>
        </section>

        <section className="glass p-4">
          <div className="mb-4 flex items-end justify-between border-b border-slate-200 pb-3">
            <h2 className="text-xl font-semibold text-slate-900 inline-flex items-center gap-2"><LayoutGrid size={17} /> Classes</h2>
            <p className="text-sm text-slate-600">Tap class to reveal sections</p>
          </div>

          <div className="grid grid-cols-3 gap-3 md:grid-cols-4">
            {classTiles.map((tile) => (
              <motion.article
                key={tile.className}
                className="glass card-hover rounded-xl p-2 shadow-sm"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.18 }}
              >
                <button
                  type="button"
                  className="ripple-press flex w-full items-center justify-between rounded-lg border border-slate-200 bg-linear-to-br from-white to-emerald-50 px-2 py-3 text-left text-slate-700 transition hover:from-white hover:to-cyan-50"
                  onClick={() => setExpandedClass(expandedClass === tile.className ? "" : tile.className)}
                >
                  <span className="text-sm font-semibold">Class {tile.className}</span>
                  <span className="rounded-full border border-blue-200 bg-blue-100 px-2 py-1 text-xs font-semibold text-blue-700">
                    {tile.pending} pending
                  </span>
                </button>

                <AnimatePresence initial={false}>
                  {expandedClass === tile.className ? (
                    <motion.div
                      className="mt-2 grid gap-2"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2, ease: "easeOut" }}
                    >
                      {sections.map((section) => (
                        <motion.button
                          type="button"
                          className="btn-primary min-h-11! w-full"
                          key={`${tile.className}-${section}`}
                          onClick={() => chooseSection(tile.className, section)}
                          whileTap={{ scale: 0.96 }}
                        >
                          Section {section}
                        </motion.button>
                      ))}
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </motion.article>
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}
