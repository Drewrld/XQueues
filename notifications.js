module.exports = function registerRoutes(ctx) {
  const { app, db, queryAll, queryOne, runWrite, saveDatabase, hashAccessToken,
    requireStaff, requireAdmin, createNotification, createRoleNotifications,
    upload, parseParentEvidence, privateEvidencePath, removePrivateEvidenceFile,
    cleanupUploadedEvidence, hasValidImageSignature, fs, path, crypto, bcrypt } = ctx;

app.get("/api/notifications", (req, res) => {
  try {
    const { user_id } = req.query;
    if (!user_id) {
      return res.status(400).json({ success: false, message: "user_id is required." });
    }

    const rows = queryAll(
      "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30",
      [user_id]
    );
    res.json({ success: true, message: "Notifications fetched.", data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post("/api/notifications/mark-read", (req, res) => {
  try {
    const { id, user_id } = req.body;
    if (id) {
      runWrite("UPDATE notifications SET is_read = 1 WHERE id = ?", [id]);
    } else if (user_id) {
      runWrite("UPDATE notifications SET is_read = 1 WHERE user_id = ?", [user_id]);
    } else {
      return res.status(400).json({ success: false, message: "id or user_id is required." });
    }
    res.json({ success: true, message: "Notifications marked as read." });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});
};
