import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { getLetter, getLetters } from "../services/letters";
import StatusBadge from "../components/StatusBadge";
import ParentVerificationShare from "../components/ParentVerificationShare";
import "../styles/Status.css";

function Step({ done, active, failed, label, note }) {
  const dot = failed
    ? "bg-red-500 text-white"
    : done
    ? "bg-green-500 text-white"
    : active
    ? "bg-yellow-400 text-white"
    : "bg-gray-200 text-gray-500";
  return (
    <li className="status-step flex gap-3" aria-current={active ? "step" : undefined}>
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
// /status/:id    -> progress tracker for one letter
export default function Status() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { pathname } = location;
  const listPath = pathname.startsWith("/letters/") ? "/letters" : "/status";
  const listLabel = listPath === "/letters" ? "All letters" : "All statuses";
  const historyIndex = window.history.state && window.history.state.idx;
  const canReturnToPreviousList =
    Boolean(location.state?.returnTo) &&
    Number.isInteger(historyIndex) &&
    historyIndex > 0;
  const returnTo = location.state?.returnTo || listPath;
  const handleReturnToList = (event) => {
    if (canReturnToPreviousList) {
      event.preventDefault();
      navigate(-1);
    }
  };
  const [letter, setLetter] = useState(null);
  const [letters, setLetters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestSequence = useRef(0);

  const loadStatus = useCallback(() => {
    const currentRequest = ++requestSequence.current;
    setLoading(true);
    setError("");
    const load = id
      ? getLetter(id).then((result) => {
          if (currentRequest === requestSequence.current) setLetter(result);
        })
      : getLetters().then((result) => {
          if (currentRequest === requestSequence.current) setLetters(result);
        });
    load
      .catch((loadError) => {
        if (currentRequest === requestSequence.current) {
          setError(loadError.message || "Could not load status.");
        }
      })
      .finally(() => {
        if (currentRequest === requestSequence.current) setLoading(false);
      });
  }, [id]);

  useEffect(() => {
    loadStatus();
    return () => {
      requestSequence.current += 1;
    };
  }, [loadStatus]);

  if (loading) {
    return (
      <div className="status-page">
        <div className="status-home-header">
          <Link to="/home" className="letter-list-home">Home</Link>
        </div>
        <p className="text-gray-500">Loading...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="status-page">
        <div className="status-home-header">
          <Link to="/home" className="letter-list-home">Home</Link>
        </div>
        <div className="status-load-error" role="alert">
          <p>{error}</p>
          <button type="button" className="status-retry-button" onClick={loadStatus}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!id) {
    return (
      <div className="status-page">
        <div className="letter-list-header">
          <h1>Letter Status</h1>
          <Link to="/home" className="letter-list-home">Home</Link>
        </div>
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
      <div className="status-page">
        <div className="letter-list-header">
          <Link
            to={returnTo}
            replace={!canReturnToPreviousList}
            onClick={handleReturnToList}
            className="back-button"
          >
            ← {listLabel}
          </Link>
          <Link to="/home" className="letter-list-home">Home</Link>
        </div>
        <p>Letter not found.</p>
      </div>
    );

  const approved = letter.status === "approved";
  const rejected = letter.status === "rejected";
  const parentVerified =
    Boolean(letter.parent_verified_at) ||
    (!letter.parent_qr_token && letter.status !== "pending");
  const guidanceDecided = approved || rejected;
  const teacherReceived = Boolean(letter.teacher_received_at);
  const nextAction = rejected
    ? "Review the guidance remarks below and contact the Guidance Office if you need clarification."
    : !parentVerified
      ? letter.parent_evidence_status === "pending_review"
        ? "Your parent or guardian submitted their ID and selfie. Wait for Guidance to review them."
        : "Share the parent verification link or QR below so your parent or guardian can verify remotely."
      : !guidanceDecided
        ? "Parent verification is complete. Your letter is waiting for the Guidance Office to review it."
        : approved && !teacherReceived
          ? `Show the receipt QR below to ${letter.assigned_teacher_name || "your designated teacher"}.`
          : approved
            ? "The teacher has confirmed receipt. Your letter workflow is complete."
            : "Your letter status is up to date.";

  return (
    <div className="status-page">
      <div className="letter-list-header">
        <Link
          to={returnTo}
          replace={!canReturnToPreviousList}
          onClick={handleReturnToList}
          className="back-button"
        >
          ← {listLabel}
        </Link>
        <Link to="/home" className="letter-list-home">Home</Link>
      </div>

      <div className="bg-white rounded-xl shadow p-5 mt-3">
        <div className="flex items-start justify-between gap-2 mb-5">
          <div>
            <h1 className="status-letter-title">{letter.student_name}</h1>
            <p className="text-sm text-gray-500">
              Absent {letter.date_from} to {letter.date_to}
            </p>
          </div>
          <StatusBadge status={letter.status} compact />
        </div>

        <section className="status-next-action" aria-labelledby="status-next-action-title">
          <h2 id="status-next-action-title">What happens next</h2>
          <p>{nextAction}</p>
        </section>

        <ol className="space-y-4" aria-label="Letter progress">
          <Step done label="Submitted" note={letter.created_at} />
          <Step
            done={parentVerified}
            active={!parentVerified && letter.status === "pending"}
            label="Parent / guardian verification"
            note={
              parentVerified
                ? "Verified"
                : letter.parent_evidence_status === "pending_review"
                  ? "ID and selfie submitted; waiting for guidance review"
                  : "Share the parent link or QR so they can verify remotely"
            }
          />
          <Step
            done={guidanceDecided}
            active={parentVerified && !guidanceDecided}
            failed={rejected}
            label="Guidance office decision"
            note={letter.admin_remarks}
          />
          <Step
            done={teacherReceived}
            active={approved && !teacherReceived}
            label="Teacher receipt"
            note={
              rejected
                ? "Not required because the letter was rejected"
                : teacherReceived
                  ? `Received by ${letter.assigned_teacher_name || "the designated teacher"}`
                  : approved
                    ? `Waiting for ${letter.assigned_teacher_name || "the designated teacher"} to scan the receipt QR`
                    : "Available after guidance approval"
            }
          />
        </ol>

        {letter.status === "pending" && !parentVerified && (
          letter.parent_evidence_status === "pending_review" ? (
            <p className="finalize-confirmation" role="status">
              Your parent/guardian submitted their ID and selfie. Guidance will
              review them online; no office visit is needed.
            </p>
          ) : letter.parent_qr_token ? (
            <ParentVerificationShare
              url={`${window.location.origin}/parent-verify/${encodeURIComponent(letter.parent_qr_token)}`}
              studentName={letter.student_name}
            />
          ) : null
        )}

        {approved && !teacherReceived && letter.teacher_qr_token && (
          <div className="mt-6 text-center">
            <p className="text-sm text-gray-500 mb-2">
              Show this receipt QR to {letter.assigned_teacher_name || "your designated teacher"}.
              They must sign in to confirm receipt.
            </p>
            <div className="inline-block bg-white p-3 rounded-lg border">
              <QRCodeSVG value={letter.teacher_qr_token} size={176} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}