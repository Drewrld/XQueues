import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getLetters, updateStatus } from "../services/letters";
import StatusBadge from "../components/StatusBadge";

// Guidance office dashboard: stats, pending queue, approve / reject.
export default function AdminDashboard() {
  const [letters, setLetters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [active, setActive] = useState(null); // { letter, action }
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    return getLetters()
      .then(setLetters)
      .catch(() => setError("Could not load letters. Please try again."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const count = (s) => letters.filter((l) => l.status === s).length;
  const pending = letters.filter((l) => l.status === "pending");
  const recent = letters.filter((l) => l.status !== "pending").slice(0, 5);

  const open = (letter, action) => {
    setActive({ letter, action });
    setRemarks("");
    setFormError("");
  };

  const submit = async () => {
    if (active.action === "rejected" && !remarks.trim()) {
      setFormError("Please give a reason for rejecting.");
      return;
    }
    setSaving(true);
    try {
      await updateStatus(active.letter.id, active.action, remarks.trim());
      setActive(null);
      await load();
    } catch {
      setFormError("Could not save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const cards = [
    { label: "Pending", value: count("pending"), color: "border-yellow-400" },
    { label: "Approved", value: count("approved"), color: "border-green-500" },
    { label: "Rejected", value: count("rejected"), color: "border-red-500" },
    { label: "Total", value: letters.length, color: "border-blue-500" },
  ];

  return (
    <div className="p-4 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold">Guidance Office</h1>
        <Link to="/scan" className="text-sm bg-blue-600 text-white rounded-lg px-4 py-2 min-h-[44px] flex items-center">
          Scan QR
        </Link>
      </div>

      {error && <p className="bg-red-50 text-red-700 rounded-lg p-3 mb-4">{error}</p>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {cards.map((c) => (
          <div key={c.label} className={`bg-white rounded-xl shadow p-3 border-l-4 ${c.color}`}>
            <p className="text-2xl font-bold">{loading ? "…" : c.value}</p>
            <p className="text-sm text-gray-500">{c.label}</p>
          </div>
        ))}
      </div>

      <h2 className="text-lg font-semibold mb-2">Waiting for approval</h2>
      {loading ? (
        <p className="text-gray-500">Loading...</p>
      ) : pending.length === 0 ? (
        <p className="text-gray-500 mb-6">Nothing to review right now.</p>
      ) : (
        <ul className="space-y-3 mb-6">
          {pending.map((l) => (
            <li key={l.id} className="bg-white rounded-xl shadow p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link to={`/letters/${l.id}`} className="font-medium text-blue-700">
                    {l.student_name}
                  </Link>
                  <p className="text-sm text-gray-500">{l.section}</p>
                </div>
                <StatusBadge status={l.status} />
              </div>
              <p className="text-sm mt-2">{l.reason}</p>
              <p className="text-xs text-gray-400 mt-1">
                {l.date_from} to {l.date_to}
              </p>
              {l.attachment_url && (
                <a href={l.attachment_url} target="_blank" rel="noreferrer" className="text-sm text-blue-600 underline">
                  View proof
                </a>
              )}
              <div className="grid grid-cols-2 gap-2 mt-3">
                <button
                  onClick={() => open(l, "approved")}
                  className="bg-green-600 text-white rounded-lg py-3 min-h-[44px]"
                >
                  Approve
                </button>
                <button
                  onClick={() => open(l, "rejected")}
                  className="bg-red-600 text-white rounded-lg py-3 min-h-[44px]"
                >
                  Reject
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h2 className="text-lg font-semibold mb-2">Recent decisions</h2>
      {recent.length === 0 ? (
        <p className="text-gray-500">No decisions yet.</p>
      ) : (
        <ul className="space-y-2">
          {recent.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-2 bg-white rounded-xl shadow p-3">
              <div>
                <p className="font-medium">{l.student_name}</p>
                <p className="text-sm text-gray-500">{l.admin_remarks || "No remarks"}</p>
              </div>
              <StatusBadge status={l.status} />
            </li>
          ))}
        </ul>
      )}

      {active && (
        <div className="fixed inset-0 bg-black/40 flex items-end md:items-center justify-center z-50">
          <div className="bg-white w-full md:max-w-md rounded-t-2xl md:rounded-2xl p-5">
            <h3 className="text-lg font-semibold capitalize">
              {active.action === "approved" ? "Approve" : "Reject"} letter
            </h3>
            <p className="text-sm text-gray-500 mb-3">{active.letter.student_name}</p>
            <textarea
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder={active.action === "rejected" ? "Reason (required)" : "Remarks (optional)"}
              rows={3}
              className="w-full border rounded-lg p-3 text-base"
            />
            {formError && <p className="text-sm text-red-700 mt-2">{formError}</p>}
            <div className="grid grid-cols-2 gap-2 mt-4">
              <button onClick={() => setActive(null)} disabled={saving} className="bg-gray-100 rounded-lg py-3 min-h-[44px]">
                Cancel
              </button>
              <button
                onClick={submit}
                disabled={saving}
                className={`text-white rounded-lg py-3 min-h-[44px] ${
                  active.action === "approved" ? "bg-green-600" : "bg-red-600"
                } disabled:opacity-50`}
              >
                {saving ? "Saving..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
