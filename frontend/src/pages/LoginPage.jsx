import { useState } from "react";
import { useNavigate } from "react-router-dom";

export default function LoginPage({ onLogin }) {
  const [name, setName] = useState("");
  const navigate = useNavigate();

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!name.trim()) return;

    localStorage.setItem("attendease-user", JSON.stringify({ name: name.trim() }));
    onLogin(true);
    navigate("/select");
  };

  return (
    <section className="login-screen">
      <div className="login-card glass-card">
        <h1>AttendEase</h1>
        <p>Smart Attendance for Rural Schools</p>

        <form onSubmit={handleSubmit}>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Teacher name"
          />
          <button type="submit" className="hero-btn">Enter</button>
        </form>
      </div>
    </section>
  );
}
