import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getLetter } from "../services/letters";
import StatusBadge from "../components/StatusBadge";

// Full view of one excuse letter (read-only).
export default function Writings() {
  const { id } = useParams();
  const [letter, setLetter] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getLetter(id)
      .then(setLetter)
      .catch(() => setError("Could not load this letter."))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <p className="p-4 text-gray-500">Loading...</p>;
  if (error) return <p className="p-4 text-red-700">{error}</p>;
  if (!letter)
    return (
      <p className="p-4">
        Letter not found.{" "}
        <Link to="/letters" className="text-blue-600">
          Back to list
        </Link>
      </p>
    );

  return (
    <div className="p-4 max-w-2xl mx-auto">
      <Link to="/letters" className="text-sm text-blue-600">
        ← Back to letters
      </Link>

      <div className="bg-white rounded-xl shadow p-5 mt-3">
        <div className="flex items-start justify-between gap-2 mb-4">
          <div>
            <h1 className="text-xl font-bold">{letter.student_name}</h1>
            <p className="text-sm text-gray-500">{letter.section}</p>
          </div>
          <StatusBadge status={letter.status} />
        </div>

        <dl className="space-y-3 text-sm">
          <div>
            <dt className="text-gray-500">Date of absence</dt>
            <dd className="font-medium">
              {letter.date_from} to {letter.date_to}
            </dd>
          </div>
          <div>
            <dt className="text-gray-500">Reason</dt>
            <dd className="whitespace-pre-line">{letter.reason}</dd>
          </div>
          {letter.attachment_url && (
            <div>
              <dt className="text-gray-500">Attachment</dt>
              <dd>
                <a href={letter.attachment_url} target="_blank" rel="noreferrer" className="text-blue-600 underline">
                  View proof
                </a>
              </dd>
            </div>
          )}
          {letter.admin_remarks && (
            <div>
              <dt className="text-gray-500">Guidance office remarks</dt>
              <dd>{letter.admin_remarks}</dd>
            </div>
          )}
        </dl>

        {letter.status === "pending" && (
          <p className="bg-yellow-50 text-yellow-800 rounded-lg p-3 mt-4 text-sm">
            This letter is still waiting for review by the guidance office.
          </p>
        )}

        <Link
          to={`/status/${letter.id}`}
          className="block text-center bg-blue-600 text-white rounded-lg py-3 mt-4 min-h-[44px]"
        >
          Track status
        </Link>
      </div>
    </div>
  );
}
