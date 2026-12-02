import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { getLetter, getLetters } from "../services/letters";
import StatusBadge from "../components/StatusBadge";

function Step({ done, active, failed, label, note }) {
  const dot = failed
    ? "bg-red-500 text-white"
    : done
    ? "bg-green-500 text-white"
    : active
    ? "bg-yellow-400 text-white"
    : "bg-gray-200 text-gray-500";
  return (
    <li className="flex gap-3">
      <span className={`mt-0.5 h-6 w-6 shrink-0 rounded-full flex items-center justify-center text-xs ${dot}`}>
        {failed ? "✕" : done ? "✓" : "•"}
      </span>
      <div>
        <p className="font-medium">{label}</p>
        {note && <p className="text-sm text-gray-500">{note}</p>}
      </div>
    </li>
  );
}

// /status        -> list of letters with their status
// /status/:id    -> progress tracker for one letter (+ QR code once approved)
export default function Status() {
  const { id } = useParams();
  const [letter, setLetter] = useState(null);
  const [letters, setLetters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    const load = id ? getLetter(id).then(setLetter) : getLetters().then(setLetters);
    load.catch(() => setError("Could not load status.")).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <p className="p-4 text-gray-500">Loading...</p>;
  if (error) return <p className="p-4 text-red-700">{error}</p>;

  if (!id) {
    return (
      <div className="p-4 max-w-2xl mx-auto">
        <h1 className="text-2xl font-bold mb-3">Letter Status</h1>
        {letters.length === 0 ? (
          <p className="text-gray-500">No letters yet.</p>
        ) : (
          <ul className="space-y-2">
            {letters.map((l) => (
              <li key={l.id}>
                <Link
                  to={`/status/${l.id}`}
                  className="flex items-center justify-between gap-2 bg-white rounded-xl shadow p-3 min-h-[56px]"
                >
                  <div>
                    <p className="font-medium">{l.student_name}</p>
                    <p className="text-sm text-gray-500">
                      {l.date_from} to {l.date_to}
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

  if (!letter)
    return (
      <p className="p-4">
        Letter not found.{" "}
        <Link to="/status" className="text-blue-600">
          Back
        </Link>
      </p>
    );

  const decided = letter.status !== "pending";
  const approved = letter.status === "approved";
  const verifyUrl = `${window.location.origin}/verify/${letter.verification_token}`;

  return (
    <div className="p-4 max-w-2xl mx-auto">
      <Link to="/status" className="text-sm text-blue-600">
        ← All statuses
      </Link>

      <div className="bg-white rounded-xl shadow p-5 mt-3">
        <div className="flex items-start justify-between gap-2 mb-5">
          <div>
            <h1 className="text-xl font-bold">{letter.student_name}</h1>
            <p className="text-sm text-gray-500">
              Absent {letter.date_from} to {letter.date_to}
            </p>
          </div>
          <StatusBadge status={letter.status} />
        </div>

        <ol className="space-y-4">
          <Step done label="Submitted" note={letter.created_at} />
          <Step done={decided} active={!decided} label="Guidance office review" note={decided ? "Review finished" : "Waiting for review"} />
          <Step
            done={approved}
            failed={letter.status === "rejected"}
            label={letter.status === "rejected" ? "Rejected" : "Approved"}
            note={letter.admin_remarks}
          />
        </ol>

        {approved && letter.verification_token && (
          <div className="mt-6 text-center">
            <p className="text-sm text-gray-500 mb-2">Show this QR code to verify your letter</p>
            <div className="inline-block bg-white p-3 rounded-lg border">
              <QRCodeSVG value={verifyUrl} size={176} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
