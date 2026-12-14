import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  getAdminDashboard,
  getAllExcuses,
  getPendingStaffRegistrations,
} from "../services/api";
import "../styles/AdminBackend.css";

export default function AdminDashboard() {
  const navigate = useNavigate();
  const currentUser = JSON.parse(localStorage.getItem("user") || "{}");

  const [stats, setStats] = useState(null);
  const [recentPending, setRecentPending] = useState([]);
  const [staffRegistrations, setStaffRegistrations] = useState([]);
  const [error, setError] = useState("");
  const [staffRequestError, setStaffRequestError] = useState("");
  const [loading, setLoading] = useState(true);

  const loadDashboard = async () => {
    setLoading(true);
    setError("");
    setStaffRequestError("");
    try {
      const [dashRes, pendingRes, staffRes] = await Promise.all([
        getAdminDashboard(),
        getAllExcuses("pending"),
        getPendingStaffRegistrations(),
      ]);
      setStats(dashRes.data);
      setRecentPending(pendingRes.data.slice(0, 5));
      setStaffRegistrations(staffRes.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  useEffect(() => {
    const refreshStaffRegistrations = async () => {
      try {
        const response = await getPendingStaffRegistrations();
        setStaffRegistrations(response.data);
        setStaffRequestError("");
      } catch (err) {
        setStaffRequestError(err.message);
      }
    };

    const refreshInterval = window.setInterval(refreshStaffRegistrations, 30000);
    return () => window.clearInterval(refreshInterval);
  }, []);

  const pendingStaffCount = staffRegistrations.length;
  const openStaffRequests = () => navigate("/admin/approval?tab=staff");

  return (
    <div className="admin-container">
      <div className="admin-header">
        <div>
          <h2 style={{ margin: 0 }}>Admin Dashboard</h2>
          <small style={{ color: "#6b7280" }}>
            Welcome, {currentUser.full_name || "Administrator"}
          </small>
        </div>

        <div className="admin-tabs">
          <button
            className="tab-btn active"
            onClick={() => navigate("/admin/approval")}
          >
            Approvals & Users
          </button>
          <button
            className={`tab-btn${pendingStaffCount > 0 ? " active" : ""}`}
            onClick={openStaffRequests}
          >
            Staff Requests
            {pendingStaffCount > 0 && (
              <span className="staff-request-count">{pendingStaffCount}</span>
            )}
          </button>
          <button
            className="tab-btn"
            onClick={() => navigate("/guidance")}
          >
            Guidance Review
          </button>
          <button className="tab-btn" onClick={loadDashboard}>
            Refresh
          </button>
        </div>
      </div>

      {error && <div className="alert-banner">{error}</div>}
      {staffRequestError && <div className="alert-banner">{staffRequestError}</div>}
      {pendingStaffCount > 0 && (
        <div className="alert-banner staff-request-notice" role="status" aria-live="polite">
          <span>
            <strong>Staff registrations need review.</strong>{" "}
            {pendingStaffCount} pending request{pendingStaffCount === 1 ? "" : "s"}.
          </span>
          <button className="tab-btn active" type="button" onClick={openStaffRequests}>
            Review Staff Requests
          </button>
        </div>
      )}

      {loading ? (
        <p>Loading dashboard...</p>
      ) : (
        stats && (
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">Total Excuses</div>
              <div className="stat-value">{stats.excuses.total_excuses || 0}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Pending Review</div>
              <div className="stat-value">{stats.excuses.pending || 0}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Guidance Approved</div>
              <div className="stat-value">
                {stats.excuses.guidance_approved || 0}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Final Approved</div>
              <div className="stat-value">{stats.excuses.approved || 0}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Rejected</div>
              <div className="stat-value">{stats.excuses.rejected || 0}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Total Users</div>
              <div className="stat-value">{stats.users.total_users || 0}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Total Students</div>
              <div className="stat-value">{stats.users.total_students || 0}</div>
            </div>
          </div>
        )
      )}

      {/* Recent Pending Excuse Letters */}
      <div style={{ marginBottom: "28px" }}>
        <div className="admin-header" style={{ marginBottom: "10px" }}>
          <h3 style={{ margin: 0 }}>Recent Pending Excuse Letters</h3>
          <button
            className="btn-sm btn-guidance"
            onClick={() => navigate("/admin/approval")}
          >
            Manage All Excuses
          </button>
        </div>

        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Student</th>
                <th>Course/Section</th>
                <th>Absence Dates</th>
                <th>Reason Category</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {recentPending.length === 0 ? (
                <tr>
                  <td colSpan="6">No pending excuse letters right now.</td>
                </tr>
              ) : (
                recentPending.map((item) => (
                  <tr key={item.id}>
                    <td>#{item.id}</td>
                    <td>
                      <strong>{item.student_name}</strong>
                      <br />
                      <small>{item.student_number}</small>
                    </td>
                    <td>{item.course_section}</td>
                    <td>
                      {item.absence_start_date} to {item.absence_end_date}
                    </td>
                    <td>{item.reason_category}</td>
                    <td>
                      <span className={`badge badge-${item.status}`}>
                        {item.status.replace("_", " ")}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}