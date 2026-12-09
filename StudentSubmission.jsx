
import React, { useState } from "react";
import { addNotification } from "./Notification";

function StudentSubmission() {
  const [form, setForm] = useState({
    studentName: "",
    studentId: "",
    course: "",
    dateOfAbsence: "",
    reason: ""
  });

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const letters = JSON.parse(
      localStorage.getItem("excuseLetters") || "[]"
    );

    const newLetter = {
      id: Date.now().toString(),
      ...form,
      status: "Pending",
      submittedAt: new Date().toISOString(),
      qrToken: null
    };

    letters.push(newLetter);

    localStorage.setItem(
      "excuseLetters",
      JSON.stringify(letters)
    );

    addNotification(
      "Your excuse letter has been submitted successfully!"
    );

    alert("Excuse letter submitted!");

    setForm({
      studentName: "",
      studentId: "",
      course: "",
      dateOfAbsence: "",
      reason: ""
    });
  };

  return (
    <div className="submission-container">
      <h2>Submit Excuse Letter</h2>

      <form onSubmit={handleSubmit}>
        <input
          name="studentName"
          placeholder="Student Full Name"
          value={form.studentName}
          onChange={handleChange}
          required
        />

        <input
          name="studentId"
          placeholder="Student ID"
          value={form.studentId}
          onChange={handleChange}
          required
        />

        <input
          name="course"
          placeholder="Course / Year"
          value={form.course}
          onChange={handleChange}
          required
        />

        <label>Date of Absence</label>
        <input
          type="date"
          name="dateOfAbsence"
          value={form.dateOfAbsence}
          onChange={handleChange}
          required
        />

        <textarea
          name="reason"
          placeholder="Reason for Absence"
          value={form.reason}
          onChange={handleChange}
          required
        />

        <button type="submit">
          Submit Excuse Letter
        </button>
      </form>
    </div>
  );
}

export default StudentSubmission;
