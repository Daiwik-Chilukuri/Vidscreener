import { cookies } from "next/headers";

const WORKER_API_BASE_URL =
  process.env.NEXT_PUBLIC_WORKER_API_BASE_URL ||
  "https://vidscreener.niksh-hiremath.workers.dev";

export type DashboardUser = {
  id: number;
  email: string;
  name: string;
  role: string;
  organizationId: number | null;
};

export type DashboardOrganization = {
  id: number;
  name: string;
  createdBy: number;
} | null;

type DashboardContextResponse = {
  user?: DashboardUser;
  organization?: DashboardOrganization;
  isSuperAdmin?: boolean;
};

export async function getDashboardContext() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  const headers: Record<string, string> = {};
  if (token) headers.Cookie = `token=${token}`;

  const res = await fetch(`${WORKER_API_BASE_URL}/api/user/profile`, {
    method: "GET",
    headers,
    cache: "no-store",
  });

  if (!res.ok) {
    return { user: null, organization: null, isSuperAdmin: false };
  }

  const data = (await res.json()) as DashboardContextResponse;
  return {
    user: (data.user || null) as DashboardUser | null,
    organization: (data.organization || null) as DashboardOrganization,
    isSuperAdmin: Boolean(data.isSuperAdmin),
  };
}
