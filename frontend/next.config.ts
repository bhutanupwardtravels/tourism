import type { NextConfig } from "next";

// Content-Security-Policy, trialled in Report-Only mode (T07.4): browsers
// report what it would block, to /api/csp-report, and block nothing. Once the
// reports are clean, rename the header to Content-Security-Policy to enforce.
// 'unsafe-inline' for scripts is needed because Next.js inlines its own
// bootstrap scripts and the site is statically rendered (per-request nonces
// would make every page dynamic); the policy still pins every outside host.
const CSP_REPORT_ONLY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://va.vercel-scripts.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.supabase.co https://images.unsplash.com https://plus.unsplash.com https://i.ibb.co https://loremflickr.com",
  "font-src 'self' data:",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://challenges.cloudflare.com https://va.vercel-scripts.com https://vitals.vercel-insights.com",
  "media-src 'self'",
  "frame-src https://challenges.cloudflare.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // frame-ancestors is left out: browsers ignore it in a report-only policy,
  // and the enforced header below already sets it.
  "report-uri /api/csp-report",
].join("; ");

const nextConfig: NextConfig = {
  // Don't advertise the framework version in responses.
  poweredByHeader: false,
  // The Docker image (frontend/Dockerfile) sets NEXT_OUTPUT=standalone to get
  // a self-contained server.js. Vercel builds are left as they are.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  transpilePackages: [
    "d3",
    "d3-array",
    "d3-axis",
    "d3-brush",
    "d3-chord",
    "d3-color",
    "d3-contour",
    "d3-delaunay",
    "d3-dispatch",
    "d3-drag",
    "d3-dsv",
    "d3-ease",
    "d3-fetch",
    "d3-force",
    "d3-format",
    "d3-geo",
    "d3-hierarchy",
    "d3-interpolate",
    "d3-path",
    "d3-polygon",
    "d3-quadtree",
    "d3-random",
    "d3-scale",
    "d3-scale-chromatic",
    "d3-selection",
    "d3-shape",
    "d3-time",
    "d3-time-format",
    "d3-timer",
    "d3-transition",
    "d3-zoom",
  ],
  images: {
    // Transformed images are cached at the edge for 1 year.
    // Each unique (src × width × format) combination counts as one
    // Vercel Image Optimization transformation — cached results are free.
    minimumCacheTTL: 31536000,

    // Fewer breakpoints = fewer unique transformations per image.
    // These cover mobile, tablet, desktop, and retina desktop.
    deviceSizes: [640, 960, 1280, 1920],
    imageSizes: [64, 128, 256, 384],

    // Serve webp only — uploads are already webp from our sharp pipeline,
    // so avif re-encoding is wasted CPU and an extra transformation slot.
    formats: ["image/webp"],

    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.supabase.co",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "loremflickr.com",
      },
      {
        protocol: "https",
        hostname: "plus.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "i.ibb.co",
      },
      {
        protocol: "http",
        hostname: "localhost",
      },
    ],
  },
  // Long Cache-Control for static public assets so Vercel CDN serves them
  // without hitting the origin on repeat visits, cutting Fast Origin Transfer.
  async headers() {
    return [
      // Baseline security headers on every response (T07.4). Vercel already
      // adds HSTS. The full Content-Security-Policy runs in Report-Only mode
      // for now (see CSP_REPORT_ONLY above).
      {
        source: "/:path*",
        headers: [
          // Nothing should frame the site: stops clickjacking of the admin and forms.
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Other sites see only the origin, never enquiry or admin paths.
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // The site uses none of these device features.
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
          // Production only: the dev server needs eval and websockets for hot reload.
          ...(process.env.NODE_ENV === "production"
            ? [{ key: "Content-Security-Policy-Report-Only", value: CSP_REPORT_ONLY }]
            : []),
        ],
      },
      {
        source: "/videos/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        source: "/images/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
    ];
  },

  experimental: {
    serverActions: {
      bodySizeLimit: "20mb",
    },
  },
};

export default nextConfig;
