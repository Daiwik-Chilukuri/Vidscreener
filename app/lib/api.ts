// Client-side: use relative paths (rewrites handle proxying to worker)
// Server-side: use absolute URL via NEXT_PUBLIC_WORKER_API_BASE_URL
const WORKER_API_BASE_URL =
  typeof window !== "undefined"
    ? "" // use relative paths like /api/auth/login directly
    : (process.env.NEXT_PUBLIC_WORKER_API_BASE_URL ||
        process.env.WORKER_API_BASE_URL ||
        "http://localhost:8788");

export { WORKER_API_BASE_URL };
