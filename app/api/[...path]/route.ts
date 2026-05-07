import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

const WORKER_API_BASE_URL =
  process.env.NEXT_PUBLIC_WORKER_API_BASE_URL ||
  "https://vidscreener.niksh-hiremath.workers.dev";

function extractJwtFromCookie(setCookieHeader: string | null): string | null {
  if (!setCookieHeader) return null;
  const match = setCookieHeader.match(/token=([^;]+)/);
  return match ? match[1] : null;
}

async function buildResponse(res: Response, workerSetCookie: string | null) {
  const contentType = res.headers.get("Content-Type") || "application/json";
  const text = await res.text();
  const response = new NextResponse(text, {
    status: res.status,
    headers: { "Content-Type": contentType },
  });

  // Only touch the cookie if the Worker actually returned a Set-Cookie header
  if (workerSetCookie) {
    // Check if it's a logout (empty token) or a login (JWT value)
    const jwt = extractJwtFromCookie(workerSetCookie);
    if (jwt && jwt.length > 0) {
      // Login: set cookie with JWT
      response.headers.set(
        "Set-Cookie",
        `token=${jwt}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 7}`
      );
    } else if (workerSetCookie.includes("Max-Age=0") || workerSetCookie.includes("max-age=0")) {
      // Logout: forward the deletion cookie as-is
      // But strip SameSite=None and Secure since we're on HTTP localhost
      let deleteCookie = workerSetCookie
        .replace(/SameSite=None;/gi, "")
        .replace(/Secure;/gi, "")
        .replace(/;$/, "");
      response.headers.set("Set-Cookie", deleteCookie);
    }
  }

  return response;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path } = await params;
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  const searchParams = request.nextUrl.search;
  const url = `${WORKER_API_BASE_URL}/api/${path.join("/")}${searchParams}`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) {
    headers["Cookie"] = `token=${token}`;
  }

  try {
    const res = await fetch(url, { method: "GET", headers });
    const setCookie = res.headers.get("Set-Cookie");
    return await buildResponse(res, setCookie);
  } catch {
    return NextResponse.json({ error: "Proxy error" }, { status: 502 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path } = await params;
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  const contentType = request.headers.get("Content-Type") || "";
  const url = `${WORKER_API_BASE_URL}/api/${path.join("/")}`;

  const headers: Record<string, string> = {};
  if (token) {
    headers["Cookie"] = `token=${token}`;
  }

  // For FormData submissions (multipart/form-data), forward the request as-is
  if (contentType.includes("multipart/form-data") || contentType.includes("application/x-www-form-urlencoded")) {
    headers["Content-Type"] = contentType;
    const body = await request.arrayBuffer();
    try {
      const workerResponse = await fetch(url, {
        method: "POST",
        headers,
        body,
      });
      const setCookie = workerResponse.headers.get("Set-Cookie");
      return await buildResponse(workerResponse, setCookie);
    } catch {
      return NextResponse.json({ error: "Proxy error" }, { status: 502 });
    }
  }

  // For JSON requests, proceed as before
  headers["Content-Type"] = "application/json";
  const body = await request.text();

  try {
    const res = await fetch(url, { method: "POST", headers, body });
    const setCookie = res.headers.get("Set-Cookie");
    return await buildResponse(res, setCookie);
  } catch {
    return NextResponse.json({ error: "Proxy error" }, { status: 502 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path } = await params;
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  const body = await request.text();
  const url = `${WORKER_API_BASE_URL}/api/${path.join("/")}`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) {
    headers["Cookie"] = `token=${token}`;
  }

  try {
    const res = await fetch(url, { method: "PATCH", headers, body });
    const setCookie = res.headers.get("Set-Cookie");
    return await buildResponse(res, setCookie);
  } catch {
    return NextResponse.json({ error: "Proxy error" }, { status: 502 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path } = await params;
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  const searchParams = request.nextUrl.search;
  const url = `${WORKER_API_BASE_URL}/api/${path.join("/")}${searchParams}`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) {
    headers["Cookie"] = `token=${token}`;
  }

  try {
    const res = await fetch(url, { method: "DELETE", headers });
    const setCookie = res.headers.get("Set-Cookie");
    return await buildResponse(res, setCookie);
  } catch {
    return NextResponse.json({ error: "Proxy error" }, { status: 502 });
  }
}
