import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { getTeacherExcuses } from "../services/api";
import StatusBadge from "../components/StatusBadge";
import "../styles/TeacherDashboard.css";

export default function TeacherDashboard() {
  const [searchParams] = useSearchParams();
  const targetExcuseId = searchParams.get("excuse");
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const [letters, setLetters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadLetters = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await getTeacherExcuses(user.id);
      setLetters(response.data || []);
    } catch (loadError) {
      setError(loadError.message || "Could not load assigned letters.");
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    loadLetters();
  }, [loadLetters]);

  useEffect(() => {
    if (loading || !targetExcuseId) return;
    document
      .getElementById(`teacher-letter-${targetExcuseId}`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [loading, targetExcuseId, letters]);

  const awaitingReceipt = letters.some((letter) => !letter.teacher_received_at);

  return (
    <main className="teacher-dashboard">
      <header className="teacher-dashboard-header">
        <div>
          <p className="teacher-dashboard-eyebrow">Teacher portal</p>
          <h1>Assigned excuse letters</h1>
          <p>Approved letters assigned to you are listed here.</p>
        </div>
        <div className="teacher-dashboard-actions">
          {awaitingReceipt && (
            <Link to="/qr-verify" className="teacher-scan-link">
              Scan receipt QR
            </Link>
          )}
          <button type="button" onClick={loadLetters} disabled={loading}>
            {loading ? "Loading..." : "Refresh"}
          </button>
        </div>
      </header>

      {error && <p className="teacher-dashboard-error" role="alert">{error}</p>}

      {loading ? (
        <p className="teacher-dashboard-empty">Loading your assigned letters...</p>
      ) : letters.length === 0 ? (
        <section className="teacher-dashboard-empty">
          <h2>No approved letters yet</h2>
          <p>Letters approved by guidance and assigned to your account will appear here.</p>
        </section>
      ) : (
        <div className="teacher-letter-list">
          {letters.map((letter) => (
            <article
              className={`teacher-letter-card${
                String(letter.id) === targetExcuseId ? " is-notification-target" : ""
              }`}
              id={`teacher-letter-${letter.id}`}
              key={letter.id}
            >
              <header>
                <div>
                  <h2>{letter.student_name}</h2>
                  <p>
                    {letter.student_number}
                    {letter.course_section ? ` · ${letter.course_section}` : ""}
                  </p>
                </div>
                <StatusBadge status={letter.teacher_received_at ? "teacher_received" : "approved"} compact />
              </header>
              <p>
                <strong>Absence:</strong> {letter.absence_start_date}
                {letter.absence_end_date !== letter.absence_start_date
                  ? ` – ${letter.absence_end_date}`
                  : ""}
              </p>
              <p><strong>Reason:</strong> {letter.reason_category}</p>
              <p>{letter.reason_details}</p>
              {letter.teacher_received_at ? (
                <p className="teacher-received-message">
                  Receipt confirmed on {new Date(letter.teacher_received_at).toLocaleString()}.
                </p>
              ) : (
                <p className="teacher-pending-message">
                  Scan the receipt QR shown by the student to confirm you received this letter.
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
