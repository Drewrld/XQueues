import React from "react";

const COLORS = {
  pending: { background: "#fef3c7", color: "#92400e" },
  guidance_approved: { background: "#dbeafe", color: "#1e40af" },
  approved: { background: "#d1fae5", color: "#065f46" },
  rejected: { background: "#fee2e2", color: "#991b1b" },
  teacher_received: { background: "#d1fae5", color: "#065f46" },
};

export default function StatusBadge({ status = "pending", compact = false }) {
  const style = COLORS[status] || { background: "#f3f4f6", color: "#374151" };

  return (
    <span
      style={{
        ...style,
        padding: compact ? "3px 8px" : "4px 10px",
        borderRadius: "999px",
        fontSize: compact ? "0.68rem" : "0.75rem",
        lineHeight: 1.2,
        fontWeight: 600,
        textTransform: "uppercase",
        display: "inline-block",
        width: "fit-content",
        whiteSpace: "nowrap",
      }}
    >
      {String(status).replace("_", " ")}
    </span>
  );
}