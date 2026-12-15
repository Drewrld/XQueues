import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import AppNavigation from "./components/AppNavigation";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Logout from "./pages/Logout";
import Notification from "./pages/Notification";
import StudentSubmission from "./pages/StudentSubmission";
import GuidanceApproval from "./pages/GuidanceApproval";
import QRGeneration from "./pages/QRGeneration";
import QRVerification from "./pages/QRVerification";
import ParentVerification from "./pages/ParentVerification";
import TeacherDashboard from "./pages/TeacherDashboard";

import Home from "./pages/Home";
import Letterlist from "./pages/Letterlist";
import Status from "./pages/Status";

import ExcuseForm from "./pages/ExcuseForm";
import LetterGenerator from "./pages/LetterGenerator";
import LetterPreview from "./pages/LetterPreview";

import AdminDashboard from "./pages/AdminDashboard";
import Approval from "./pages/Approval";

function ProtectedRoute({ children, allowedRoles }) {
  const user = JSON.parse(localStorage.getItem("user") || "null");

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role === "guard") {
    return <Navigate to="/logout" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/home" replace />;
  }

  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <AppNavigation />
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/logout" element={<Logout />} />
        <Route path="/parent-verify/:token" element={<ParentVerification />} />

        <Route
          path="/home"
          element={
            <ProtectedRoute allowedRoles={["student", "admin", "guidance"]}>
              <Home />
            </ProtectedRoute>
          }
        />
        <Route
          path="/excuse-form"
          element={
            <ProtectedRoute allowedRoles={["student"]}>
              <ExcuseForm />
            </ProtectedRoute>
          }
        />
        <Route
          path="/my-excuses"
          element={
            <ProtectedRoute allowedRoles={["student"]}>
              <Letterlist />
            </ProtectedRoute>
          }
        />
        <Route
          path="/letters"
          element={
            <ProtectedRoute allowedRoles={["student", "admin", "guidance"]}>
              <Letterlist />
            </ProtectedRoute>
          }
        />
        <Route
          path="/letters/:id"
          element={
            <ProtectedRoute allowedRoles={["student", "admin", "guidance"]}>
              <Status />
            </ProtectedRoute>
          }
        />
        <Route
          path="/status"
          element={
            <ProtectedRoute allowedRoles={["student"]}>
              <Status />
            </ProtectedRoute>
          }
        />
        <Route
          path="/status/:id"
          element={
            <ProtectedRoute allowedRoles={["student", "admin", "guidance"]}>
              <Status />
            </ProtectedRoute>
          }
        />
        <Route
          path="/letter-generator"
          element={
            <ProtectedRoute allowedRoles={["student", "admin", "guidance"]}>
              <LetterGenerator />
            </ProtectedRoute>
          }
        />
        <Route
          path="/letter-generator/:id"
          element={
            <ProtectedRoute allowedRoles={["student", "admin", "guidance"]}>
              <LetterGenerator />
            </ProtectedRoute>
          }
        />
        <Route
          path="/letter-preview"
          element={
            <ProtectedRoute allowedRoles={["student", "admin", "guidance"]}>
              <LetterPreview />
            </ProtectedRoute>
          }
        />
        <Route
          path="/letter-preview/:id"
          element={
            <ProtectedRoute allowedRoles={["student", "admin", "guidance"]}>
              <LetterPreview />
            </ProtectedRoute>
          }
        />
        <Route
          path="/qr-generate/:id"
          element={
            <ProtectedRoute allowedRoles={["student", "admin"]}>
              <QRGeneration />
            </ProtectedRoute>
          }
        />
        <Route
          path="/notifications"
          element={
            <ProtectedRoute allowedRoles={["student", "admin", "guidance", "teacher"]}>
              <Notification />
            </ProtectedRoute>
          }
        />

        <Route
          path="/student-submission"
          element={
            <ProtectedRoute allowedRoles={["student", "admin", "guidance"]}>
              <StudentSubmission />
            </ProtectedRoute>
          }
        />
        <Route
          path="/guidance"
          element={
            <ProtectedRoute allowedRoles={["guidance", "admin"]}>
              <GuidanceApproval />
            </ProtectedRoute>
          }
        />
        <Route
          path="/teacher"
          element={
            <ProtectedRoute allowedRoles={["teacher"]}>
              <TeacherDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/qr-verify"
          element={
            <ProtectedRoute allowedRoles={["teacher"]}>
              <QRVerification />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/approval"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <Approval />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
