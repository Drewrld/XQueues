
import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getNotifications, markNotificationsRead } from "../services/api";
import "../styles/Notification.css";

function getNotificationPath(notification, role) {
  const title = String(notification.title || "").toLowerCase();
  const excuseId = notification.excuse_id;

  if (role === "admin" && title.includes("staff registration")) {
    return "/admin/approval?tab=staff";
  }

  if (excuseId) {
    const encodedId = encodeURIComponent(excuseId);
    if (role === "teacher") return `/teacher?excuse=${encodedId}`;
    if (["admin", "guidance"].includes(role) && title.includes("parent")) {
      return `/guidance?excuse=${encodedId}`;
    }
    return `/letters/${encodedId}`;
  }

  return {
    student: "/home",
    teacher: "/teacher",
    guidance: "/guidance",
    admin: "/admin/dashboard",
  }[role] || "/home";
}

// Function to save a notification
export const addNotification = (message) => {
  const notifications = JSON.parse(
    localStorage.getItem("notifications") || "[]"
  );

  const newNotification = {
    id: Date.now(),
    message: message,
    timestamp: new Date().toISOString(),
    read: false
  };

  notifications.unshift(newNotification);

  localStorage.setItem(
    "notifications",
    JSON.stringify(notifications)
  );

  window.dispatchEvent(
    new Event("notificationUpdated")
  );
};

function Notification() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState("");
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError("");
    const saved = JSON.parse(localStorage.getItem("notifications") || "[]")
      .map((item) => ({ ...item, source: "local" }));

    try {
      const response = await getNotifications(user.id);
      const serverNotifications = response.data.map((item) => ({
        ...item,
        source: "server",
        read: Boolean(item.is_read),
        timestamp: item.created_at,
      }));
      setNotifications(
        [...serverNotifications, ...saved].sort(
          (a, b) => new Date(b.timestamp) - new Date(a.timestamp)
        )
      );
    } catch (loadError) {
      setNotifications(saved);
      setError(loadError.message || "Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    loadNotifications();

    window.addEventListener(
      "notificationUpdated",
      loadNotifications
    );

    window.addEventListener(
      "storage",
      loadNotifications
    );

    return () => {
      window.removeEventListener(
        "notificationUpdated",
        loadNotifications
      );

      window.removeEventListener(
        "storage",
        loadNotifications
      );
    };
  }, [loadNotifications]);

  const markAsRead = async (item) => {
    if (item.source === "server") {
      try {
        await markNotificationsRead({ id: item.id, user_id: user.id });
      } catch (markError) {
        setError(markError.message || "Could not mark notification as read.");
        return;
      }
    } else {
      const saved = JSON.parse(localStorage.getItem("notifications") || "[]");
      localStorage.setItem(
        "notifications",
        JSON.stringify(saved.map((savedItem) =>
          savedItem.id === item.id ? { ...savedItem, read: true } : savedItem
        ))
      );
    }

    setNotifications((current) =>
      current.map((notification) =>
        notification.id === item.id && notification.source === item.source
          ? { ...notification, read: true }
          : notification
      )
    );
    window.dispatchEvent(new Event("notificationUpdated"));
  };

  const markAllAsRead = async () => {
    setMarkingAll(true);
    setError("");
    try {
      const saved = JSON.parse(localStorage.getItem("notifications") || "[]");
      await markNotificationsRead({ user_id: user.id });
      localStorage.setItem(
        "notifications",
        JSON.stringify(saved.map((item) => ({ ...item, read: true })))
      );
      setNotifications((current) =>
        current.map((item) => ({ ...item, read: true }))
      );
      window.dispatchEvent(new Event("notificationUpdated"));
    } catch (markError) {
      setError(markError.message || "Could not mark all notifications as read.");
    } finally {
      setMarkingAll(false);
    }
  };

  const openNotification = async (item) => {
    if (!item.read) await markAsRead(item);
    navigate(getNotificationPath(item, user.role));
  };

  return (
    <main className="notification-container">
      <header className="notification-header">
        <div>
          <p className="notification-eyebrow">Updates</p>
          <h1>Notifications</h1>
        </div>
        <div className="notification-header-actions">
          <button
            type="button"
            onClick={markAllAsRead}
            disabled={loading || markingAll || !notifications.some((item) => !item.read)}
          >
            {markingAll ? "Marking..." : "Mark All as Read"}
          </button>
          <button type="button" onClick={loadNotifications} disabled={loading}>
            {loading ? "Loading..." : "Refresh"}
          </button>
        </div>
      </header>

      {error && <p className="notification-error" role="alert">{error}</p>}
      {loading ? (
        <p className="notification-empty">Loading notifications...</p>
      ) : notifications.length === 0 ? (
        <p className="notification-empty">No notifications available.</p>
      ) : (
        notifications.map((item) => (
          <div
            key={`${item.source}-${item.id}`}
            className={`notification-item${item.read ? "" : " is-unread"}`}
          >
            <div className="notification-item-copy">
              {item.title && <h2>{item.title}</h2>}
              <p>{item.message}</p>
              <small>{new Date(item.timestamp).toLocaleString()}</small>
            </div>

            <div className="notification-item-actions">
              <button
                type="button"
                className="notification-item-open"
                onClick={() => openNotification(item)}
                aria-label={`Open ${item.title || "notification"}`}
              >
                Open
              </button>
              {!item.read && (
                <button
                  type="button"
                  onClick={() => markAsRead(item)}
                >
                  Mark as Read
                </button>
              )}
            </div>
          </div>
        ))
      )}
    </main>
  );
}

export default Notification;