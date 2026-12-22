import type { RowDataPacket } from "mysql2/promise";
import { NextResponse } from "next/server";
import { ApiError, errorResponse, isRecord, readJson } from "@/lib/api";
import {
  createSessionToken,
  SESSION_COOKIE,
  sessionCookieOptions,
  verifyPassword,
} from "@/lib/auth";
import { getDb } from "@/lib/db";

type UserRow = RowDataPacket & {
  id: number;
  display_name: string;
  email: string;
  password_hash: string;
  is_active: number | boolean;
  role_name: string;
  can_access_applications: number | boolean;
  can_access_logs: number | boolean;
  can_access_users: number | boolean;
};

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    if (!isRecord(body)) {
      throw new ApiError("Enter your email and password.", 400);
    }
    const { email, password } = body;
    if (typeof email !== "string" || typeof password !== "string") {
      throw new ApiError("Enter your email and password.", 400);
    }

    const [users] = await getDb().execute<UserRow[]>(
      "SELECT id, display_name, email, password_hash, is_active, role_name, can_access_applications, can_access_logs, can_access_users FROM users WHERE email = ? LIMIT 1",
      [email.trim().toLowerCase()],
    );
    const userRow = users[0];
    const passwordMatches = userRow
      ? await verifyPassword(password, userRow.password_hash)
      : false;
    if (!userRow || !Boolean(userRow.is_active) || !passwordMatches) {
      throw new ApiError("Email or password is incorrect.", 401);
    }

    const user = {
      id: userRow.id,
      name: userRow.display_name,
      email: userRow.email,
      roleName: userRow.role_name,
      canAccessApplications: Boolean(userRow.can_access_applications),
      canAccessLogs: Boolean(userRow.can_access_logs),
      canAccessUsers: Boolean(userRow.can_access_users),
    };
    const response = NextResponse.json({ user });
    response.cookies.set(
      SESSION_COOKIE,
      createSessionToken(user),
      sessionCookieOptions(request),
    );
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
