import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Home from "./home";
import Login from "./Login";
import Register from "./Register";
import Logout from "./Logout";
import Profile from "./Profile";
import Excuseform from "./Excuseform";
import LetterGenerator from "./LetterGenerator";
import Letterlist from "./Letterlist";
import Letterpreview from "./Letterpreview";
import Status from "./Status";
import Writings from "./Writings";
import AdminDashboard from "./AdminDashboard";
import Approval from "./Approval";
import ScanLogs from "./ScanLogs";

function ProtectedRoute({ children, allowedRole }) {
  const token = localStorage.getItem("token");
  const user = JSON.parse(localStorage.getItem("user") || "null");

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRole && user.role !== allowedRole) {
    return (
      <Navigate
        to={user.role === "admin" ? "/admin/dashboard" : "/status"}
        replace
      />
    );
  }

  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/home" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/logout" element={<Logout />} />

        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          }
        />
        <Route
          path="/excuse-form"
          element={
            <ProtectedRoute allowedRole="student">
              <Excuseform />
            </ProtectedRoute>
          }
        />
        <Route
          path="/letter-generator"
          element={
            <ProtectedRoute allowedRole="student">
              <LetterGenerator />
            </ProtectedRoute>
          }
        />
        <Route
          path="/letter-generator/:id"
          element={
            <ProtectedRoute allowedRole="student">
              <LetterGenerator />
            </ProtectedRoute>
          }
        />
        <Route
          path="/letter-list"
          element={
            <ProtectedRoute allowedRole="student">
              <Letterlist />
            </ProtectedRoute>
          }
        />
        <Route
          path="/letter-preview"
          element={
            <ProtectedRoute allowedRole="student">
              <Letterpreview />
            </ProtectedRoute>
          }
        />
        <Route
          path="/letter-preview/:id"
          element={
            <ProtectedRoute allowedRole="student">
              <Letterpreview />
            </ProtectedRoute>
          }
        />
        <Route
          path="/status"
          element={
            <ProtectedRoute allowedRole="student">
              <Status />
            </ProtectedRoute>
          }
        />
        <Route
          path="/writings"
          element={
            <ProtectedRoute allowedRole="student">
              <Writings />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute allowedRole="admin">
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/approvals"
          element={
            <ProtectedRoute allowedRole="admin">
              <Approval />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/scan-logs"
          element={
            <ProtectedRoute allowedRole="admin">
              <ScanLogs />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}