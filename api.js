export const API_BASE_URL = "http://localhost/excuse-api";

const getToken = () => localStorage.getItem("token");

async function request(endpoint, options = {}) {
  const token = getToken();
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(!isFormData ? { "Content-Type": "application/json" } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE_URL}/${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || "Request failed");
  }
  return data;
}

export const api = {
  register: (payload) =>
    request("auth.php?action=register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  login: async (email, password) => {
    const res = await request("auth.php?action=login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    if (res.data?.token) {
      localStorage.setItem("token", res.data.token);
      localStorage.setItem("user", JSON.stringify(res.data.user));
    }
    return res;
  },

  logout: async () => {
    try {
      await request("auth.php?action=logout", { method: "POST" });
    } finally {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
    }
  },

  getProfile: () => request("auth.php?action=profile"),
  updateProfile: (payload) =>
    request("auth.php?action=profile", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  getStudentDashboard: () => request("student.php?action=dashboard"),

  submitExcuse: (formDataOrJson) =>
    request("student.php?action=submit_excuse", {
      method: "POST",
      body:
        formDataOrJson instanceof FormData
          ? formDataOrJson
          : JSON.stringify(formDataOrJson),
    }),

  getMyExcuses: (status = "all") =>
    request(`student.php?action=my_excuses&status=${status}`),

  getExcuseDetails: (id) =>
    request(`student.php?action=excuse_details&id=${id}`),

  getActivityLog: () => request("student.php?action=activity_log"),

  getAdminDashboard: () => request("admin.php?action=dashboard"),

  getAllExcuses: (status = "all") =>
    request(`admin.php?action=excuses&status=${status}`),

  reviewExcuse: (excuse_id, status, admin_remarks = "") =>
    request("admin.php?action=review_excuse", {
      method: "POST",
      body: JSON.stringify({ excuse_id, status, admin_remarks }),
    }),

  getUsers: () => request("admin.php?action=users"),

  updateUser: (payload) =>
    request("admin.php?action=update_user", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  deleteUser: (id) =>
    request(`admin.php?action=delete_user&id=${id}`, {
      method: "DELETE",
    }),

  verifyQRCode: (qr_token, notes = "QR Verification Scan") =>
    request("scan.php?action=verify", {
      method: "POST",
      body: JSON.stringify({ qr_token, notes }),
    }),

  getScanLogs: () => request("scan.php?action=logs"),
};