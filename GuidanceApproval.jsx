import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import {
  getAllExcuses,
  getParentEvidenceImage,
  reviewParentEvidence,
  updateExcuseStatus,
} from "../services/api";
import StatusBadge from "../components/StatusBadge";
import "../styles/GuidanceApproval.css";

function ParentEvidenceReview({ excuseId, isUpdating, onReview }) {
  const [images, setImages] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let imageUrls = [];

    Promise.all([
      getParentEvidenceImage(excuseId, "id_image"),
      getParentEvidenceImage(excuseId, "selfie"),
    ])
      .then((blobs) => {
        const urls = blobs.map((blob) => URL.createObjectURL(blob));
        if (!active) {
          urls.forEach((url) => URL.revokeObjectURL(url));
          return;
        }
        imageUrls = urls;
        setImages({ idImage: urls[0], selfie: urls[1] });
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Could not load parent evidence.");
      });

    return () => {
      active = false;
      imageUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [excuseId]);

  return (
    <section className="guidance-evidence-review">
      <div>
        <strong>Review parent ID evidence</strong>
        <p>Confirm the government-issued ID is valid and legible, and matches the selfie.</p>
      </div>
      {error && <p className="guidance-error" role="alert">{error}</p>}
      {images ? (
        <div className="guidance-evidence-images">
          <figure>
            <img src={images.idImage} alt="Parent's government-issued ID" />
            <figcaption>Government-issued photo ID</figcaption>
          </figure>
          <figure>
            <img src={images.selfie} alt="Parent holding the ID" />
            <figcaption>Selfie holding the ID</figcaption>
          </figure>
        </div>
      ) : (
        <p className="guidance-empty">Loading private evidence images...</p>
      )}
      <div className="guidance-actions">
        <button
          className="guidance-action guidance-action-approve"
          type="button"
          onClick={() => onReview("approve")}
          disabled={isUpdating || !images}
        >
          Verify ID and selfie
        </button>
        <button
          className="guidance-action guidance-action-reject"
          type="button"
          onClick={() => onReview("reject")}
          disabled={isUpdating || !images}
        >
          Request new images
        </button>
      </div>
    </section>
  );
}

export default function GuidanceApproval() {
  const [searchParams] = useSearchParams();
  const targetExcuseId = searchParams.get("excuse");
  const [letters, setLetters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const currentUser = JSON.parse(localStorage.getItem("user") || "{}");

  const loadLetters = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await getAllExcuses("pending");
      setLetters(response.data || []);
    } catch (loadError) {
      setError(loadError.message || "Could not load pending excuse letters.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLetters();
  }, [loadLetters]);

  useEffect(() => {
    if (loading || !targetExcuseId) return;
    document
      .getElementById(`guidance-letter-${targetExcuseId}`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [loading, targetExcuseId, letters]);

  const updateStatus = async (letter, status) => {
    setUpdatingId(letter.id);
    setError("");
    setFeedback("");

    try {
      const response = await updateExcuseStatus({
        excuse_id: letter.id,
        status,
        reviewed_by: currentUser.id || null,
        remarks: "",
      });
      setFeedback(response.message);
      await loadLetters();
    } catch (updateError) {
      setError(updateError.message || "Could not update this excuse letter.");
    } finally {
      setUpdatingId(null);
    }
  };

  const updateParentEvidence = async (letter, decision) => {
    setUpdatingId(letter.id);
    setError("");
    setFeedback("");

    try {
      const response = await reviewParentEvidence({
        excuse_id: letter.id,
        decision,
      });
      setFeedback(response.message);
      await loadLetters();
    } catch (reviewError) {
      setError(reviewError.message || "Could not review parent evidence.");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <main className="guidance-container">
      <header className="guidance-header">
        <div>
          <p className="guidance-eyebrow">Guidance office</p>
          <h1>Pending excuse letters</h1>
          <p className="guidance-description">
            Share each parent QR, then decide on verified requests. Approval sends
            the letter and a receipt QR to its designated instructor.
          </p>
        </div>
        <div className="guidance-header-actions">
          {currentUser.role === "admin" && (
            <Link to="/admin/dashboard" className="back-button">
              ← Dashboard
            </Link>
          )}
          <button
            className="guidance-refresh"
            type="button"
            onClick={loadLetters}
            disabled={loading}
          >
            {loading ? "Loading..." : "Refresh"}
          </button>
        </div>
      </header>

      {feedback && (
        <p className="guidance-feedback" role="status">
          {feedback}
        </p>
      )}
      {error && (
        <p className="guidance-error" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="guidance-empty">Loading pending letters...</p>
      ) : letters.length === 0 ? (
        <section className="guidance-empty">
          <h2>All caught up</h2>
          <p>There are no pending student letters to review.</p>
        </section>
      ) : (
        <div className="guidance-letter-list">
          {letters.map((letter) => {
            const isUpdating = updatingId === letter.id;

            return (
              <article
                className={`guidance-letter-card${
                  String(letter.id) === targetExcuseId ? " is-notification-target" : ""
                }`}
                id={`guidance-letter-${letter.id}`}
                key={letter.id}
              >
                <header className="guidance-card-header">
                  <div>
                    <h2>{letter.student_name}</h2>
                    <p>
                      Student ID: {letter.student_number || "Not provided"}
                      {letter.course_section ? ` · ${letter.course_section}` : ""}
                    </p>
                  </div>
                  <StatusBadge status={letter.status} compact />
                </header>

                <div className="guidance-letter-details">
                  <div>
                    <span className="guidance-detail-label">Absence dates</span>
                    <p>
                      {letter.absence_start_date}
                      {letter.absence_end_date &&
                      letter.absence_end_date !== letter.absence_start_date
                        ? ` – ${letter.absence_end_date}`
                        : ""}
                    </p>
                  </div>
                  <div>
                    <span className="guidance-detail-label">Reason category</span>
                    <p>{letter.reason_category || "Not specified"}</p>
                  </div>
                  <div>
                    <span className="guidance-detail-label">Designated instructor</span>
                    <p>{letter.assigned_teacher_name || "Instructor unavailable"}</p>
                  </div>
                  <div className="guidance-reason">
                    <span className="guidance-detail-label">Student's explanation</span>
                    <p>{letter.reason_details || "No explanation provided."}</p>
                  </div>
                </div>

                {letter.letter_content && (
                  <details className="guidance-letter-preview">
                    <summary>View full letter</summary>
                    <pre>{letter.letter_content}</pre>
                  </details>
                )}

                {!letter.parent_verified_at ? (
                  letter.parent_evidence_status === "pending_review" ? (
                    <ParentEvidenceReview
                      excuseId={letter.id}
                      isUpdating={isUpdating}
                      onReview={(decision) => updateParentEvidence(letter, decision)}
                    />
                  ) : (
                    <div className="guidance-parent-verification">
                      <div>
                        <strong>
                          {letter.parent_evidence_status === "rejected"
                            ? "Parent evidence was not accepted"
                            : "Waiting for parent/guardian verification"}
                        </strong>
                        <p>
                          {letter.parent_evidence_status === "rejected"
                            ? "Ask the parent to scan this QR again and submit new images."
                            : "Share this QR code with the parent or guardian. Their ID and selfie must be reviewed before approval actions unlock."}
                        </p>
                      </div>
                      {letter.parent_qr_token && (
                        <QRCodeSVG
                          value={`${window.location.origin}/parent-verify/${letter.parent_qr_token}`}
                          size={148}
                          aria-label={`Parent verification QR for ${letter.student_name}`}
                        />
                      )}
                      {!letter.parent_qr_token && (
                        <p className="guidance-error">
                          This older request has no parent QR. Ask the student to submit it again.
                        </p>
                      )}
                    </div>
                  )
                ) : (
                  <>
                    <p className="guidance-parent-verified" role="status">
                      Parent verified this letter
                      {letter.parent_verified_at
                        ? ` · ${new Date(letter.parent_verified_at).toLocaleString()}`
                        : ""}
                    </p>
                    <div className="guidance-actions">
                      <button
                        className="guidance-action guidance-action-approve"
                        type="button"
                        onClick={() => updateStatus(letter, "approved")}
                        disabled={isUpdating}
                      >
                        {isUpdating ? "Updating..." : "Approve & send to instructor"}
                      </button>
                      <button
                        className="guidance-action guidance-action-reject"
                        type="button"
                        onClick={() => updateStatus(letter, "rejected")}
                        disabled={isUpdating}
                      >
                        Reject
                      </button>
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
