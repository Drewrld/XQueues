
import React, { useEffect, useState } from "react";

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
  const [notifications, setNotifications] = useState([]);

  const loadNotifications = () => {
    const saved = JSON.parse(
      localStorage.getItem("notifications") || "[]"
    );

    setNotifications(saved);
  };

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
  }, []);

  const markAsRead = (id) => {
    const updated = notifications.map((item) =>
      item.id === id
        ? { ...item, read: true }
        : item
    );

    localStorage.setItem(
      "notifications",
      JSON.stringify(updated)
    );

    setNotifications(updated);
  };

  return (
    <div className="notification-container">
      <h2>Notifications</h2>

      {notifications.length === 0 ? (
        <p>No notifications available.</p>
      ) : (
        notifications.map((item) => (
          <div
            key={item.id}
            className="notification-item"
            style={{
              padding: "12px",
              marginBottom: "10px",
              border: "1px solid #ddd",
              borderRadius: "8px",
              background: item.read ? "#f5f5f5" : "#fff"
            }}
          >
            <p>{item.message}</p>

            <small>
                {new Date(item.timestamp).toLocaleString("en-PH", {
                dateStyle: "medium",
                timeStyle: "short"
              })}
            </small>

            {!item.read && (
              <button
                onClick={() => markAsRead(item.id)}
              >
                Mark as Read
              </button>
            )}
          </div>
        ))
      )}
    </div>
  );
}

export default Notification;
