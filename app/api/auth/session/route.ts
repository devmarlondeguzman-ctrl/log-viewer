import { connection } from "next/server";
import { errorResponse, getActiveSession } from "@/lib/api";

export async function GET() {
  await connection();
  try {
    return Response.json({ user: await getActiveSession() });
  } catch (error) {
    return errorResponse(error);
  }
}
