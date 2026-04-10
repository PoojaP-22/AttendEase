import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DatabaseZap, Eye, EyeOff, SendHorizontal, UsersRound } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import StudentCard from "../components/StudentCard";
import SyncBadge from "../components/SyncBadge";
import VoiceButton from "../components/VoiceButton";
import { db, getStudentsByClassSection } from "../db/dexie";
import useOffline from "../hooks/useOffline";
import useSync from "../hooks/useSync";
import useVoice from "../hooks/useVoice";
import useAttendanceStore from "../store/attendanceStore";

const commandToStatus = {
  present: "Present",
  absent: "Absent",
  late: "Late",
  excused: "Excused",
};

function normalizeText(value = "") {
  return String(value).toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

function levenshtein(a = "", b = "") {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;

  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;

  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

function extractCandidatePhrase(transcript) {
  const cleaned = normalizeText(transcript);
  if (!cleaned) return "";

  const stopTokens = new Set([
    "present",
    "absent",
    "late",
    "excused",
    "next",
    "previous",
    "submit",
    "mark",
    "all",
    "student",
    "students",
    "varugai",
    "illai",
    "varavillai",
    "thamatham",
    "mannippu",
    "viduppu",
  ]);

  return cleaned
    .split(" ")
    .filter((token) => token && !stopTokens.has(token))
    .join(" ")
    .trim();
}

function extractStudentIdToken(transcript) {
  const raw = String(transcript || "").toLowerCase();
  if (!raw) return "";

  const compact = raw.replace(/[^a-z0-9]/g, "");
  const compactMatch = compact.match(/s\d{2,5}/);
  if (compactMatch) return compactMatch[0].toUpperCase();

  const normalized = normalizeText(raw);
  const spacedMatch = normalized.match(/\bs\s*(\d{2,5})\b/);
  if (spacedMatch) return `S${spacedMatch[1]}`;

  return "";
}

function isExplicitStatusPhrase(transcript, command) {
  const raw = String(transcript || "").toLowerCase().trim();
  const normalized = normalizeText(transcript);
  const byCommand = {
    present: {
      en: new Set(["present", "varugai"]),
      ta: ["வருகை", "இருக்கிறார்"],
    },
    absent: {
      en: new Set(["absent", "illai", "varavillai"]),
      ta: ["இல்லை", "வரவில்லை"],
    },
    late: {
      en: new Set(["late", "thamatham"]),
      ta: ["தாமதம்"],
    },
    excused: {
      en: new Set(["excused", "mannippu", "viduppu"]),
      ta: ["மன்னிப்பு", "விடுப்பு"],
    },
  };

  const target = byCommand[command];
  if (!target) return false;
  if (target.en.has(normalized)) return true;
  return target.ta.some((token) => raw === token);
}

function findStudentFromTranscript(students, transcript) {
  const normalized = normalizeText(transcript);
  if (!normalized) return null;

  const candidatePhrase = extractCandidatePhrase(transcript);
  const transcriptForId = `${normalized} ${candidatePhrase}`.trim();

  const extractedId = extractStudentIdToken(transcriptForId);
  if (extractedId) {
    const byIdToken = students.find((student) => String(student.student_id).toUpperCase() === extractedId);
    if (byIdToken) return byIdToken;
    // If ID was spoken but no record matched, do not fallback to names.
    return null;
  }

  const byId = students.find((student) => transcriptForId.includes(normalizeText(student.student_id)));
  if (byId) return byId;

  const exactName = students.find((student) => transcriptForId.includes(normalizeText(student.name)));
  if (exactName) return exactName;

  const phraseTokens = (candidatePhrase || normalized).split(" ").filter(Boolean);
  if (!phraseTokens.length) return null;

  const scored = students.map((student) => {
    const studentName = normalizeText(student.name);
    const studentTokens = studentName.split(" ").filter(Boolean);
    let overlap = 0;

    phraseTokens.forEach((token) => {
      if (studentTokens.includes(token)) overlap += 1;
    });

    const firstTranscript = phraseTokens[0] || "";
    const firstName = studentTokens[0] || "";
    const distance = firstTranscript && firstName ? levenshtein(firstTranscript, firstName) : 99;
    const fuzzyBonus = distance <= 1 ? 0.75 : distance === 2 ? 0.35 : 0;

    return {
      student,
      score: overlap + fuzzyBonus,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored[0];
  const second = scored[1];

  if (!top || top.score < 1) return null;
  if (second && top.score - second.score < 0.4) return null;
  return top.student;
}

export default function MarkAttendance() {
  const navigate = useNavigate();
  const { class: className, section } = useParams();
  const selection = useAttendanceStore((s) => s.selection);
  const setSelection = useAttendanceStore((s) => s.setSelection);
  const marks = useAttendanceStore((s) => s.marks);
  const setMark = useAttendanceStore((s) => s.setMark);
  const replaceMarks = useAttendanceStore((s) => s.replaceMarks);
  const markAllPresent = useAttendanceStore((s) => s.markAllPresent);
  const clearMarks = useAttendanceStore((s) => s.clearMarks);
  const syncState = useAttendanceStore((s) => s.syncState);
  const teacher = useAttendanceStore((s) => s.teacher);
  const notify = useAttendanceStore((s) => s.notify);
  const { isOnline } = useOffline();

  const { queueSubmit } = useSync();
  const [students, setStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [submittedToday, setSubmittedToday] = useState(new Set());
  const [cacheSummary, setCacheSummary] = useState({ pending: 0, failed: 0, synced: 0, total: 0 });
  const [cacheRows, setCacheRows] = useState([]);
  const [showCacheRows, setShowCacheRows] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [focusIndex, setFocusIndex] = useState(0);
  const [voiceFeedback, setVoiceFeedback] = useState("");
  const lastVoiceTargetRef = useRef({ studentId: "", at: 0 });
  const pendingVoiceMarkRef = useRef(null);
  const writeQueueRef = useRef(Promise.resolve());

  const clearPendingVoiceMark = () => {
    if (pendingVoiceMarkRef.current?.timerId) {
      clearTimeout(pendingVoiceMarkRef.current.timerId);
    }
    pendingVoiceMarkRef.current = null;
  };

  const refreshCacheData = useCallback(async () => {
    const date = selection.date || new Date().toISOString().slice(0, 10);
    const subjectId = selection.subject_id || "SUB1";
    const scoped = await db.attendance
      .where("date")
      .equals(date)
      .filter((item) => item.class === className && item.section === section && item.subject_id === subjectId)
      .toArray();

    const uniqueLatest = new Map();
    scoped.forEach((row) => {
      const prev = uniqueLatest.get(row.student_id);
      const prevTs = prev?.attendance_timestamp || 0;
      const nextTs = row?.attendance_timestamp || 0;
      if (!prev || nextTs >= prevTs) {
        uniqueLatest.set(row.student_id, row);
      }
    });

    const rows = Array.from(uniqueLatest.values());
    setCacheRows(rows);
    setCacheSummary({
      pending: rows.filter((r) => r.syncStatus === "pending").length,
      failed: rows.filter((r) => r.syncStatus === "failed").length,
      synced: rows.filter((r) => r.syncStatus === "synced").length,
      total: rows.length,
    });
  }, [className, section, selection.date, selection.subject_id]);

  const commitVoiceMark = (student, status, now, { fromNamedCommand = false } = {}) => {
    if (!student) return;

    void handleMark(student, status);
    setVoiceFeedback(`Marked ${student.name} as ${status}`);
    lastVoiceTargetRef.current = { studentId: student.student_id, at: now };

    if (fromNamedCommand) {
      const targetIndex = students.findIndex((s) => s.student_id === student.student_id);
      if (targetIndex >= 0) {
        setFocusIndex(targetIndex);
      }
      return;
    }

    const afterMark = { ...useAttendanceStore.getState().marks, [student.student_id]: status };
    const nextUnmarked = students.findIndex((s) => !afterMark[s.student_id]);
    if (nextUnmarked >= 0) {
      setFocusIndex(nextUnmarked);
    } else {
      setFocusIndex(students.length - 1);
    }
  };

  useEffect(() => {
    setSelection({ className, section });

    const load = async () => {
      setLoadingStudents(true);
      try {
        const result = await getStudentsByClassSection(className, section);
        setStudents(result);

        const date = selection.date || new Date().toISOString().slice(0, 10);
        const subjectId = selection.subject_id || "SUB1";
        const existing = await db.attendance
          .where("date")
          .equals(date)
          .filter((item) => item.class === className && item.section === section && item.subject_id === subjectId)
          .toArray();

        const marksMap = {};
        const latestByStudent = new Map();
        existing.forEach((row) => {
          const prev = latestByStudent.get(row.student_id);
          const prevTs = prev?.attendance_timestamp || 0;
          const nextTs = row?.attendance_timestamp || 0;
          if (!prev || nextTs >= prevTs) {
            latestByStudent.set(row.student_id, row);
          }
        });

        latestByStudent.forEach((row, studentId) => {
          if (row?.status) marksMap[studentId] = row.status;
        });

        replaceMarks(marksMap);

        setSubmittedToday(new Set(existing.map((row) => row.student_id)));
        await refreshCacheData();
      } finally {
        setLoadingStudents(false);
      }
    };

    load();
  }, [className, replaceMarks, section, selection.date, selection.subject_id, setSelection]);

  useEffect(() => {
    return () => {
      if (pendingVoiceMarkRef.current?.timerId) {
        clearTimeout(pendingVoiceMarkRef.current.timerId);
      }
    };
  }, []);

  useEffect(() => {
    const onOnline = () => {
      refreshCacheData();
    };
    const onSynced = () => {
      refreshCacheData();
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("attendance-synced", onSynced);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("attendance-synced", onSynced);
    };
  }, [refreshCacheData]);

  const markedCount = useMemo(() => students.filter((s) => marks[s.student_id]).length, [students, marks]);

  const upsertLocalAttendance = async ({ student_id, status, submitted }) => {
    const date = selection.date || new Date().toISOString().slice(0, 10);
    const subjectId = selection.subject_id || "SUB1";
    const payload = {
      student_id,
      date,
      status,
      subject_id: subjectId,
      teacher_id: teacher?.teacher_id || "",
      attendance_timestamp: Math.floor(Date.now() / 1000),
      class: String(className),
      section: String(section),
      syncStatus: "pending",
      submitted,
      attendance_id: `${date}_${student_id}_${subjectId}`,
    };

    const existing = await db.attendance
      .where("date")
      .equals(date)
      .filter((item) => item.student_id === student_id && item.subject_id === subjectId && item.class === String(className) && item.section === String(section))
      .first();

    if (existing) {
      await db.attendance.put({ ...existing, ...payload });
      return;
    }

    await db.attendance.put(payload);
  };

  const enqueueLocalWrite = (task) => {
    writeQueueRef.current = writeQueueRef.current
      .then(() => task())
      .catch(() => task());
    return writeQueueRef.current;
  };

  const handleMark = async (student, status) => {
    setMark(student.student_id, status);
    await enqueueLocalWrite(async () => {
      await upsertLocalAttendance({ student_id: student.student_id, status, submitted: false });
      await refreshCacheData();
    });
  };

  const setAllPresent = async () => {
    if (!window.confirm("Mark all students as present?")) return;
    setMarkingAll(true);
    try {
      const ids = students.map((student) => student.student_id);
      markAllPresent(ids);
      await enqueueLocalWrite(async () => {
        await Promise.all(ids.map((student_id) => upsertLocalAttendance({ student_id, status: "Present", submitted: false })));
        await refreshCacheData();
      });
      notify({ type: "success", message: "All students marked Present locally" });
    } finally {
      setMarkingAll(false);
    }
  };

  const submitAttendance = async () => {
    try {
      await writeQueueRef.current;

      const date = selection.date || new Date().toISOString().slice(0, 10);
      const subjectId = selection.subject_id || "SUB1";
      const scopedRows = await db.attendance
        .where("date")
        .equals(date)
        .filter((item) => item.class === className && item.section === section && item.subject_id === subjectId)
        .toArray();

      const latestByStudent = new Map();
      scopedRows.forEach((row) => {
        const prev = latestByStudent.get(row.student_id);
        const prevTs = prev?.attendance_timestamp || 0;
        const nextTs = row?.attendance_timestamp || 0;
        if (!prev || nextTs >= prevTs) {
          latestByStudent.set(row.student_id, row);
        }
      });

      const missing = [];
      const rows = [];

      for (const student of students) {
        let status = latestByStudent.get(student.student_id)?.status || marks[student.student_id];
        if (!status) {
          const existing = await db.attendance
            .where("date")
            .equals(date)
            .filter((item) => item.student_id === student.student_id && item.subject_id === subjectId && item.class === String(className) && item.section === String(section))
            .first();
          status = existing?.status;
        }

        if (!status) {
          missing.push(student.name);
          continue;
        }

        rows.push({
          attendance_id: `${date}_${student.student_id}_${subjectId}`,
          student_id: student.student_id,
          date,
          status,
          subject_id: subjectId,
          teacher_id: teacher?.teacher_id || "",
          attendance_timestamp: Math.floor(Date.now() / 1000),
          class: String(className),
          section: String(section),
        });
      }

      if (missing.length) {
        notify({ type: "error", message: `Please mark all students before submit. Missing: ${missing.slice(0, 2).join(", ")}${missing.length > 2 ? "..." : ""}` });
        return;
      }

      await queueSubmit(rows);
      await refreshCacheData();
      notify({
        type: "success",
        message: navigator.onLine
          ? "Attendance submitted"
          : "Saved offline. Will sync automatically when online.",
      });
      clearMarks();
      navigate("/select");
    } catch (error) {
      notify({ type: "error", message: error.message || "Submission failed" });
    }
  };

  const voice = useVoice({
    onCommand: (command, transcript) => {
      clearPendingVoiceMark();

      if (command === "mark_all_present") {
        setVoiceFeedback("Marked all students as Present");
        void setAllPresent();
        return;
      }

      if (command === "submit") {
        setVoiceFeedback("Submitting attendance");
        return submitAttendance();
      }

      if (command === "next") {
        setVoiceFeedback("Moved to next student");
        return setFocusIndex((i) => Math.min(i + 1, students.length - 1));
      }

      if (command === "previous") {
        setVoiceFeedback("Moved to previous student");
        return setFocusIndex((i) => Math.max(i - 1, 0));
      }

      const status = commandToStatus[command];
      if (!status) return;

      const latestMarks = useAttendanceStore.getState().marks;
      const transcriptStudent = findStudentFromTranscript(students, transcript);

      if (!transcriptStudent && !isExplicitStatusPhrase(transcript, command)) {
        setVoiceFeedback("Unclear name, please say full name or student ID");
        return;
      }

      const now = Date.now();
      const keepLastTarget =
        !transcriptStudent &&
        lastVoiceTargetRef.current.studentId &&
        now - lastVoiceTargetRef.current.at < 8000;

      const lockedStudent = keepLastTarget
        ? students.find((s) => s.student_id === lastVoiceTargetRef.current.studentId)
        : null;

      const nextUnmarkedStudent = students.find((s) => !latestMarks[s.student_id]);
      const focusedStudent = students[focusIndex];
      const student = transcriptStudent || lockedStudent || nextUnmarkedStudent || focusedStudent;

      if (!student) return;

      if (transcriptStudent) {
        commitVoiceMark(student, status, now, { fromNamedCommand: true });
        return;
      }

      // Delay generic status commands slightly so a late-arriving named command can override.
      const timerId = setTimeout(() => {
        commitVoiceMark(student, status, Date.now());
        pendingVoiceMarkRef.current = null;
      }, 700);

      pendingVoiceMarkRef.current = {
        timerId,
        studentId: student.student_id,
        status,
      };
    },
    onError: (errorCode) => {
      if (!isOnline || errorCode === "network") {
        notify({ type: "info", message: "Voice recognition is limited offline on this browser. Manual marking continues to work and will sync later." });
        setVoiceFeedback("Voice unavailable offline on this browser");
        return;
      }

      if (errorCode === "not-allowed" || errorCode === "service-not-allowed") {
        notify({ type: "error", message: "Microphone permission denied" });
      }
    },
  });

  const allMarked = students.length > 0 && markedCount === students.length;

  return (
    <main className="app-shell pb-28">
      <header className="glass sticky top-2 z-20 flex flex-wrap items-center justify-between gap-3 border-sky-100 bg-white/95 p-4 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Class {className} - Section {section}</h1>
          <p className="text-sm text-slate-600">{selection.date} | {students.length} students</p>
        </div>
        <div className="flex items-center gap-2">
          {!isOnline ? (
            <span className="pill border-slate-300 bg-slate-100 text-slate-700">
              <DatabaseZap size={13} aria-hidden /> Cached data
            </span>
          ) : null}
          <SyncBadge syncState={syncState} />
        </div>
      </header>

      <section className="glass mt-4 grid items-center gap-3 border-sky-100 bg-white/95 p-4 md:grid-cols-[1fr_auto]">
        <div className="relative h-6 overflow-hidden rounded-full bg-sky-100/80" role="progressbar" aria-valuemin={0} aria-valuemax={students.length} aria-valuenow={markedCount}>
          <div className="absolute left-0 top-0 h-full bg-linear-to-r from-emerald-300 to-cyan-300 transition-all duration-300 ease-out" style={{ width: `${students.length ? (markedCount / students.length) * 100 : 0}%` }} />
          <span className="relative z-10 block text-center text-xs font-semibold leading-6 text-slate-700">{markedCount} of {students.length} marked</span>
        </div>

        <button className="inline-flex min-h-10 items-center justify-center rounded-xl border border-emerald-200 bg-linear-to-br from-emerald-100 to-teal-100 px-3 py-2 text-sm font-semibold text-emerald-800 transition hover:from-emerald-200 hover:to-teal-200 active:scale-95 disabled:opacity-60" type="button" onClick={setAllPresent} disabled={markingAll}>{markingAll ? "Marking..." : "Mark All Present"}</button>
      </section>

      <section className="glass mt-3 border-sky-100 bg-white/95 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-slate-800">Cached Attendance Data</p>
            <p className="text-xs text-slate-600">Total {cacheSummary.total} | Pending {cacheSummary.pending} | Synced {cacheSummary.synced} | Failed {cacheSummary.failed}</p>
          </div>
          <button
            type="button"
            className="btn-ghost min-h-9! px-3 py-1.5 text-xs"
            onClick={() => setShowCacheRows((prev) => !prev)}
          >
            {showCacheRows ? <EyeOff size={14} aria-hidden /> : <Eye size={14} aria-hidden />}
            {showCacheRows ? "Hide cached rows" : "View cached rows"}
          </button>
        </div>

        {showCacheRows ? (
          <div className="mt-2 max-h-44 overflow-auto rounded-xl border border-slate-200 bg-white">
            {cacheRows.length ? (
              cacheRows.map((row) => (
                <div key={row.attendance_id} className="flex items-center justify-between border-b border-slate-100 px-3 py-2 text-xs last:border-b-0">
                  <span className="font-medium text-slate-700">{row.student_id} - {row.status}</span>
                  <span className={`rounded-full px-2 py-0.5 font-semibold ${row.syncStatus === "synced" ? "bg-emerald-100 text-emerald-700" : row.syncStatus === "failed" ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-700"}`}>{row.syncStatus}</span>
                </div>
              ))
            ) : (
              <p className="px-3 py-2 text-xs text-slate-500">No cached rows for this class/date/subject yet.</p>
            )}
          </div>
        ) : null}
      </section>

      <section className="mt-4 space-y-3">
        {loadingStudents ? (
          <div className="space-y-3">
            <div className="glass border-sky-100 bg-white/95 p-4"><div className="skeleton h-5 w-40" /><div className="mt-3 grid grid-cols-2 gap-2"><div className="skeleton h-10 w-full" /><div className="skeleton h-10 w-full" /><div className="skeleton h-10 w-full" /><div className="skeleton h-10 w-full" /></div></div>
            <div className="glass border-sky-100 bg-white/95 p-4"><div className="skeleton h-5 w-44" /><div className="mt-3 grid grid-cols-2 gap-2"><div className="skeleton h-10 w-full" /><div className="skeleton h-10 w-full" /><div className="skeleton h-10 w-full" /><div className="skeleton h-10 w-full" /></div></div>
          </div>
        ) : null}

        {!loadingStudents && students.length === 0 ? (
          <article className="glass border-sky-100 bg-white/95 p-6 text-center">
            <div className="mx-auto mb-2 inline-flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-600">
              <UsersRound size={20} aria-hidden />
            </div>
            <h2 className="text-lg font-semibold text-slate-900">No students visible for this class</h2>
            <p className="mt-1 text-sm text-slate-600">Check class/section selection or sync student data, then try again.</p>
            <button type="button" className="btn-ghost mt-4" onClick={() => navigate("/select")}>Back to class selector</button>
          </article>
        ) : null}

        {!loadingStudents && students.length > 0 ? (
          students.map((student) => (
            <StudentCard
              key={student.student_id}
              student={student}
              value={marks[student.student_id]}
              onMark={(status) => handleMark(student, status)}
              alreadySubmitted={submittedToday.has(student.student_id)}
            />
          ))
        ) : null}
      </section>

      {voice.isListening ? <div className="fixed bottom-40 right-4 z-40 max-w-xs rounded-xl border border-sky-200 bg-sky-50/95 px-3 py-2 text-sm text-slate-700 shadow-md backdrop-blur-xl">{voice.transcript || "Listening..."}</div> : null}
      {voice.isListening && voiceFeedback ? <div className="fixed bottom-28 right-4 z-40 max-w-xs rounded-xl border border-cyan-200 bg-cyan-50/95 px-3 py-2 text-xs text-cyan-700 shadow-md backdrop-blur-xl">{voiceFeedback}</div> : null}
      <VoiceButton
        isListening={voice.isListening}
        onToggle={() => {
          if (!voice.supported) {
            notify({ type: "info", message: "Voice not supported on this device" });
            return;
          }
          voice.toggle();
        }}
      />

      <footer className="fixed inset-x-0 bottom-0 z-30 border-t border-sky-100 bg-white/95 p-3 shadow-[0_-6px_18px_rgba(15,23,42,0.06)] backdrop-blur-xl">
        <div className="shell-inner px-0">
          <button type="button" className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-teal-200 bg-linear-to-br from-teal-200 to-cyan-200 px-4 py-2 font-semibold text-slate-800 shadow-sm transition hover:from-teal-300 hover:to-cyan-300 disabled:cursor-not-allowed disabled:opacity-60" disabled={!allMarked || markingAll} onClick={submitAttendance}>
            <SendHorizontal size={16} aria-hidden /> Submit Attendance
          </button>
        </div>
      </footer>
    </main>
  );
}
