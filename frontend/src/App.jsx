import { Suspense, lazy, useEffect, useState } from "react";
import { CloudOff, Wifi, WifiOff } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import ClassSelector from "./pages/ClassSelector";
import Login from "./pages/Login";
import MarkAttendance from "./pages/MarkAttendance";
import ErrorBoundary from "./components/ErrorBoundary";
import useOffline from "./hooks/useOffline";
import useSync from "./hooks/useSync";
import useAttendanceStore from "./store/attendanceStore";

const Dashboard = lazy(() => import("./pages/Dashboard"));

function Protected({ children }) {
  const teacher = useAttendanceStore((s) => s.teacher);
  if (!teacher) return <Navigate to="/login" replace />;
  return children;
}

function WithBoundary({ children }) {
  return <ErrorBoundary>{children}</ErrorBoundary>;
}

function PageTransition({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

function RouteFallback() {
  return (
    <main className="app-shell">
      <section className="glass p-4">
        <div className="skeleton h-5 w-44" />
        <div className="mt-3 space-y-2">
          <div className="skeleton h-11 w-full" />
          <div className="skeleton h-11 w-full" />
          <div className="skeleton h-11 w-1/2" />
        </div>
      </section>
    </main>
  );
}

export default function App() {
  const location = useLocation();
  const { runSync } = useSync();
  const toast = useAttendanceStore((s) => s.toast);
  const clearToast = useAttendanceStore((s) => s.clearToast);
  const { isOnline } = useOffline();
  const [installEvent, setInstallEvent] = useState(null);

  useEffect(() => {
    runSync();
  }, [runSync]);

  useEffect(() => {
    const onBeforeInstall = (event) => {
      event.preventDefault();
      setInstallEvent(event);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(clearToast, 4000);
    return () => clearTimeout(timer);
  }, [toast, clearToast]);

  const showInstallBanner = Boolean(installEvent) && location.pathname !== "/login";

  return (
    <>
      {showInstallBanner ? (
        <div className="sticky top-0 z-50 border-b border-cyan-200/60 bg-linear-to-r from-cyan-100/95 to-emerald-100/95 px-3 py-2 text-sm text-slate-700 backdrop-blur">
          <div className="shell-inner flex items-center justify-between gap-3 px-0">
            <span className="inline-flex items-center gap-2">
              <Wifi size={14} aria-hidden />
              Add to home screen for offline use
            </span>
            <button
              type="button"
              className="btn-ghost min-h-9! px-3 py-1 text-xs"
              onClick={async () => {
                await installEvent.prompt();
                setInstallEvent(null);
              }}
            >
              Install
            </button>
          </div>
        </div>
      ) : null}

      {!isOnline ? (
        <div className="offline-banner" role="status" aria-live="polite">
          <span className="inline-flex items-center gap-2">
            <CloudOff size={16} aria-hidden />
            Offline mode: attendance works from cache. Sync will resume automatically.
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-semibold">
            <WifiOff size={14} aria-hidden />
            Sync paused
          </span>
        </div>
      ) : null}

      <AnimatePresence>
        {toast ? (
          <motion.div
            key={`${toast.type}-${toast.message}`}
            initial={{ opacity: 0, y: -12, x: 18 }}
            animate={{ opacity: 1, y: 0, x: 0 }}
            exit={{ opacity: 0, y: -10, x: 8 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="fixed right-3 top-16 z-60"
          >
            <div
              className={`glass px-4 py-2 text-sm font-semibold ${
                toast.type === "error"
                  ? "border-rose-200 bg-rose-100 text-rose-700"
                  : toast.type === "info"
                  ? "border-blue-200 bg-blue-100 text-blue-700"
                  : "border-emerald-200 bg-emerald-100 text-emerald-700"
              }`}
            >
              {toast.message}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        <Suspense fallback={<RouteFallback />}>
          <Routes location={location} key={location.pathname}>
            <Route path="/login" element={<PageTransition><WithBoundary><Login /></WithBoundary></PageTransition>} />
            <Route
              path="/select"
              element={
                <PageTransition>
                  <Protected>
                    <WithBoundary><ClassSelector /></WithBoundary>
                  </Protected>
                </PageTransition>
              }
            />
            <Route
              path="/attendance/:class/:section"
              element={
                <PageTransition>
                  <Protected>
                    <WithBoundary><MarkAttendance /></WithBoundary>
                  </Protected>
                </PageTransition>
              }
            />
            <Route
              path="/dashboard"
              element={
                <PageTransition>
                  <Protected>
                    <WithBoundary><Dashboard /></WithBoundary>
                  </Protected>
                </PageTransition>
              }
            />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </Suspense>
      </AnimatePresence>
    </>
  );
}
