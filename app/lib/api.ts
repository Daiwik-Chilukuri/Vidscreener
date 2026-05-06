// Client-side: use relative /api/... paths (rewrites handle proxying)
// Server-side: NEXT_PUBLIC_WORKER_API_BASE_URL || localhost
const WORKER_API_BASE_URL = "/api";

export { WORKER_API_BASE_URL };
