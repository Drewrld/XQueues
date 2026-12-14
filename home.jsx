import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getLetters } from "../services/letters";
import StatusBadge from "../components/StatusBadge";

export default function Home() {
  const user = JSON.parse(localStorage.getItem("user") || "null");
  const [letters, setLetters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getLetters()
      .then(setLetters)
      .catch(() => setError("Could not load letters. Please try again."))
      .finally(() => setLoading(false));
  }, []);

  const count = (s) => letters.filter((l) => l.status === s).length;
  const pending = letters.filter((l) => l.status === "pending").slice(0, 5);

  const cards = [
    { label: "Pending", value: count("pending"), color: "border-yellow-400" },
    { label: "Guidance Approved", value: count("guidance_approved"), color: "border-blue-500" },
    { label: "Approved", value: count("approved"), color: "border-green-500" },
    { label: "Rejected", value: count("rejected"), color: "border-red-500" },
  ];

  return (
    <div className="home-dashboard p-4 max-w-3xl mx-auto">
      <div className="home-heading">
        <h1>Your excuse letters</h1>
        {user?.role === "student" && (
          <div className="home-actions">
            <Link to="/excuse-form" className="home-create-button">
              <span aria-hidden="true">+</span>
              Create excuse form
            </Link>
          </div>
        )}
      </div>

      {error && <p className="bg-red-50 text-red-700 rounded-lg p-3 mb-4">{error}</p>}

      <div className="home-stats-grid mb-6">
        {cards.map((c) => (
          <div key={c.label} className={`bg-white rounded-xl shadow p-3 border-l-4 ${c.color}`}>
            <p className="text-2xl font-bold">{error ? "—" : loading ? "…" : c.value}</p>
            <p className="text-sm text-gray-500">{c.label}</p>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between mb-2">
        <h2 className="text-lg font-semibold">Pending letters</h2>
        <Link to="/letters?status=pending" className="text-sm text-blue-600">
          View all
        </Link>
      </div>

      {loading ? (
        <p className="text-gray-500">Loading...</p>
      ) : pending.length === 0 ? (
        <p className="text-gray-500">No pending letters.</p>
      ) : (
        <ul className="space-y-2">
          {pending.map((l) => (
            <li key={l.id}>
              <Link
                to={`/letters/${l.id}`}
                className="flex items-center justify-between gap-2 bg-white rounded-xl shadow p-3 min-h-[56px]"
              >
                <div>
                  <p className="font-medium">{l.student_name}</p>
                  <p className="text-sm text-gray-500">
                    {l.section} · {l.date_from}
                  </p>
                </div>
                <StatusBadge status={l.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}