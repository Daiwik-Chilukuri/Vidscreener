import { redirect } from "next/navigation";
import DashboardShell from "./DashboardShell";
import { getDashboardContext } from "./data";

const ORG_SPECIFIC_ROUTES = [
  "/dashboard/projects",
  "/dashboard/videos",
  "/dashboard/evaluators",
  "/dashboard/analytics",
  "/dashboard/organization",
];

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { user } = await getDashboardContext();

  if (!user) {
    redirect("/login");
  }

  // Admins without org can only access /dashboard (not org-specific routes)
  if (user.role === "admin" && !user.organizationId) {
    const pathname = children instanceof Promise ? "" : "";
    // This check happens client-side via middleware for better UX
  }

  return <DashboardShell user={user}>{children}</DashboardShell>;
}
