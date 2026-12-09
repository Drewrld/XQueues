
import React, { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { addNotification } from "./Notification";

function QRGeneration() {
  const [letters, setLetters] = useState([]);

  const loadLetters = () => {
    const saved = JSON.parse(
      localStorage.getItem("excuseLetters") || "[]"
    );

    setLetters(saved);
  };

  useEffect(() => {
    loadLetters();
  }, []);

  const generateQR = (id) => {
    const token = crypto.randomUUID();

    const updatedLetters = letters.map((letter) =>
      letter.id === id
        ? {
            ...letter,
            qrToken: token,
            qrGeneratedAt: new Date().toISOString()
          }
        : letter
    );

    localStorage.setItem(
      "excuseLetters",
      JSON.stringify(updatedLetters)
    );

    setLetters(updatedLetters);

    addNotification(
      "Your QR verification code has been generated!"
    );
  };

  return (
    <div className="qr-generation-container">
      <h2>QR Code Generation</h2>

      {letters.filter(
        (letter) => letter.status === "Approved"
      ).length === 0 ? (
        <p>No approved excuse letters available.</p>
      ) : (
        letters
          .filter(
            (letter) => letter.status === "Approved"
          )
          .map((letter) => (
            <div
              key={letter.id}
              style={{
                border: "1px solid #ddd",
                padding: "15px",
                marginBottom: "15px",
                borderRadius: "8px"
              }}
            >
              <h3>{letter.studentName}</h3>

              <p>Student ID: {letter.studentId}</p>
              <p>Status: {letter.status}</p>

              {letter.qrToken ? (
                <>
                  <QRCodeSVG
                    value={letter.qrToken}
                    size={200}
                  />

                  <p>QR Code Generated Successfully!</p>

                  <button
                    onClick={() =>
                      window.print()
                    }
                  >
                    Print QR Code
                  </button>
                </>
              ) : (
                <button
                  onClick={() => generateQR(letter.id)}
                >
                  Generate QR Code
                </button>
              )}
            </div>
          ))
      )}
    </div>
  );
}

export default QRGeneration;
