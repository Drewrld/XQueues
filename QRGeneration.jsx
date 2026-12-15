import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { getLetter } from "../services/letters";
import "../styles/QRGeneration.css";

export default function QRGeneration() {
  const { id } = useParams();
  const [letter, setLetter] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getLetter(id)
      .then((result) => {
        if (active) setLetter(result);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Could not load the excuse letter.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  return (
    <main className="qr-generation-page">
      <section className="qr-generation-card">
        <p className="qr-generation-eyebrow">Teacher handoff</p>
        <h1>Teacher receipt QR</h1>

        {loading ? (
          <p>Loading letter...</p>
        ) : error ? (
          <p className="qr-generation-error" role="alert">{error}</p>
        ) : !letter ? (
          <p>Letter not found.</p>
        ) : letter.status !== "approved" ? (
          <p>This QR code becomes available after guidance approves the letter.</p>
        ) : !letter.teacher_qr_token ? (
          <p className="qr-generation-error" role="alert">
            A teacher receipt QR has not been generated for this letter.
          </p>
        ) : (
          <>
            <p>
              Show this code to <strong>{letter.assigned_teacher_name || "the assigned instructor"}</strong>.
              They must sign in to their teacher account and scan it to confirm receipt.
            </p>
            <div className="qr-generation-code">
              <QRCodeSVG value={letter.teacher_qr_token} size={220} />
            </div>
            <p className="qr-generation-student">
              {letter.student_name} · {letter.student_number}
            </p>
            <button type="button" onClick={() => window.print()}>
              Print receipt QR
            </button>
          </>
        )}

        <Link to={`/letters/${id}`} className="qr-generation-back">
          Back to letter
        </Link>
      </section>
    </main>
  );
}
