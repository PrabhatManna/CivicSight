import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Check } from "lucide-react";
import { fetchNotifications, markNotificationRead } from "../api/client";
import type { NotificationRecord } from "../types/issue";
import { useAuth } from "../context/AuthContext";

export function NotificationBell() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationRecord[]>([]);

  const load = useCallback(async () => {
    if (!user) {
      setItems([]);
      return;
    }
    try {
      const data = await fetchNotifications();
      setItems(data);
    } catch {
      // silent refresh error
    }
  }, [user]);

  useEffect(() => {
    void load();
    if (!user) return;
    const timer = window.setInterval(() => void load(), 30000);
    return () => window.clearInterval(timer);
  }, [load, user]);

  if (!user) return null;

  const unreadCount = items.filter((i) => !i.read).length;

  const handleMarkRead = async (id: string) => {
    try {
      const updated = await markNotificationRead(id);
      setItems((prev) => prev.map((n) => (n.notificationId === id ? updated : n)));
    } catch {
      // ignore
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) void load();
        }}
        aria-label="Notifications"
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#101F33] text-[#C7D4E2] transition-colors hover:border-[#14D8C5]/45 hover:text-[#F5F7FA]"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#EF5350] px-1 font-mono text-[9px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-xl border border-white/[0.12] bg-[#0B192B]/98 shadow-2xl backdrop-blur-xl z-50">
          <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-2.5">
            <span className="text-xs font-bold text-[#F5F7FA]">Notifications</span>
            <span className="font-mono text-[10px] text-[#9BAEC2]">{unreadCount} unread</span>
          </div>
          <div className="max-h-72 overflow-y-auto divide-y divide-white/[0.06]">
            {items.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-[#6E849C]">
                No notifications yet.
              </div>
            ) : (
              items.map((n) => (
                <div
                  key={n.notificationId}
                  className={`flex items-start justify-between gap-2 px-4 py-3 text-xs ${
                    n.read ? "opacity-65" : "bg-[#14D8C5]/[0.05]"
                  }`}
                >
                  <div className="space-y-1">
                    <Link
                      to={user.role === "authority" ? `/issues/${n.complaintId}` : `/track?id=${n.complaintId}`}
                      onClick={() => {
                        setOpen(false);
                        if (!n.read) void handleMarkRead(n.notificationId);
                      }}
                      className="block leading-snug text-[#F5F7FA] hover:text-[#14D8C5]"
                    >
                      {n.message}
                    </Link>
                    <div className="font-mono text-[10px] text-[#6E849C]">
                      {new Date(n.createdAt).toLocaleString()}
                    </div>
                  </div>
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => void handleMarkRead(n.notificationId)}
                      aria-label="Mark notification read"
                      className="rounded p-1 text-[#14D8C5] hover:bg-white/10"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
