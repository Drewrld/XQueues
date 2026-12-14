import { useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { getLetters } from "../services/letters";
import StatusBadge from "../components/StatusBadge";

const TABS = ["pending", "approved", "rejected", "all"];
const TITLES = {
  pending: "Pending Excuse Letters",
  approved: "Approved Excuse Letters",
  rejected: "Rejected Excuse Letters",
  all: "All Excuse Letters",
};

export default function Letterlist() {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const status = params.get("status") ?? "pending"; // Pending is the default tab
  const [letters, setLetters] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    getLetters(status === "all" ? "" : status)
      .then(setLetters)
      .catch(() => setError("Could not load letters. Please try again."))
      .finally(() => setLoading(false));
  }, [status]);

  const shown = letters.filter((l) =>
    `${l.student_name} ${l.section} ${l.reason}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-4 max-w-3xl mx-auto letter-list-page">
      <div className="letter-list-header">
        <h1
          className={status === "pending" ? "letter-list-title-pending" : ""}
        >
          {TITLES[status] || "Excuse Letters"}
        </h1>
      </div>

      <div className="letter-list-tabs">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setParams({ status: t }, { replace: true })}
            className={`letter-list-tab${status === t ? " active" : ""}`}
            aria-pressed={status === t}
          >
            {t}
          </button>
        ))}
      </div>

      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search student, section or reason"
        className="letter-list-search"
      />

      {error && <p className="bg-red-50 text-red-700 rounded-lg p-3 mb-4">{error}</p>}

      {loading ? (
        <p className="text-gray-500">Loading...</p>
      ) : shown.length === 0 ? (
        <p className="letter-list-empty">
          {status === "pending" ? "No pending letter requests yet." : "No letters found."}
        </p>
      ) : (
        <ul className="letter-list-items">
          {shown.map((l) => (
            <li key={l.id}>
              <Link
                to={`/letters/${l.id}`}
                state={{ returnTo: `${location.pathname}${location.search}` }}
                className="letter-list-card"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{l.student_name}</p>
                    <p className="text-sm text-gray-500">{l.section}</p>
                  </div>
                  <StatusBadge status={l.status} />
                </div>
                <p className="text-sm mt-2 line-clamp-2">{l.reason}</p>
                <p className="text-xs text-gray-400 mt-1">
                  {l.date_from} to {l.date_to}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}