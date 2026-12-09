
import React, { useEffect, useState } from "react";
import { addNotification } from "./Notification";

function GuidanceApproval() {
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

  const updateStatus = (id, status) => {
    const updatedLetters = letters.map((letter) =>
      letter.id === id
        ? {
            ...letter,
            status,
            reviewedAt: new Date().toISOString()
          }
        : letter
    );

    localStorage.setItem(
      "excuseLetters",
      JSON.stringify(updatedLetters)
    );

    setLetters(updatedLetters);

    if (status === "Approved") {
      addNotification(
        "Your excuse letter has been approved by Guidance!"
      );
    } else {
      addNotification(
        "Your excuse letter has been rejected by Guidance."
      );
    }
  };

  return (
    <div className="approval-container">
      <h2>Guidance Approval</h2>

      {letters.length === 0 ? (
        <p>No excuse letters submitted.</p>
      ) : (
        letters.map((letter) => (
          <div
            key={letter.id}
            className="letter-card"
            style={{
              border: "1px solid #ddd",
              padding: "15px",
              marginBottom: "15px",
              borderRadius: "8px"
            }}
          >
            <h3>{letter.studentName}</h3>

            <p>Student ID: {letter.studentId}</p>
            <p>Course: {letter.course}</p>
            <p>Date of Absence: {letter.dateOfAbsence}</p>
            <p>Reason: {letter.reason}</p>
            <p>
              Status: <strong>{letter.status}</strong>
            </p>

            {letter.status === "Pending" && (
              <>
                <button
                  onClick={() =>
                    updateStatus(letter.id, "Approved")
                  }
                >
                  Approve
                </button>

                <button
                  onClick={() =>
                    updateStatus(letter.id, "Rejected")
                  }
                  style={{ marginLeft: "10px" }}
                >
                  Reject
                </button>
              </>
            )}
          </div>
        ))
      )}
    </div>
  );
}

export default GuidanceApproval;
