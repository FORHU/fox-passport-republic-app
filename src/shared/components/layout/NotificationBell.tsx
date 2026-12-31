"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Bell, ChevronDown } from "lucide-react";
import { useNotifications } from "@/shared/hooks/useNotifications";
import type { Notification } from "@/shared/types/notification";
import { toast } from "sonner";
import { getNotificationLink } from "@/shared/lib/notificationLink";

export default function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const { notifications, unreadCount, isLoading, markAsRead, markAllAsRead } =
    useNotifications();

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleItemClick = (n: Notification) => {
    if (!n.isRead) markAsRead(n.id);

    const { href, notice } = getNotificationLink(n);
    if (notice) {
      toast.info(notice);
      return;
    }
    if (href) {
      setIsOpen(false);
      router.push(href);
      return;
    }

    setExpandedId((prev) => (prev === n.id ? null : n.id));
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        aria-label={
          unreadCount > 0
            ? `Notifications, ${unreadCount} unread`
            : "Notifications"
        }
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="relative hidden sm:flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-white hover:bg-white hover:text-black transition-all"
      >
        <Bell size={18} aria-hidden />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-black">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-80 max-h-96 overflow-y-auto hide-scrollbar rounded-2xl border border-white/10 bg-surface shadow-2xl z-50 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
            <h3 className="text-sm font-bold text-white">Notifications</h3>
            {unreadCount > 0 && (
              <button
                onClick={() => markAllAsRead()}
                className="text-xs font-medium text-accent hover:underline"
              >
                Mark all as read
              </button>
            )}
          </div>

          {isLoading ? (
            <div className="px-4 py-8 text-center text-sm text-white/30">
              Loading…
            </div>
          ) : notifications.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-white/30">
              No notifications yet
            </div>
          ) : (
            <ul className="divide-y divide-white/5">
              {notifications.map((n) => {
                const isExpanded = expandedId === n.id;
                const isRejected = n.type === "role_request_rejected";
                const isAccepted = n.type === "role_request_approved";

                return (
                  <li
                    key={n.id}
                    className={`relative px-4 py-3 cursor-pointer hover:bg-white/5 transition-all duration-200 ${
                      !n.isRead ? "bg-white/3" : ""
                    } ${isExpanded ? "bg-accent/5 ring-1 ring-inset ring-accent/40" : ""}`}
                  >
                    <div className="flex items-start gap-2">
                      {!n.isRead && (
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-accent shrink-0" />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-bold text-white truncate">
                            <button
                              type="button"
                              aria-expanded={isExpanded}
                              onClick={() => handleItemClick(n)}
                              className="block w-full truncate text-left focus-visible:outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-accent"
                            >
                              {n.title}
                            </button>
                          </p>
                          <ChevronDown
                            size={14}
                            className={`text-white/40 shrink-0 mt-0.5 transition-transform duration-200 ${
                              isExpanded ? "rotate-180 text-accent" : ""
                            }`}
                          />
                        </div>

                        <p className="text-xs text-white/50 mt-0.5 line-clamp-2">
                          {n.message}
                        </p>

                        {isExpanded && (
                          <p
                            className={`text-xs mt-2 p-3 rounded-lg border whitespace-pre-line leading-relaxed ${
                              isRejected
                                ? "bg-red-500/10 border-red-500/20 text-red-300"
                                : isAccepted
                                  ? "bg-green-500/10 border-green-500/20 text-green-300"
                                  : "text-white/60"
                            }`}
                          >
                            {n.message}
                          </p>
                        )}

                        <p className="text-[10px] text-white/30 mt-1.5">
                          {new Date(n.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {notifications.length > 0 && (
            <div className="border-t border-white/5 px-4 py-3">
              <Link
                href="/notifications"
                className="flex items-center justify-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                View all notifications
                <ChevronDown size={12} className="-rotate-90" />
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
