import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  confirmParentVerification,
  getParentVerification,
} from "../services/api";
import "../styles/ParentVerification.css";

export default function ParentVerification() {
  const { token } = useParams();
  const allowInsecureDemoUploads =
    process.env.REACT_APP_ALLOW_INSECURE_PARENT_UPLOADS === "true";
  const canUploadEvidence = window.isSecureContext || allowInsecureDemoUploads;
  const [letter, setLetter] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [idImage, setIdImage] = useState(null);
  const [selfie, setSelfie] = useState(null);

  useEffect(() => {
    let active = true;
    getParentVerification(token)
      .then((response) => {
        if (active) setLetter(response.data);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Could not load this verification request.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const verifyLetter = async (event) => {
    event.preventDefault();
    if (!canUploadEvidence) {
      setError(
        "For privacy, ID and selfie uploads are disabled over HTTP. Reopen this link over HTTPS or enable the insecure demo setting."
      );
      return;
    }
    if (!idImage || !selfie) {
      setError("Upload both a government-issued photo ID and a selfie holding that ID.");
      return;
    }

    setSubmitting(true);
    setError("");
    setMessage("");
    try {
      const formData = new FormData();
      formData.append("id_image", idImage);
      formData.append("selfie", selfie);
      const response = await confirmParentVerification(token, formData);
      setMessage(response.message);
      setLetter((current) =>
        current
          ? {
              ...current,
              ...(response.data || {
                parent_evidence_status: "pending_review",
                parent_evidence_submitted_at: new Date().toISOString(),
              }),
            }
          : current
      );
      setIdImage(null);
      setSelfie(null);
    } catch (verificationError) {
      setError(verificationError.message || "Could not verify this excuse letter.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="parent-verification-page">
      <section className="parent-verification-card">
        <p className="parent-verification-eyebrow">XQueues · Parent verification</p>
        <h1>Verify this excuse letter</h1>

        {loading ? (
          <p className="parent-verification-muted">Loading letter details...</p>
        ) : error && !letter ? (
          <p className="parent-verification-error" role="alert">{error}</p>
        ) : letter ? (
          <>
            <p className="parent-verification-intro">
              Review the details below, then confirm that you are aware of this
              student's absence.
            </p>

            <dl className="parent-verification-details">
              <div>
                <dt>Student</dt>
                <dd>{letter.student_name}</dd>
              </div>
              <div>
                <dt>Student ID</dt>
                <dd>{letter.student_number}</dd>
              </div>
              <div>
                <dt>Course / section</dt>
                <dd>{letter.course_section}</dd>
              </div>
              <div>
                <dt>Absence dates</dt>
                <dd>
                  {letter.absence_start_date}
                  {letter.absence_end_date !== letter.absence_start_date
                    ? ` – ${letter.absence_end_date}`
                    : ""}
                </dd>
              </div>
              <div>
                <dt>Reason</dt>
                <dd>{letter.reason_category}</dd>
              </div>
              <div className="parent-verification-reason">
                <dt>Student's explanation</dt>
                <dd>{letter.reason_details}</dd>
              </div>
              <div>
                <dt>Designated instructor</dt>
                <dd>{letter.assigned_teacher_name || "Not specified"}</dd>
              </div>
            </dl>

            {error && <p className="parent-verification-error" role="alert">{error}</p>}
            {message && <p className="parent-verification-success" role="status">{message}</p>}

            {letter.parent_verified_at ? (
              <p className="parent-verification-success" role="status">
                Parent verification is complete. The guidance office will review
                the letter next.
              </p>
            ) : letter.parent_evidence_status === "pending_review" ? (
              <p className="parent-verification-success" role="status">
                Your ID and selfie were submitted and are waiting for guidance review.
                The letter will not be verified until they are reviewed.
              </p>
            ) : letter.status === "pending" ? (
              <form className="parent-verification-form" onSubmit={verifyLetter}>
                {!window.isSecureContext && (
                  <p className="parent-verification-https-warning" role="alert">
                    {allowInsecureDemoUploads
                      ? "Demo mode: uploads over Wi-Fi use an unencrypted connection."
                      : "For privacy, uploads are disabled over HTTP. Reopen this link over HTTPS, or enable REACT_APP_ALLOW_INSECURE_PARENT_UPLOADS=true for a same-Wi-Fi demonstration."}
                  </p>
                )}
                {letter.parent_evidence_status === "rejected" && (
                  <p className="parent-verification-error" role="status">
                    The previous images were not accepted. Please submit clear new images.
                  </p>
                )}
                <p className="parent-verification-muted">
                  Upload a clear photo of a government-issued photo ID and a selfie
                  holding the same ID. Images are only available to guidance staff
                  while under review and are deleted after a decision.
                </p>
                <label className="parent-verification-file">
                  Government-issued photo ID
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    required
                    onChange={(event) => setIdImage(event.target.files[0] || null)}
                    disabled={submitting || !canUploadEvidence}
                  />
                </label>
                <label className="parent-verification-file">
                  Selfie holding the same ID
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    required
                    onChange={(event) => setSelfie(event.target.files[0] || null)}
                    disabled={submitting || !canUploadEvidence}
                  />
                </label>
                <p className="parent-verification-file-hint">
                  JPEG, PNG, or WebP; maximum 5 MB per image.
                </p>
                <button
                  className="parent-verification-submit"
                  type="submit"
                  disabled={submitting || !canUploadEvidence}
                >
                  {submitting ? "Submitting images..." : "Submit ID and selfie"}
                </button>
              </form>
            ) : (
              <p className="parent-verification-muted">
                This letter is no longer waiting for parent verification.
              </p>
            )}
          </>
        ) : null}
      </section>
    </main>
  );
}
