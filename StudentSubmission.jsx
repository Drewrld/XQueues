import React from "react";
import { Navigate } from "react-router-dom";

function StudentSubmission() {
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const destination = user.role === "student" ? "/excuse-form" : "/guidance";

  return <Navigate to={destination} replace />;
}

export default StudentSubmission;
