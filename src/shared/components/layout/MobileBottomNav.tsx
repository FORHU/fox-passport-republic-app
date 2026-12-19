"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { appNavForUser, isNavActive } from "@/shared/lib/app-nav";
import { requestRepublicRefresh } from "@/shared/lib/republic-refresh";

/** The app's mobile nav — signed-in only, like the desktop app tabs. */
export default function MobileBottomNav() {
  const pathname = usePathname();
  const { user, isLoading } = useAuthStore();
  const isAuthenticated = !!user;

  const isActive = (href: string) => isNavActive(pathname, href);

  const [imgError, setImgError] = useState(false);

  // Signed-out visitors are on the landing side, which has no app nav.
  // Nothing while the store hydrates, so the bar never flashes for them.
  if (isLoading || !user) return null;

  const rawImg = user?.imgId;
  const avatarUrl = rawImg
    ? rawImg.startsWith("http://") || rawImg.startsWith("https://")
      ? rawImg
      : `https://fox-passport-republic-assets.s3.ap-southeast-1.amazonaws.com/${rawImg}`
    : null;
  const userInitial =
    user?.name?.charAt(0).toUpperCase() ??
    user?.email?.charAt(0).toUpperCase() ??
    "?";

  // Same places as the desktop header (appNavForUser); Republic is the raised
  // centre button, with two tabs either side.
  const nav = appNavForUser(user.id);
  const republic = nav.find((item) => item.href === "/republic")!;
  const sideTabs = nav.filter((item) => item !== republic);
  const tabs = sideTabs.slice(0, 2);
  const rightTabs = sideTabs.slice(2);
  // The last tab is the user's own space (their public passport), shown as
  // their avatar.
  const avatarHref = nav[nav.length - 1].href;

  const NavIcon = ({
    icon,
    label,
    active,
    isProfile = false,
  }: {
    icon: string;
    label: string;
    active: boolean;
    isProfile?: boolean;
  }) => (
    <div className="flex flex-col items-center justify-center gap-1 relative">
      {/* Active pill */}
      {active && (
        <span
          style={{
            position: "absolute",
            top: -10,
            left: "50%",
            transform: "translateX(-50%)",
            width: 20,
            height: 3,
            borderRadius: 999,
            background: "var(--accent-text)",
          }}
        />
      )}

      {isProfile && isAuthenticated ? (
        /* Avatar */
        <div
          style={{
            width: 26,
            height: 26,
            borderRadius: "50%",
            overflow: "hidden",
            border: active
              ? "2px solid var(--accent-text)"
              : "2px solid var(--nav-ink-muted)",
            background: "color-mix(in srgb, var(--color-white) 8%, transparent)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transition: "border-color 0.2s, box-shadow 0.2s",
          }}
        >
          {avatarUrl && !imgError ? (
            <img
              src={avatarUrl}
              alt=""
              onError={() => setImgError(true)}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          ) : (
            <span style={{ fontSize: 12, fontWeight: 700, color: "var(--accent-text)" }}>
              {userInitial}
            </span>
          )}
        </div>
      ) : (
        <span
          className="material-symbols-outlined"
          style={{
            fontSize: 22,
            color: active ? "var(--accent-text)" : "var(--nav-ink-muted)",
            fontVariationSettings: active ? "'FILL' 1" : "'FILL' 0",
            transition: "color 0.2s",
          }}
        >
          {icon}
        </span>
      )}

      <span
        style={{
          fontSize: 12,
          fontWeight: 700,
          color: active ? "var(--accent-text)" : "var(--nav-ink-muted)",
          transition: "color 0.2s",
          lineHeight: 1,
        }}
      >
        {label}
      </span>
    </div>
  );

  return (
    <nav
      aria-label="Main"
      className="lg:hidden fixed left-4 right-4 z-50 grid"
      style={{
        bottom: "max(1rem, env(safe-area-inset-bottom, 1rem))",
        height: 68,
        background: "var(--nav-glass)",
        backdropFilter: "blur(28px)",
        WebkitBackdropFilter: "blur(28px)",
        border: "1px solid color-mix(in srgb, var(--color-white) 8%, transparent)",
        borderRadius: 999,
        boxShadow: "var(--nav-shadow)",
        gridTemplateColumns: "repeat(5, 1fr)",
        alignItems: "center",
      }}
    >
      {/* Left tabs */}
      {tabs.map((tab) => {
        const active = isActive(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-label={tab.label}
            aria-current={active ? "page" : undefined}
            className="focus-ring rounded-full flex items-center justify-center h-full"
          >
            <NavIcon icon={tab.icon} label={tab.label} active={active} />
          </Link>
        );
      })}

      {/* Center Republic tab: the raised circle carries the icon; its label
          sits underneath like the other tabs, so it can be 12px (WUIX-05). */}
      <Link
        href={republic.href}
        aria-label={republic.label}
        aria-current={isActive(republic.href) ? "page" : undefined}
        // A fresh For You mix on every tap, also when already there (app#308).
        onClick={requestRepublicRefresh}
        className="focus-ring rounded-full flex flex-col items-center justify-center h-full"
        style={{ textDecoration: "none" }}
      >
        <span
          style={{
            width: 52,
            height: 52,
            borderRadius: 999,
            background: isActive(republic.href)
              ? "linear-gradient(135deg, var(--accent) 0%, var(--accent-hover) 100%)"
              : "linear-gradient(135deg, var(--surface-raised) 0%, var(--surface) 100%)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginTop: -26,
            boxShadow: isActive(republic.href)
              ? "0 0 0 4px var(--nav-glass), 0 0 0 6px color-mix(in srgb, var(--accent) 30%, transparent)"
              : "0 0 0 4px var(--nav-glass), 0 4px 16px rgb(0 0 0 / 0.25)",
            border: isActive(republic.href)
              ? "none"
              : "1px solid color-mix(in srgb, var(--color-white) 12%, transparent)",
            transition: "box-shadow 0.15s, background 0.15s",
          }}
        >
          <span
            aria-hidden
            className="material-symbols-outlined"
            style={{
              color: isActive(republic.href)
                ? "var(--accent-foreground)"
                : "var(--accent-text)",
              fontSize: 24,
              fontVariationSettings: "'FILL' 1, 'wght' 700",
            }}
          >
            {republic.icon}
          </span>
        </span>
        <span
          style={{
            fontSize: 12,
            fontWeight: 700,
            lineHeight: 1,
            marginTop: 4,
            color: isActive(republic.href)
              ? "var(--accent-text)"
              : "var(--nav-ink-muted)",
          }}
        >
          {republic.label}
        </span>
      </Link>

      {/* Right tabs */}
      {rightTabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-label={tab.label}
          aria-current={isActive(tab.href) ? "page" : undefined}
          className="focus-ring rounded-full flex items-center justify-center h-full"
        >
          <NavIcon
            icon={tab.icon}
            label={tab.label}
            active={isActive(tab.href)}
            isProfile={tab.href === avatarHref}
          />
        </Link>
      ))}
    </nav>
  );
}
