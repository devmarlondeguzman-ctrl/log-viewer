import type { RowDataPacket } from "mysql2/promise";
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

type RouteContext = { params: Promise<{ id: string }> };
type UserRow = RowDataPacket & {
  id: number;
};

function parseId(value: string): number {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new ApiError("Invalid user ID.", 400);
  }
  return id;
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const currentUser = await requirePageAccess("users");
    const id = parseId((await context.params).id);
    const body = await readJson(request);
    if (!isRecord(body)) {
      throw new ApiError("Provide a name, email, and account status.", 400);
    }

    const identity = validateUserIdentity(body);
    const role = validateRole(body);
    if (typeof body.isActive !== "boolean") {
      throw new ApiError("Choose whether the account is active.", 400);
    }
    if (id === currentUser.id && !body.isActive) {
      throw new ApiError("You cannot deactivate your own account.", 400);
    }
    if (id === currentUser.id && !role.canAccessUsers) {
      throw new ApiError("You cannot remove your own user management access.", 400);
    }
    if (
      body.password !== undefined &&
      body.password !== "" &&
      (typeof body.password !== "string" ||
        body.password.length < 12 ||
        body.password.length > 200)
    ) {
      throw new ApiError("A new password must be between 12 and 200 characters.", 400);
    }

    const [existingUsers] = await getDb().execute<UserRow[]>(
      "SELECT id FROM users WHERE id = ? LIMIT 1",
      [id],
    );
    if (!existingUsers[0]) throw new ApiError("User not found.", 404);

    if (typeof body.password === "string" && body.password.length > 0) {
      const passwordHash = await hashPassword(body.password);
      await getDb().execute(
        "UPDATE users SET display_name = ?, email = ?, password_hash = ?, is_active = ?, is_admin = ?, role_name = ?, can_access_applications = ?, can_access_logs = ?, can_access_users = ? WHERE id = ?",
        [
          identity.name,
          identity.email,
          passwordHash,
          body.isActive,
          role.canAccessUsers,
          role.roleName,
          role.canAccessApplications,
          role.canAccessLogs,
          role.canAccessUsers,
          id,
        ],
      );
    } else {
      await getDb().execute(
        "UPDATE users SET display_name = ?, email = ?, is_active = ?, is_admin = ?, role_name = ?, can_access_applications = ?, can_access_logs = ?, can_access_users = ? WHERE id = ?",
        [
          identity.name,
          identity.email,
          body.isActive,
          role.canAccessUsers,
          role.roleName,
          role.canAccessApplications,
          role.canAccessLogs,
          role.canAccessUsers,
          id,
        ],
      );
    }

    return Response.json({
      user: {
        id,
        ...identity,
        isActive: body.isActive,
        ...role,
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
