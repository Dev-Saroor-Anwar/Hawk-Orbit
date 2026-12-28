import type { NextConfig } from "next";

/** What pages may load and where they may be shown, so a script or frame slipped into a page
 *  can do little. Next.js puts small scripts into every page, hence 'unsafe-inline'. */
function contentSecurityPolicy(): string {
  const api = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
  // Empty when the website forwards API requests itself ("/api").
  const apiOrigin = api.startsWith("http") ? new URL(api).origin : "";
  const rules: Record<string, string> = {
    "default-src": "'self'",
    "script-src": "'self' 'unsafe-inline' https://*.razorpay.com",
    "style-src": "'self' 'unsafe-inline'",
    "font-src": "'self' data:",
    // Photos and lecture links can live in any bucket or on any site.
    "img-src": `'self' data: blob: https: ${apiOrigin}`,
    "media-src": `'self' blob: https: ${apiOrigin}`,
    // data: and blob: are for turning a certificate into a PDF.
    "connect-src": `'self' data: blob: https://*.razorpay.com ${apiOrigin}`,
    "frame-src": "https://www.youtube-nocookie.com https://player.vimeo.com https://drive.google.com https://*.razorpay.com",
    "worker-src": "'self' blob:",
    "form-action": "'self' https://*.razorpay.com",
    "frame-ancestors": "'none'",
    "base-uri": "'self'",
    "object-src": "'none'",
  };
  return Object.entries(rules)
    .map(([name, value]) => `${name} ${value.trim()}`)
    .join("; ");
}

const securityHeaders = [
  // The development server needs eval and a web socket, which this would block.
  ...(process.env.NODE_ENV === "production" ? [{ key: "Content-Security-Policy", value: contentSecurityPolicy() }] : []),
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async redirects() {
    return [
      // Programmes now live on the Our Work page.
      { source: "/programmes", destination: "/our-work#programmes", permanent: true },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
