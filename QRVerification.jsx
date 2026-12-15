import { useCallback, useEffect, useRef, useState } from "react";
import { Html5QrcodeScanner } from "html5-qrcode";
import { confirmTeacherReceipt } from "../services/api";
import "../styles/QRVerification.css";

export default function QRVerification() {
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const [token, setToken] = useState("");
  const [result, setResult] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const scannerRef = useRef(null);

  const verifyToken = useCallback(async (qrToken) => {
    if (!qrToken.trim()) return;

    setVerifying(true);
    setResult(null);
    try {
      const response = await confirmTeacherReceipt({
        qr_token: qrToken.trim(),
        teacher_id: user.id,
      });
      setResult({
        valid: true,
        message: response.message,
        letter: response.data,
      });
    } catch (verificationError) {
      setResult({
        valid: false,
        message: verificationError.message || "QR verification failed.",
      });
    } finally {
      setVerifying(false);
    }
  }, [user.id]);

  useEffect(() => {
    const scanner = new Html5QrcodeScanner(
      "qr-reader",
      { fps: 10, qrbox: { width: 250, height: 250 } },
      false
    );
    scannerRef.current = scanner;

    scanner.render(
      (decodedText) => {
        scanner.clear().catch(() => {});
        setToken(decodedText);
        verifyToken(decodedText);
      },
      () => {}
    );

    return () => {
      if (scannerRef.current) {
        scannerRef.current.clear().catch(() => {});
      }
    };
  }, [verifyToken]);

  const handleManualVerification = (event) => {
    event.preventDefault();
    verifyToken(token);
  };

  return (
    <main className="qr-verification-page">
      <section className="qr-verification-card">
        <p className="qr-verification-eyebrow">Teacher portal</p>
        <h1>Confirm teacher receipt</h1>
        <p className="qr-verification-description">
          Sign in with the designated teacher account and scan the receipt QR shown by the student.
        </p>

        <div id="qr-reader" className="qr-reader" />

        <form className="qr-manual-form" onSubmit={handleManualVerification}>
          <label htmlFor="qr-token">Or enter the receipt QR token</label>
          <div>
            <input
              id="qr-token"
              type="text"
              placeholder="Enter QR verification token"
              value={token}
              onChange={(event) => setToken(event.target.value)}
              required
            />
            <button type="submit" disabled={verifying}>
              {verifying ? "Verifying..." : "Verify QR"}
            </button>
          </div>
        </form>

        {result && (
          <section
            className={`qr-verification-result ${result.valid ? "is-valid" : "is-invalid"}`}
            role={result.valid ? "status" : "alert"}
          >
            <h2>{result.valid ? "Confirmed" : "Could not verify"}</h2>
            <p>{result.message}</p>
            {result.letter && (
              <dl>
                <div><dt>Student</dt><dd>{result.letter.student_name}</dd></div>
                <div><dt>Student ID</dt><dd>{result.letter.student_number}</dd></div>
                <div><dt>Course / section</dt><dd>{result.letter.course_section}</dd></div>
                <div><dt>Absence</dt><dd>{result.letter.absence_start_date} – {result.letter.absence_end_date}</dd></div>
              </dl>
            )}
          </section>
        )}
      </section>
    </main>
  );
}
