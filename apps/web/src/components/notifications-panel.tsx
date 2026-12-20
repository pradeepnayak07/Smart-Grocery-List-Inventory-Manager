"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Notification = {
  id: string;
  title: string;
  message: string;
  type: string;
  createdAt: string;
  readAt: string | null;
};

type Props = {
  notifications: Notification[];
  unreadCount: number;
};

export default function NotificationsPanel({
  notifications,
  unreadCount,
}: Props) {
  const router = useRouter();
  const [items, setItems] = useState(notifications);
  const [count, setCount] = useState(unreadCount);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState("");

  async function markAsRead(id: string) {
    if (loadingId || markingAll) return;

    setLoadingId(id);
    setError("");

    try {
      const response = await fetch(
        `/api/notifications/${encodeURIComponent(id)}/read`,
        { method: "PATCH" },
      );

      if (!response.ok) {
        throw new Error("Unable to mark notification as read.");
      }

      setItems((current) =>
        current.map((item) =>
          item.id === id
            ? { ...item, readAt: new Date().toISOString() }
            : item,
        ),
      );

      setCount((current) => Math.max(0, current - 1));
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong.",
      );
    } finally {
      setLoadingId(null);
    }
  }

  async function markAllAsRead() {
    if (markingAll || loadingId || count === 0) return;

    setMarkingAll(true);
    setError("");

    try {
      const response = await fetch("/api/notifications/read-all", {
        method: "PATCH",
      });

      if (!response.ok) {
        throw new Error("Unable to mark all notifications as read.");
      }

      const now = new Date().toISOString();

      setItems((current) =>
        current.map((item) => ({
          ...item,
          readAt: item.readAt ?? now,
        })),
      );

      setCount(0);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong.",
      );
    } finally {
      setMarkingAll(false);
    }
  }

  function relativeDate(value: string) {
    const date = new Date(value);
    const seconds = Math.max(
      0,
      Math.floor((Date.now() - date.getTime()) / 1000),
    );

    if (seconds < 60) return "Just now";
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;

    return date.toLocaleDateString();
  }

  return (
    <article className="panel activity-panel" id="notifications">
      <div className="panel-heading">
        <div>
          <h2>Recent notifications</h2>
          <p>{count} unread notification(s)</p>
        </div>

        {count > 0 && (
          <button
            type="button"
            className="notification-mark-all"
            onClick={markAllAsRead}
            disabled={markingAll || loadingId !== null}
          >
            {markingAll ? "Updating..." : "Mark all as read"}
          </button>
        )}
      </div>

      {error && (
        <p className="notification-error" role="alert">
          {error}
        </p>
      )}

      <div className="activity-list">
        {items.length === 0 ? (
          <p style={{ padding: 16 }}>No notifications yet.</p>
        ) : (
          items.map((notification) => {
            const unread = !notification.readAt;

            return (
              <div
                className={`activity-item${unread ? " notification-unread" : ""}`}
                key={notification.id}
              >
                <span className="activity-icon">
                  {notification.type === "EXPIRY" ? "⚠️" : "📦"}
                </span>

                <div className="notification-content">
                  <strong>{notification.title}</strong>
                  <small>{notification.message}</small>
                  {unread && <span className="notification-new">UNREAD</span>}
                </div>

                <div className="notification-controls">
                  <time>{relativeDate(notification.createdAt)}</time>

                  {unread && (
                    <button
                      type="button"
                      className="notification-read-button"
                      onClick={() => markAsRead(notification.id)}
                      disabled={loadingId !== null || markingAll}
                    >
                      {loadingId === notification.id
                        ? "Saving..."
                        : "Mark read"}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </article>
  );
}