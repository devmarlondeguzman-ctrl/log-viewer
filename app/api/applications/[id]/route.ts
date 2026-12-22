import type { ResultSetHeader } from "mysql2/promise";
import { ApiError, errorResponse, isRecord, readJson, requirePageAccess } from "@/lib/api";
import { validateApplication } from "@/lib/applications";
import { getDb } from "@/lib/db";

type RouteContext = { params: Promise<{ id: string }> };

function parseId(value: string): number {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new ApiError("Invalid application ID.", 400);
  }
  return id;
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    await requirePageAccess("applications");
    const id = parseId((await context.params).id);
    const body = await readJson(request);
    if (!isRecord(body)) {
      throw new ApiError("Provide an application name and directory path.", 400);
    }
    const application = await validateApplication(body.name, body.path);
    const [result] = await getDb().execute<ResultSetHeader>(
      "UPDATE applications SET name = ?, path = ? WHERE id = ?",
      [application.name, application.path, id],
    );
    if (result.affectedRows === 0) {
      throw new ApiError("Application not found.", 404);
    }
    return Response.json({ application: { id, ...application } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    await requirePageAccess("applications");
    const id = parseId((await context.params).id);
    const [result] = await getDb().execute<ResultSetHeader>(
      "DELETE FROM applications WHERE id = ?",
      [id],
    );
    if (result.affectedRows === 0) {
      throw new ApiError("Application not found.", 404);
    }
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
