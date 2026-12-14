import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  API_BASE_URL,
  getAdminDashboard,
  getAllExcuses,
  getAllUsers,
  getPendingStaffRegistrations,
  reviewStaffRegistration,
  updateUserAccount,
  deleteUserAccount,
} from "../services/api";
import "../styles/AdminBackend.css";

export default function Approval() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState(
    searchParams.get("tab") === "staff" ? "staff" : "excuses"
  );
  const [dashboard, setDashboard] = useState(null);
  const [excuses, setExcuses] = useState([]);
  const [users, setUsers] = useState([]);
  const [staffRegistrations, setStaffRegistrations] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [message, setMessage] = useState("");
  const [selectedExcuse, setSelectedExcuse] = useState(null);
  const [reviewingRegistrationId, setReviewingRegistrationId] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [dashRes, excRes, usrRes, staffRes] = await Promise.all([
        getAdminDashboard(),
        getAllExcuses(statusFilter),
        getAllUsers(),
        getPendingStaffRegistrations(),
      ]);
      setDashboard(dashRes.data);
      setExcuses(excRes.data);
      setUsers(usrRes.data);
      setStaffRegistrations(staffRes.data);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleUserStatus = async (user) => {
    const nextStatus = user.status === "active" ? "inactive" : "active";
    try {
      await updateUserAccount({ id: user.id, status: nextStatus });
      setMessage(`Updated ${user.full_name} to ${nextStatus}.`);
      loadData();
    } catch (err) {
      setMessage(err.message);
    }
  };

  const handleRoleChange = async (userId, role) => {
    try {
      await updateUserAccount({ id: userId, role });
      setMessage("User role updated.");
      loadData();
    } catch (err) {
      setMessage(err.message);
    }
  };

  const handleDeleteUser = async (id) => {
    if (!window.confirm("Are you sure you want to delete this account?")) return;
    try {
      await deleteUserAccount(id);
      setMessage("User deleted.");
      loadData();
    } catch (err) {
      setMessage(err.message);
    }
  };

  const handleReviewStaffRegistration = async (registration, decision) => {
    if (
      decision === "reject" &&
      !window.confirm(`Reject the ${registration.role} account request from ${registration.full_name}?`)
    ) {
      return;
    }

    setReviewingRegistrationId(registration.id);
    try {
      const response = await reviewStaffRegistration({
        id: registration.id,
        decision,
      });
      setMessage(response.message);
      await loadData();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setReviewingRegistrationId(null);
    }
  };

  return (
    <div className="admin-container">
      <div className="admin-header">
        <h2>Approval & User Management</h2>
        <div className="admin-tabs">
          <button
            className="tab-btn"
            onClick={() => navigate("/admin/dashboard")}
          >
            Dashboard
          </button>
          <button
            className={`tab-btn ${activeTab === "excuses" ? "active" : ""}`}
            onClick={() => setActiveTab("excuses")}
          >
            Excuse Approvals
          </button>
          <button
            className={`tab-btn ${activeTab === "users" ? "active" : ""}`}
            onClick={() => setActiveTab("users")}
          >
            Manage Users
          </button>
          <button
            className={`tab-btn ${activeTab === "staff" ? "active" : ""}`}
            onClick={() => setActiveTab("staff")}
          >
            Staff Requests{staffRegistrations.length > 0 ? ` (${staffRegistrations.length})` : ""}
          </button>
        </div>
      </div>

      {message && <div className="alert-banner">{message}</div>}

      {/* Dashboard Summary Cards */}
      {dashboard && activeTab !== "staff" && (
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-label">Total Excuses</div>
            <div className="stat-value">{dashboard.excuses.total_excuses || 0}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Pending</div>
            <div className="stat-value">{dashboard.excuses.pending || 0}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Approved</div>
            <div className="stat-value">{dashboard.excuses.approved || 0}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Rejected</div>
            <div className="stat-value">{dashboard.excuses.rejected || 0}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Registered Users</div>
            <div className="stat-value">{dashboard.users.total_users || 0}</div>
          </div>
        </div>
      )}

      {/* TAB 1: EXCUSE APPROVALS */}
      {activeTab === "excuses" && (
        <>
          <div className="filter-bar">
            <label>Filter by Status:</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
            <button className="tab-btn" onClick={loadData}>
              Refresh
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
                  <th>Category</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="7">Loading...</td>
                  </tr>
                ) : excuses.length === 0 ? (
                  <tr>
                    <td colSpan="7">No excuse letters found.</td>
                  </tr>
                ) : (
                  excuses.map((item) => (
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
                      <td>
                        <div className="btn-group">
                          <button
                            className="btn-sm btn-neutral"
                            onClick={() => {
                              setSelectedExcuse(item);
                            }}
                          >
                            Review
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* TAB 2: USER MANAGEMENT */}
      {activeTab === "users" && (
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Student/Staff ID</th>
                <th>Role</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.id}</td>
                  <td>{u.full_name}</td>
                  <td>{u.email}</td>
                  <td>{u.student_id || "—"}</td>
                  <td>
                    <select
                      value={u.role === "guard" ? "" : u.role}
                      onChange={(e) => handleRoleChange(u.id, e.target.value)}
                      disabled={u.registration_status !== "approved"}
                    >
                      {u.role === "guard" && (
                        <option value="" disabled>Choose a replacement role</option>
                      )}
                      <option value="student">student</option>
                      <option value="guidance">guidance</option>
                      <option value="teacher">teacher</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td>
                    <span className={`badge badge-${u.status}`}>{u.status}</span>
                    {u.registration_status !== "approved" && (
                      <div>
                        <span className={`badge badge-${u.registration_status}`}>
                          {u.registration_status} registration
                        </span>
                      </div>
                    )}
                  </td>
                  <td>
                    <div className="btn-group">
                      <button
                        className="btn-sm btn-guidance"
                        onClick={() => handleToggleUserStatus(u)}
                        disabled={u.registration_status !== "approved"}
                      >
                        {u.registration_status !== "approved"
                          ? "Review request"
                          : u.status === "active"
                            ? "Deactivate"
                            : "Activate"}
                      </button>
                      <button
                        className="btn-sm btn-reject"
                        onClick={() => handleDeleteUser(u.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: STAFF REGISTRATION APPROVAL */}
      {activeTab === "staff" && (
        <>
          <div className="filter-bar">
            <span>Staff accounts stay inactive until an admin approves them.</span>
            <button className="tab-btn" onClick={loadData} disabled={loading}>
              Refresh
            </button>
          </div>
          <div className="table-wrapper">
            <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Employee ID</th>
                <th>Requested Role</th>
                <th>Submitted</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7">Loading...</td>
                </tr>
              ) : staffRegistrations.length === 0 ? (
                <tr>
                  <td colSpan="7">No pending staff registration requests.</td>
                </tr>
              ) : (
                staffRegistrations.map((registration) => (
                  <tr key={registration.id}>
                    <td>{registration.id}</td>
                    <td>{registration.full_name}</td>
                    <td>{registration.email}</td>
                    <td>{registration.student_id || "—"}</td>
                    <td>
                      <span className="badge badge-pending">{registration.role}</span>
                    </td>
                    <td>{new Date(registration.created_at).toLocaleString()}</td>
                    <td>
                      <div className="btn-group">
                        <button
                          className="btn-sm btn-approve"
                          onClick={() => handleReviewStaffRegistration(registration, "approve")}
                          disabled={loading || reviewingRegistrationId !== null}
                        >
                          {reviewingRegistrationId === registration.id ? "Approving..." : "Approve"}
                        </button>
                        <button
                          className="btn-sm btn-reject"
                          onClick={() => handleReviewStaffRegistration(registration, "reject")}
                          disabled={loading || reviewingRegistrationId !== null}
                        >
                          {reviewingRegistrationId === registration.id ? "Reviewing..." : "Reject"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            </table>
          </div>
        </>
      )}

      {/* REVIEW MODAL */}
      {selectedExcuse && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <h3>Review Excuse #{selectedExcuse.id}</h3>
            <p>
              <strong>Student:</strong> {selectedExcuse.student_name} (
              {selectedExcuse.student_number})
            </p>
            <p>
              <strong>Reason:</strong> {selectedExcuse.reason_details}
            </p>
            {selectedExcuse.attachment_path && (
              <p>
                <strong>Attachment:</strong>{" "}
                <a
                  href={`${API_BASE_URL}/${selectedExcuse.attachment_path}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  View Uploaded File
                </a>
              </p>
            )}
            <p>
              Guidance staff handle parent verification and make the approval
              decision for this request.
            </p>
            <div className="btn-group" style={{ marginTop: "14px" }}>
              <button
                className="btn-sm btn-guidance"
                onClick={() => navigate("/guidance")}
              >
                Open Guidance Review
              </button>
              <button
                className="btn-sm btn-neutral"
                onClick={() => setSelectedExcuse(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}