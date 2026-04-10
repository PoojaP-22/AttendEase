import { Link, NavLink } from "react-router-dom";
import { Moon, Sun, House, ClipboardCheck, PieChart, UserRoundCheck } from "lucide-react";
import SyncStatusIndicator from "./SyncStatusIndicator";

export default function Layout({ children, syncState, onSyncNow, theme, setTheme }) {
  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    localStorage.setItem("attendease-theme", next);
  };

  return (
    <div className="app-shell">
      <header className="top-bar glass-card">
        <Link className="brand" to="/select">
          <span className="brand-badge">AE</span>
          <div>
            <h1>AttendEase</h1>
            <p>Offline-First Rural School Attendance</p>
          </div>
        </Link>
        <div className="top-controls">
          <SyncStatusIndicator syncState={syncState} />
          <button className="small-btn" onClick={onSyncNow}>Sync Now</button>
          <button className="theme-btn" onClick={toggleTheme}>
            {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
          </button>
        </div>
      </header>

      <main className="content-area">{children}</main>

      <nav className="bottom-nav glass-card">
        <NavLink to="/select"><House size={18} /><span>Class</span></NavLink>
        <NavLink to="/attendance"><ClipboardCheck size={18} /><span>Mark</span></NavLink>
        <NavLink to="/dashboard"><PieChart size={18} /><span>Dashboard</span></NavLink>
        <NavLink to="/student-report"><UserRoundCheck size={18} /><span>Report</span></NavLink>
      </nav>
    </div>
  );
}
