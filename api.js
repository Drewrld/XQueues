const defaultApiBaseUrl =
  typeof window === "undefined"
    ? "http://localhost:5001"
    : `${window.location.protocol}//${window.location.hostname}:5001`;

export const API_BASE_URL = (
  process.env.REACT_APP_API_BASE_URL || defaultApiBaseUrl
).replace(/\/$/, "");

async function fetchApi(endpoint, options) {
  try {
    return await fetch(`${API_BASE_URL}${endpoint}`, options);
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(
        `Could not connect to the XQueues API at ${API_BASE_URL}. Check that the backend is running and REACT_APP_API_BASE_URL is correct.`
      );
    }
    throw error;
  }
}

async function parseJsonResponse(response, endpoint) {
  const responseText = await response.text();
  try {
    return JSON.parse(responseText);
  } catch {
    const isHtml = /^\s*(?:<!doctype html|<html)/i.test(responseText);
    throw new Error(
      isHtml
        ? `The API endpoint ${endpoint} returned an HTML page instead of JSON (HTTP ${response.status}). Restart the backend and verify REACT_APP_API_BASE_URL.`
        : `The API endpoint ${endpoint} returned invalid JSON (HTTP ${response.status}).`
    );
  }
}

async function request(endpoint, options = {}) {
  const isFormData = options.body instanceof FormData;
  const accessToken =
    typeof sessionStorage === "undefined" ? null : sessionStorage.getItem("accessToken");
  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(options.headers || {}),
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
  };

  const response = await fetchApi(endpoint, {
    ...options,
    headers,
  });

  const data = await parseJsonResponse(response, endpoint);
  if (!response.ok || !data.success) {
    throw new Error(data.message || "Request failed");
  }
  return data;
}

async function requestImage(endpoint) {
  const accessToken =
    typeof sessionStorage === "undefined" ? null : sessionStorage.getItem("accessToken");
  const response = await fetchApi(endpoint, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
  });
  if (!response.ok) {
    const data = await parseJsonResponse(response, endpoint);
    throw new Error(data.message || "Could not load the evidence image.");
  }
  return response.blob();
}

export const loginUser = (credentials) =>
  request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(credentials),
  });

export const registerUser = (userData) =>
  request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(userData),
  });

export const logoutUser = () =>
  request("/api/auth/logout", { method: "POST" });

export const getAllUsers = () => request("/api/users");

export const getTeachers = () => request("/api/teachers");

export const updateUserAccount = ({ id, ...payload }) =>
  request(`/api/users/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });

export const deleteUserAccount = (id) =>
  request(`/api/users/${id}`, { method: "DELETE" });

export const submitExcuseLetter = (formDataOrJson) =>
  request("/api/student/excuses", {
    method: "POST",
    body:
      formDataOrJson instanceof FormData
        ? formDataOrJson
        : JSON.stringify(formDataOrJson),
  });

export const getTeacherExcuses = (teacherId) =>
  request(`/api/teacher/excuses?teacher_id=${encodeURIComponent(teacherId)}`);

export const getMyExcuses = (userId, status = "all") =>
  request(`/api/student/excuses?user_id=${userId}&status=${status}`);

export const getStudentDashboard = (userId) =>
  request(`/api/student/dashboard?user_id=${userId}`);

export const getExcuseDetail = (excuseId) =>
  request(`/api/student/excuses/${excuseId}`);

export const getStudentSubmissions = (status = "all", search = "") =>
  request(
    `/api/student/submissions?status=${status}&search=${encodeURIComponent(search)}`
  );

export const cancelPendingExcuse = (id, userId) =>
  request(`/api/student/excuses/${id}?user_id=${userId}`, {
    method: "DELETE",
  });

export const getAdminDashboard = () => request("/api/approval/dashboard");

export const getPendingStaffRegistrations = () =>
  request("/api/admin/staff-registrations");

export const reviewStaffRegistration = ({ id, decision }) =>
  request(`/api/admin/staff-registrations/${id}/review`, {
    method: "POST",
    body: JSON.stringify({ decision }),
  });

export const getAllExcuses = (status = "all") =>
  request(`/api/approval/excuses?status=${status}`);

export const updateExcuseStatus = ({ excuse_id, status, reviewed_by, remarks }) =>
  request("/api/approval/status", {
    method: "POST",
    body: JSON.stringify({ excuse_id, status, reviewed_by, remarks }),
  });

export const getParentVerification = (token) =>
  request(`/api/public/parent-verification/${encodeURIComponent(token)}`);

export const confirmParentVerification = (token, formData) =>
  request(`/api/public/parent-verification/${encodeURIComponent(token)}/confirm`, {
    method: "POST",
    body: formData,
  });

export const getParentEvidenceImage = (excuseId, kind) =>
  requestImage(`/api/approval/excuses/${excuseId}/parent-evidence/${kind}`);

export const reviewParentEvidence = ({ excuse_id, decision }) =>
  request(`/api/approval/excuses/${excuse_id}/parent-evidence/review`, {
    method: "POST",
    body: JSON.stringify({ decision }),
  });

export const confirmTeacherReceipt = ({ qr_token, teacher_id }) =>
  request("/api/teacher/receive", {
    method: "POST",
    body: JSON.stringify({ qr_token, teacher_id }),
  });

export const getNotifications = (userId) =>
  request(`/api/notifications?user_id=${userId}`);

export const markNotificationsRead = ({ id, user_id }) =>
  request("/api/notifications/mark-read", {
    method: "POST",
    body: JSON.stringify({ id, user_id }),
  });
