import "server-only";

import type { RowDataPacket } from "mysql2/promise";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

type ActiveUserRow = RowDataPacket & {
  display_name: string;
  email: string;
  is_active: number | boolean;
  role_name: string;
  can_access_applications: number | boolean;
  can_access_logs: number | boolean;
  can_access_users: number | boolean;
};

export type WorkspacePage = "applications" | "logs" | "users";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function getActiveSession() {
  const session = await getSession();
  if (!session) return null;

  const [rows] = await getDb().execute<ActiveUserRow[]>(
    "SELECT display_name, email, is_active, role_name, can_access_applications, can_access_logs, can_access_users FROM users WHERE id = ? LIMIT 1",
    [session.id],
  );
  const activeUser = rows[0];
  if (!activeUser || !Boolean(activeUser.is_active)) return null;
  return {
    id: session.id,
    name: activeUser.display_name,
    email: activeUser.email,
    roleName: activeUser.role_name,
    canAccessApplications: Boolean(activeUser.can_access_applications),
    canAccessLogs: Boolean(activeUser.can_access_logs),
    canAccessUsers: Boolean(activeUser.can_access_users),
  };
}

export async function requireUser() {
  const user = await getActiveSession();
  if (!user) throw new ApiError("Please sign in to continue.", 401);
  return user;
}

export async function requirePageAccess(page: WorkspacePage) {
  const user = await requireUser();
  const access = canAccessPage(user, page);
  if (!access) {
    throw new ApiError(
      page === "users"
        ? "User management access is required."
        : `${page === "applications" ? "Application" : "Log Viewer"} access is required.`,
      403,
    );
  }
  return user;
}

export async function requireAnyPageAccess(pages: WorkspacePage[]) {
  const user = await requireUser();
  if (!pages.some((page) => canAccessPage(user, page))) {
    throw new ApiError("Page access is required.", 403);
  }
  return user;
}

function canAccessPage(
  user: Awaited<ReturnType<typeof getActiveSession>>,
  page: WorkspacePage,
) {
  if (!user) return false;
  if (page === "applications") return user.canAccessApplications;
  if (page === "logs") return user.canAccessLogs;
  return user.canAccessUsers;
}

export function validateRole(input: Record<string, unknown>) {
  const {
    roleName,
    canAccessApplications,
    canAccessLogs,
    canAccessUsers,
  } = input;
  if (
    typeof roleName !== "string" ||
    roleName.trim().length === 0 ||
    roleName.trim().length > 120
  ) {
    throw new ApiError("Role name must be between 1 and 120 characters.", 400);
  }
  if (
    typeof canAccessApplications !== "boolean" ||
    typeof canAccessLogs !== "boolean" ||
    typeof canAccessUsers !== "boolean"
  ) {
    throw new ApiError("Choose which pages this role can access.", 400);
  }
  if (!canAccessApplications && !canAccessLogs && !canAccessUsers) {
    throw new ApiError("A role must have access to at least one page.", 400);
  }
  return {
    roleName: roleName.trim(),
    canAccessApplications,
    canAccessLogs,
    canAccessUsers,
  };
}

export function validateUserIdentity(input: Record<string, unknown>) {
  if (
    typeof input.name !== "string" ||
    input.name.trim().length === 0 ||
    input.name.trim().length > 120
  ) {
    throw new ApiError("Name must be between 1 and 120 characters.", 400);
  }
  if (
    typeof input.email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())
  ) {
    throw new ApiError("Enter a valid email address.", 400);
  }
  return {
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
  };
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError("Request body must be valid JSON.", 400);
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function errorResponse(error: unknown): Response {
  if (error instanceof ApiError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ER_DUP_ENTRY"
  ) {
    return Response.json(
      { error: "That email or application name is already in use." },
      { status: 409 },
    );
  }

  console.error("API request failed:", error);
  return Response.json(
    { error: "The request could not be completed. Check the server logs." },
    { status: 500 },
  );
}
