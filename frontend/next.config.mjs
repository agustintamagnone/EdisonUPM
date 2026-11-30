// Backend URL (e.g. http://localhost:8080). Read when the app is built, so changing it needs a rebuild.
const apiBaseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080').replace(/\/+$/, '');

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  // The browser always calls /api/... on the frontend's own origin and Next.js forwards it to the backend.
  // Frontend and backend then look like one site to the browser, so the session cookie (SameSite=Lax)
  // and the CSRF token work even when they are deployed on different domains.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiBaseUrl}/api/:path*` }];
  },
};

export default nextConfig;
