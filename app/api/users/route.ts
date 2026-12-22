import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { connection } from "next/server";
import {
  ApiError,
  errorResponse,
  isRecord,
  readJson,
  requirePageAccess,
  validateRole,
  validateUserIdentity,
} from "@/lib/api";
import { hashPassword } from "@/lib/auth";
import { getDb } from "@/lib/db";

type UserRow = RowDataPacket & {
  id: number;
  display_name: string;
  email: string;
  is_active: number | boolean;
  role_name: string;
  can_access_applications: number | boolean;
  can_access_logs: number | boolean;
  can_access_users: number | boolean;
  created_at: Date;
};

function presentUser(user: UserRow) {
  return {
    id: user.id,
    name: user.display_name,
    email: user.email,
    isActive: Boolean(user.is_active),
    roleName: user.role_name,
    canAccessApplications: Boolean(user.can_access_applications),
    canAccessLogs: Boolean(user.can_access_logs),
    canAccessUsers: Boolean(user.can_access_users),
    createdAt: user.created_at,
  };
}

export async function GET() {
  await connection();
  try {
    await requirePageAccess("users");
    const [users] = await getDb().query<UserRow[]>(
      "SELECT id, display_name, email, is_active, role_name, can_access_applications, can_access_logs, can_access_users, created_at FROM users ORDER BY display_name",
    );
    return Response.json({ users: users.map(presentUser) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    await requirePageAccess("users");
    const body = await readJson(request);
    if (!isRecord(body)) {
      throw new ApiError("Provide a name, email, and password.", 400);
    }

    const identity = validateUserIdentity(body);
    const role = validateRole(body);
    if (
      typeof body.password !== "string" ||
      body.password.length < 12 ||
      body.password.length > 200
    ) {
      throw new ApiError("Use a password between 12 and 200 characters.", 400);
    }
    const isActive = body.isActive === undefined ? true : body.isActive;
    if (typeof isActive !== "boolean") {
      throw new ApiError("Choose whether the account is active.", 400);
    }

    const passwordHash = await hashPassword(body.password);
    const [result] = await getDb().execute<ResultSetHeader>(
      "INSERT INTO users (display_name, email, password_hash, is_active, is_admin, role_name, can_access_applications, can_access_logs, can_access_users) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        identity.name,
        identity.email,
        passwordHash,
        isActive,
        role.canAccessUsers,
        role.roleName,
        role.canAccessApplications,
        role.canAccessLogs,
        role.canAccessUsers,
      ],
    );
    return Response.json(
      {
        user: {
          id: result.insertId,
          ...identity,
          isActive,
          ...role,
          createdAt: new Date().toISOString(),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
