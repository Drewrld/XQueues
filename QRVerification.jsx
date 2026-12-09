
import React, { useEffect, useRef, useState } from "react";
import { Html5QrcodeScanner } from "html5-qrcode";
import { addNotification } from "./Notification";

function QRVerification() {
  const [token, setToken] = useState("");
  const [result, setResult] = useState(null);
  const scannerRef = useRef(null);

  const verifyQR = (qrToken) => {
    const letters = JSON.parse(
      localStorage.getItem("excuseLetters") || "[]"
    );

    const letter = letters.find(
      (item) => item.qrToken === qrToken
    );

    if (!letter) {
      setResult({
        valid: false,
        message: "INVALID QR CODE! Record not found."
      });
      return;
    }

    if (letter.status !== "Approved") {
      setResult({
        valid: false,
        message: "INVALID! Excuse letter is not approved."
      });
      return;
    }

    if (letter.verifiedAt) {
      setResult({
        valid: false,
        message: "This QR code has already been verified."
      });
      return;
    }

    const updatedLetters = letters.map((item) =>
      item.id === letter.id
        ? {
            ...item,
            verifiedAt: new Date().toISOString()
          }
        : item
    );

    localStorage.setItem(
      "excuseLetters",
      JSON.stringify(updatedLetters)
    );

    setResult({
      valid: true,
      message: "VALID QR CODE! Excuse letter verified.",
      studentName: letter.studentName,
      studentId: letter.studentId,
      course: letter.course,
      dateOfAbsence: letter.dateOfAbsence,
      reason: letter.reason
    });

    addNotification(
      "Your excuse letter QR code has been successfully verified!"
    );
  };

  useEffect(() => {
    const scanner = new Html5QrcodeScanner(
      "qr-reader",
      {
        fps: 10,
        qrbox: { width: 250, height: 250 }
      },
      false
    );

    scannerRef.current = scanner;

    scanner.render(
      (decodedText) => {
        scanner.clear();
        verifyQR(decodedText);
      },
      () => {}
    );

    return () => {
      if (scannerRef.current) {
        scannerRef.current.clear().catch(() => {});
      }
    };
  }, []);

  const handleManualVerification = (e) => {
    e.preventDefault();
    setResult(null);
    verifyQR(token.trim());
  };

  return (
    <div className="verification-container">
      <h2>QR Code Verification</h2>

      <p>Scan the student's QR code to verify the excuse letter.</p>

      <div id="qr-reader"></div>

      <h3>Manual QR Verification</h3>

      <form onSubmit={handleManualVerification}>
        <input
          type="text"
          placeholder="Enter QR verification token"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          required
        />

        <button type="submit">
          Verify QR Code
        </button>
      </form>

      {result && (
        <div
          style={{
            marginTop: "20px",
            padding: "15px",
            border: "1px solid",
            borderColor: result.valid ? "green" : "red",
            borderRadius: "8px"
          }}
        >
          <h3
            style={{
              color: result.valid ? "green" : "red"
            }}
          >
            {result.valid ? "VALID" : "INVALID"}
          </h3>

          <p>{result.message}</p>

          {result.valid && (
            <>
              <p>Student: {result.studentName}</p>
              <p>Student ID: {result.studentId}</p>
              <p>Course: {result.course}</p>
              <p>Date of Absence: {result.dateOfAbsence}</p>
              <p>Reason: {result.reason}</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default QRVerification;
