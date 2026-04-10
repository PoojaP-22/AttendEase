import { useState } from "react";
import { motion } from "framer-motion";
import { BadgeCheck, Lock, UserRound } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { db } from "../db/dexie";
import useOffline from "../hooks/useOffline";
import useAttendanceStore from "../store/attendanceStore";
import { loginTeacher } from "../services/api";

async function sha256(value) {
  const buffer = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export default function Login() {
  const navigate = useNavigate();
  const { isOnline, networkLabel } = useOffline();
  const setAuth = useAttendanceStore((s) => s.setAuth);
  const notify = useAttendanceStore((s) => s.notify);

  const [teacherId, setTeacherId] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;
    setLoading(true);

    try {
      if (isOnline) {
        const payload = await loginTeacher({ teacher_id: teacherId, password });
        setAuth({ teacher: payload.teacher, token: payload.token });

        const offlineHash = await sha256(password);
        await db.teachers.put({
          teacher_id: payload.teacher.teacher_id,
          name: payload.teacher.name,
          password_hash: offlineHash,
          assigned_subjects: payload.teacher.assigned_subjects || "",
          cachedAt: new Date().toISOString(),
        });

        navigate("/select");
      } else {
        const teacher = await db.teachers.get(String(teacherId).trim());
        if (!teacher) throw new Error("No cached teacher credential found");

        const offlineHash = await sha256(password);
        if (offlineHash !== teacher.password_hash) {
          throw new Error("Invalid offline credentials");
        }

        const offlineToken = `offline-${teacher.teacher_id}-${Date.now()}`;
        setAuth({
          teacher: {
            teacher_id: teacher.teacher_id,
            name: teacher.name,
            assigned_subjects: teacher.assigned_subjects || "",
          },
          token: offlineToken,
        });

        navigate("/select");
      }
    } catch (error) {
      notify({ type: "error", message: error.message || "Login failed" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="app-shell relative flex min-h-screen items-center justify-center overflow-hidden">
      <div className="pointer-events-none absolute -left-20 -top-16 h-64 w-64 rounded-full bg-emerald-200/50 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute -bottom-16 -right-20 h-72 w-72 rounded-full bg-sky-200/55 blur-3xl" aria-hidden />

      <motion.form
        className="glass-strong w-full max-w-xl space-y-5 p-7"
        onSubmit={onSubmit}
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
      >
        <header className="flex items-center gap-3">
          <div className="grid h-16 w-16 place-items-center rounded-2xl bg-linear-to-br from-emerald-400 to-cyan-500 text-sm font-bold text-white" aria-hidden>
            <BadgeCheck size={24} />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">Vidhyalaya Attendance</h1>
            <p className="text-sm font-medium text-slate-600">Teacher sign in</p>
          </div>
        </header>

        <span className={`pill ${isOnline ? "border-emerald-300 bg-emerald-100 text-emerald-700" : "border-amber-300 bg-amber-100 text-amber-700"}`}>
          {networkLabel}
        </span>

        <label className="block text-sm font-medium text-slate-700">
          <span className="mb-1 inline-flex items-center gap-2"><UserRound size={14} /> Teacher ID</span>
          <input className="input-glass mt-1" value={teacherId} onChange={(e) => setTeacherId(e.target.value)} required />
        </label>

        <label className="block text-sm font-medium text-slate-700">
          <span className="mb-1 inline-flex items-center gap-2"><Lock size={14} /> Password</span>
          <input className="input-glass mt-1" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>

        <button type="submit" disabled={loading} className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-70">
          {loading ? "Signing in..." : "Login"}
        </button>
      </motion.form>
    </main>
  );
}
