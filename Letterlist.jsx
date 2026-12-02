import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { getLetters } from "../services/letters";
import StatusBadge from "../components/StatusBadge";

const TABS = ["pending", "approved", "rejected", "all"];

export default function Letterlist() {
  const [params, setParams] = useSearchParams();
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
    <div className="p-4 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold mb-3">Excuse Letters</h1>

      <div className="flex gap-2 overflow-x-auto mb-3">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setParams({ status: t })}
            className={`px-4 py-2 rounded-full text-sm capitalize whitespace-nowrap min-h-[44px] ${
              status === t ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-700"
            }`}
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
        className="w-full border rounded-lg px-3 py-3 text-base mb-4"
      />

      {error && <p className="bg-red-50 text-red-700 rounded-lg p-3 mb-4">{error}</p>}

      {loading ? (
        <p className="text-gray-500">Loading...</p>
      ) : shown.length === 0 ? (
        <p className="text-gray-500">No letters found.</p>
      ) : (
        <ul className="space-y-2">
          {shown.map((l) => (
            <li key={l.id}>
              <Link to={`/letters/${l.id}`} className="block bg-white rounded-xl shadow p-3">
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
