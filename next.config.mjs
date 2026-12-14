/** @type {import('next').NextConfig} */
const isWindows = process.platform === "win32";

// Derive the API origin from NEXT_PUBLIC_API_URL (.env) — no hardcoded fallback.
// If the variable is missing the URL constructor will throw and the build will
// surface the misconfiguration immediately rather than silently using a wrong host.
const apiOrigin = (() => {
  const raw = process.env.NEXT_PUBLIC_API_URL;
  if (!raw) throw new Error("NEXT_PUBLIC_API_URL is not set in .env");
  const { protocol, hostname, port } = new URL(raw);
  return `${protocol}//${hostname}${port ? `:${port}` : ""}`;
})();

// Where the static brand/marketing images live (S3 + CDN, or MinIO in dev).
// Optional: unset, the app serves them from public/ as before.
const assetsUrl = (() => {
  const raw = process.env.NEXT_PUBLIC_ASSETS_URL;
  if (!raw) return null;
  const { protocol, hostname, port } = new URL(raw);
  return {
    origin: `${protocol}//${hostname}${port ? `:${port}` : ""}`,
    pattern: {
      protocol: protocol.replace(":", ""),
      hostname,
      ...(port ? { port } : {}),
    },
  };
})();

const nextConfig = {
  turbopack: {},
  ...(isWindows ? {} : { output: "standalone" }),
  reactStrictMode: false,
  allowedDevOrigins: ["192.168.1.34", "192.168.1.59"],

  // Keep a visited dynamic page's server payload in the client router cache
  // for 30s (Next 15+ defaults this to 0, i.e. every revisit re-renders on
  // the server — nearly every page here is `force-dynamic`). Matches React
  // Query's 30s staleTime in QueryProvider, so hopping back to a page you
  // just left is instant on both layers. `router.refresh()` still bypasses it.
  poweredByHeader: false,
  experimental: {
    agentUpgrade: "security",
    staleTimes: {
      dynamic: 30,
    },
  },

  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "plus.unsplash.com" },
      { protocol: "https", hostname: "picsum.photos" },
      { protocol: "https", hostname: "i.pravatar.cc" },
      { protocol: "https", hostname: "ui-avatars.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "d1bdogktone6hj.cloudfront.net" },
      { protocol: "https", hostname: "*.cloudfront.net" },
      { protocol: "https", hostname: "*.s3.amazonaws.com" },
      { protocol: "https", hostname: "*.s3.*.amazonaws.com" },
      { protocol: "https", hostname: "s3.amazonaws.com" },
      ...(assetsUrl ? [assetsUrl.pattern] : []),
    ],
    unoptimized: process.env.NODE_ENV === "development",
  },

  async redirects() {
    return [
      // Gear, Talent and Performer Foxer were folded into Provider.
      ...["gear", "talent", "performer"].map((slug) => ({
        source: `/earn/${slug}`,
        destination: "/earn/provider",
        permanent: true,
      })),
      { source: "/host", destination: "/creator-dashboard", permanent: true },
      {
        source: "/host/apply",
        destination: "/creator-dashboard/apply",
        permanent: true,
      },
      {
        source: "/host/calendar",
        destination: "/creator-dashboard/calendar",
        permanent: true,
      },
      // The citizen Calendar page is gone (api#418): bookings live on
      // /booking. Not permanent, so browsers don't cache it.
      { source: "/calendar", destination: "/booking", permanent: false },
      {
        source: "/host/events",
        destination: "/creator-dashboard/events",
        permanent: true,
      },
      {
        source: "/host/events/:id/edit",
        destination: "/creator-dashboard/events/:id/edit",
        permanent: true,
      },
      {
        source: "/host/assets",
        destination: "/creator-dashboard/assets",
        permanent: true,
      },
      {
        source: "/host/assets/:id/edit",
        destination: "/creator-dashboard/assets/:id/edit",
        permanent: true,
      },
      {
        source: "/host/services",
        destination: "/creator-dashboard/services",
        permanent: true,
      },
      {
        source: "/host/services/:id/edit",
        destination: "/creator-dashboard/services/:id/edit",
        permanent: true,
      },
      {
        source: "/host/venues",
        destination: "/creator-dashboard/venues",
        permanent: true,
      },
      {
        source: "/host/venues/:id/edit",
        destination: "/creator-dashboard/venues/:id/edit",
        permanent: true,
      },
      {
        source: "/host/stripe-dashboard",
        destination: "/creator-dashboard/stripe-dashboard",
        permanent: true,
      },
      {
        source: "/host/stripe-onboard",
        destination: "/creator-dashboard/stripe-onboard",
        permanent: true,
      },
      {
        source: "/host/bookings/:id",
        destination: "/booking/:id",
        permanent: true,
      },
      // Notifications once linked here (app#383); the booking page is `/booking/:id`.
      {
        source: "/bookings/:id",
        destination: "/booking/:id",
        permanent: true,
      },
      {
        source: "/mayor",
        destination: "/creator-dashboard/venues",
        permanent: true,
      },
      {
        source: "/mayor/apply",
        destination: "/venue-foxer/apply",
        permanent: true,
      },
      {
        source: "/mayor/create-venue",
        destination: "/venue-foxer/create-venue",
        permanent: true,
      },
      {
        source: "/user/rewards",
        destination: "/passport/rewards",
        permanent: true,
      },
      { source: "/rewards", destination: "/passport/rewards", permanent: true },
      { source: "/passport", destination: "/user/passport", permanent: true },
      {
        source: "/user/achievements",
        destination: "/passport/achievements",
        permanent: true,
      },
      {
        source: "/achievements",
        destination: "/passport/achievements",
        permanent: true,
      },
      {
        source: "/user/leaderboard",
        destination: "/passport/leaderboard",
        permanent: true,
      },
      {
        source: "/leaderboard",
        destination: "/passport/leaderboard",
        permanent: true,
      },
    ];
  },

  async headers() {
    const stripeCSP = [
      {
        key: "Content-Security-Policy",
        value: [
          "default-src 'self'",
          "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.stripe.com https://*.stripe.network",
          "style-src 'self' 'unsafe-inline' https://*.stripe.com",
          "frame-src https://*.stripe.com https://*.stripe.network",
          `connect-src 'self' https://*.stripe.com https://*.stripe.network ${apiOrigin}`,
          `img-src 'self' data: https://*.stripe.com${assetsUrl ? ` ${assetsUrl.origin}` : ""}`,
        ].join("; "),
      },
    ];
    // Baseline hardening on every page (web#554), matching what the API's
    // Helmet sends. SAMEORIGIN, not DENY: the admin document preview frames
    // same-origin files.
    const baseline = [
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
      { key: "Strict-Transport-Security", value: "max-age=31536000" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    ];
    return [
      { source: "/:path*", headers: baseline },
      { source: "/creator-dashboard/stripe-dashboard", headers: stripeCSP },
      { source: "/creator-dashboard/stripe-onboard", headers: stripeCSP },
    ];
  },

  webpack: (config) => {
    config.externals.push({
      cesium: "Cesium",
    });
    return config;
  },
};

export default nextConfig;
