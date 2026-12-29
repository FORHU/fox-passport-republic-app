"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { useNotifications } from "../hooks/useNotifications";
import { Notification } from "../types";
import LandingHeader from "@/shared/components/layout/LandingHeader";
import { toast } from "sonner";
import { getNotificationLink } from "@/shared/lib/notificationLink";
import {
  CATEGORY_ICON,
  NOTIFICATION_TABS,
  TAB_LABEL,
  categoryOfType,
  inTab,
  type NotificationTab,
} from "../lib/notificationCategory";

const TYPE_META: Record<string, { icon: string; color: string; bg: string }> = {
  BOOKING_CONFIRMED: {
    icon: "check_circle",
    color: "text-green-300",
    bg: "bg-green-500/10",
  },
  BOOKING_CANCELLED: {
    icon: "event_busy",
    color: "text-red-300",
    bg: "bg-red-500/10",
  },
  // Booked-event repairs (api ADR 0010): a Supplier dropped out or clashes,
  // and the host's proposals to swap one or move the date.
  EVENT_CONFLICT: {
    icon: "warning",
    color: "text-orange-300",
    bg: "bg-orange-500/10",
  },
  SUPPLIER_DECLINED: {
    icon: "person_off",
    color: "text-red-300",
    bg: "bg-red-500/10",
  },
  BOOKING_HOST_DECLINED: {
    icon: "event_busy",
    color: "text-red-300",
    bg: "bg-red-500/10",
  },
  EVENT_EDIT_PROPOSED: {
    icon: "swap_horiz",
    color: "text-accent",
    bg: "bg-accent/10",
  },
  EVENT_RESCHEDULE_PROPOSED: {
    icon: "edit_calendar",
    color: "text-accent",
    bg: "bg-accent/10",
  },
  EVENT_EDIT_ACCEPTED: {
    icon: "check_circle",
    color: "text-green-300",
    bg: "bg-green-500/10",
  },
  EVENT_EDIT_DECLINED: {
    icon: "block",
    color: "text-red-300",
    bg: "bg-red-500/10",
  },
  EVENT_EDIT_REQUEST: {
    icon: "pending_actions",
    color: "text-yellow-300",
    bg: "bg-yellow-500/10",
  },
  EVENT_RESCHEDULE_REQUEST: {
    icon: "pending_actions",
    color: "text-yellow-300",
    bg: "bg-yellow-500/10",
  },
  EVENT_EDIT_BOOKED: {
    icon: "event_available",
    color: "text-green-300",
    bg: "bg-green-500/10",
  },
  EVENT_RESCHEDULED: {
    icon: "event_available",
    color: "text-green-300",
    bg: "bg-green-500/10",
  },
  role_request_approved: {
    icon: "verified",
    color: "text-green-300",
    bg: "bg-green-500/10",
  },
  role_request_rejected: {
    icon: "block",
    color: "text-red-300",
    bg: "bg-red-500/10",
  },
  follow_request: {
    icon: "person_add",
    color: "text-lime-300",
    bg: "bg-lime-500/10",
  },
  new_follower: {
    icon: "person_add",
    color: "text-lime-300",
    bg: "bg-lime-500/10",
  },
  follow_request_accepted: {
    icon: "how_to_reg",
    color: "text-green-300",
    bg: "bg-green-500/10",
  },
  message_request: {
    icon: "mark_chat_unread",
    color: "text-lime-300",
    bg: "bg-lime-500/10",
  },
  message_request_accepted: {
    icon: "forum",
    color: "text-green-300",
    bg: "bg-green-500/10",
  },
  "message:mention": {
    icon: "alternate_email",
    color: "text-lime-300",
    bg: "bg-lime-500/10",
  },
};

const fallbackMeta = {
  icon: "notifications",
  color: "text-accent",
  bg: "bg-accent/10",
};

/** A type with its own look keeps it; any other wears its kind's icon. */
function getMeta(type: string) {
  return (
    TYPE_META[type] ?? {
      ...fallbackMeta,
      icon: CATEGORY_ICON[categoryOfType(type)],
    }
  );
}

export default function NotificationListClient() {
  const router = useRouter();
  // `isLoading` is the saved login still being read: until it is done,
  // `isAuthenticated` is `false` for everyone, signed in or not.
  const { isAuthenticated, isLoading: authLoading } = useAuthStore();
  const { notifications, unreadCount, isLoading, markAsRead, markAllAsRead } =
    useNotifications();
  const [isInitial, setIsInitial] = useState(true);
  const [tab, setTab] = useState<NotificationTab>("all");

  // Each tab's unread count, and what the open tab shows.
  const unreadByTab = useMemo(() => {
    const counts = Object.fromEntries(
      NOTIFICATION_TABS.map((t) => [t, 0]),
    ) as Record<NotificationTab, number>;
    for (const n of notifications) {
      if (n.isRead) continue;
      counts.all += 1;
      counts[categoryOfType(n.type)] += 1;
    }
    return counts;
  }, [notifications]);
  const shown = useMemo(
    () => notifications.filter((n) => inTab(tab, categoryOfType(n.type))),
    [notifications, tab],
  );

  // Arrow keys move between tabs, as a tab list does.
  const onTabKeyDown = (e: React.KeyboardEvent) => {
    const i = NOTIFICATION_TABS.indexOf(tab);
    const next =
      e.key === "ArrowRight"
        ? NOTIFICATION_TABS[(i + 1) % NOTIFICATION_TABS.length]
        : e.key === "ArrowLeft"
          ? NOTIFICATION_TABS[
              (i - 1 + NOTIFICATION_TABS.length) % NOTIFICATION_TABS.length
            ]
          : null;
    if (!next) return;
    e.preventDefault();
    setTab(next);
    document.getElementById(`notif-tab-${next}`)?.focus();
  };

  // A signed-in person opening this page by link or refresh is "signed out"
  // for a moment while the saved login loads (app#506): only send someone
  // away once that is settled.
  useEffect(() => {
    if (!authLoading && isAuthenticated === false) router.replace("/");
  }, [authLoading, isAuthenticated, router]);

  useEffect(() => {
    const t = setTimeout(() => setIsInitial(false), 300);
    return () => clearTimeout(t);
  }, []);

  const handleItemClick = (n: Notification) => {
    if (!n.isRead) markAsRead(n.id);
    const { href, notice } = getNotificationLink(n);
    if (notice) {
      toast.info(notice);
      return;
    }
    if (href) router.push(href);
  };

  if (isInitial || isLoading || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <span className="h-10 w-10 rounded-full border-2 border-white/20 border-t-accent animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <LandingHeader />

      <main className="grow pt-20 sm:pt-32 pb-28 sm:pb-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="mb-6 sm:mb-8">
            <div className="hidden sm:flex items-center gap-2 text-sm text-text-muted mb-4">
              <Link href="/" className="hover:text-white transition-colors">
                Home
              </Link>
              <span className="material-symbols-outlined text-[14px]">
                chevron_right
              </span>
              <span className="text-accent font-semibold">Notifications</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <h1 className="text-3xl sm:text-4xl md:text-5xl font-display font-bold text-white">
                  Notifications
                </h1>
                {unreadCount > 0 && (
                  <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-accent px-2 text-xs font-bold text-black">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  onClick={() => markAllAsRead()}
                  className="px-4 py-2 rounded-xl bg-white/5 text-white/70 font-bold text-xs hover:bg-white/10 hover:text-white transition-all whitespace-nowrap"
                >
                  Mark all read
                </button>
              )}
            </div>
          </div>

          {notifications.length > 0 && (
            <div
              role="tablist"
              aria-label="Notification types"
              onKeyDown={onTabKeyDown}
              className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:gap-1.5 sm:px-0"
            >
              {NOTIFICATION_TABS.map((t) => {
                const active = t === tab;
                const unread = unreadByTab[t];
                return (
                  <button
                    key={t}
                    id={`notif-tab-${t}`}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    aria-controls="notif-panel"
                    tabIndex={active ? 0 : -1}
                    onClick={() => setTab(t)}
                    className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm sm:px-2.5 font-bold transition-colors ${
                      active
                        ? "bg-accent text-accent-foreground"
                        : "bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {TAB_LABEL[t]}
                    {unread > 0 && (
                      <span
                        aria-label={`${unread} unread`}
                        className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${
                          active
                            ? "bg-black/20 text-accent-foreground"
                            : "bg-accent text-accent-foreground"
                        }`}
                      >
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {notifications.length > 0 && shown.length === 0 ? (
            <div
              role="tabpanel"
              id="notif-panel"
              aria-labelledby={`notif-tab-${tab}`}
              className="py-16 text-center"
            >
              <span className="material-symbols-outlined mb-3 text-5xl text-white/20">
                {tab === "all" ? "notifications_off" : CATEGORY_ICON[tab]}
              </span>
              <p className="text-text-muted">
                Nothing in {TAB_LABEL[tab].toLowerCase()} yet.
              </p>
            </div>
          ) : notifications.length === 0 ? (
            <div className="text-center py-20">
              <span className="material-symbols-outlined text-white/20 text-6xl mb-4">
                notifications_off
              </span>
              <h3 className="text-xl font-bold text-white mb-2">
                No notifications yet
              </h3>
              <p className="text-text-muted mb-6">
                You&apos;ll see booking updates and other activity here.
              </p>
              <Link
                href="/"
                className="inline-block px-8 py-4 rounded-xl bg-accent text-black font-bold transition-all"
              >
                Browse Events
              </Link>
            </div>
          ) : (
            <div
              role="tabpanel"
              id="notif-panel"
              aria-labelledby={`notif-tab-${tab}`}
            >
              <ul className="grid gap-3">
                {shown.map((n) => {
                  const meta = getMeta(n.type);
                  const { href: link, notice } = getNotificationLink(n);
                  return (
                    <li
                      key={n.id}
                      className={`group relative flex items-start gap-4 rounded-2xl border border-white/5 p-5 transition-all ${
                        n.isRead
                          ? "bg-white/2 hover:bg-white/4"
                          : "bg-white/5 hover:bg-white/[0.07] border-l-2 border-l-accent"
                      } ${link || notice ? "cursor-pointer" : ""}`}
                    >
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${meta.bg}`}
                      >
                        <span
                          className={`material-symbols-outlined text-[22px] ${meta.color}`}
                        >
                          {meta.icon}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <p className="font-display font-bold text-white text-sm md:text-base">
                            <button
                              type="button"
                              onClick={() => handleItemClick(n)}
                              className="text-left focus-visible:outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-accent after:rounded-2xl"
                            >
                              {n.title}
                            </button>
                          </p>
                          {!n.isRead && (
                            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent" />
                          )}
                        </div>
                        {n.message && (
                          <p className="text-sm text-text-muted mt-1 whitespace-pre-line leading-relaxed">
                            {n.message}
                          </p>
                        )}
                        <p className="text-[11px] text-white/30 mt-2">
                          {new Date(n.createdAt).toLocaleString()}
                        </p>
                      </div>
                      {link && (
                        <span className="material-symbols-outlined text-white/30 text-[18px] self-center group-hover:text-accent transition-colors">
                          chevron_right
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
