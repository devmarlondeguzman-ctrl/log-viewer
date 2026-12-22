import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { connection } from "next/server";
import {
  ApiError,
  errorResponse,
  isRecord,
  readJson,
  requireAnyPageAccess,
  requirePageAccess,
} from "@/lib/api";
import { validateApplication } from "@/lib/applications";
import { getDb } from "@/lib/db";

type ApplicationRow = RowDataPacket & {
  id: number;
  name: string;
  path: string;
  created_at: Date;
  updated_at: Date;
};

export async function GET() {
  await connection();
  try {
    await requireAnyPageAccess(["applications", "logs"]);
    const [applications] = await getDb().query<ApplicationRow[]>(
      "SELECT id, name, path, created_at, updated_at FROM applications ORDER BY name",
    );
    return Response.json({ applications });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    await requirePageAccess("applications");
    const body = await readJson(request);
    if (!isRecord(body)) {
      throw new ApiError("Provide an application name and directory path.", 400);
    }
    const application = await validateApplication(body.name, body.path);
    const [result] = await getDb().execute<ResultSetHeader>(
      "INSERT INTO applications (name, path) VALUES (?, ?)",
      [application.name, application.path],
    );
    return Response.json(
      { application: { id: result.insertId, ...application } },
      { status: 201 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
