import { open, readdir, realpath, stat } from "node:fs/promises";
import { createReadStream } from "node:fs";
import path from "node:path";
import type { RowDataPacket } from "mysql2/promise";
import { connection } from "next/server";
import { ApiError, errorResponse, requirePageAccess } from "@/lib/api";
import { getDb } from "@/lib/db";

const TEXT_EXTENSIONS = new Set([".log", ".txt", ".out", ".err"]);
type RouteContext = { params: Promise<{ id: string }> };
type ApplicationRow = RowDataPacket & { path: string };

async function getApplicationDirectory(id: string): Promise<string> {
  const parsedId = Number(id);
  if (!Number.isSafeInteger(parsedId) || parsedId < 1) {
    throw new ApiError("Invalid application ID.", 400);
  }
  const [rows] = await getDb().execute<ApplicationRow[]>(
    "SELECT path FROM applications WHERE id = ? LIMIT 1",
    [parsedId],
  );
  if (!rows[0]) throw new ApiError("Application not found.", 404);
  try {
    return await realpath(rows[0].path);
  } catch {
    throw new ApiError("The configured application directory is unavailable.", 404);
  }
}

function isWithinDirectory(directory: string, target: string): boolean {
  const relativePath = path.relative(directory, target);
  return (
    relativePath !== "" &&
    relativePath !== ".." &&
    !relativePath.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relativePath)
  );
}

function streamFile(filePath: string): ReadableStream<Uint8Array> {
  const file = createReadStream(filePath);
  const iterator = file[Symbol.asyncIterator]();

  return new ReadableStream({
    async pull(controller) {
      const { done, value } = await iterator.next();
      if (done) {
        controller.close();
      } else {
        controller.enqueue(Uint8Array.from(value));
      }
    },
    cancel() {
      file.destroy();
    },
  });
}

export async function GET(request: Request, context: RouteContext) {
  await connection();
  try {
    await requirePageAccess("logs");
    const { id } = await context.params;
    const directory = await getApplicationDirectory(id);
    const fileName = new URL(request.url).searchParams.get("file");

    if (fileName !== null) {
      if (
        fileName.length === 0 ||
        fileName !== path.basename(fileName) ||
        fileName.includes("\\") ||
        !TEXT_EXTENSIONS.has(path.extname(fileName).toLowerCase())
      ) {
        throw new ApiError("Select a text log file in the application directory.", 400);
      }

      let canonicalFilePath: string;
      try {
        canonicalFilePath = await realpath(
          path.join(/* turbopackIgnore: true */ directory, fileName),
        );
      } catch {
        throw new ApiError("Log file not found.", 404);
      }
      if (!isWithinDirectory(directory, canonicalFilePath)) {
        throw new ApiError("Log file not found.", 404);
      }

      const info = await stat(canonicalFilePath);
      if (!info.isFile()) throw new ApiError("Log file not found.", 404);

      const searchParams = new URL(request.url).searchParams;
      if (searchParams.get("download") === "1") {
        return new Response(streamFile(canonicalFilePath), {
          headers: {
            "Cache-Control": "no-store",
            "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
            "Content-Length": String(info.size),
            "Content-Type": "application/octet-stream",
          },
        });
      }

      const beforeValue = searchParams.get("before");
      let endOffset = info.size;
      if (beforeValue !== null) {
        endOffset = Number(beforeValue);
        if (
          !Number.isSafeInteger(endOffset) ||
          endOffset < 0 ||
          endOffset > info.size
        ) {
          throw new ApiError("Invalid log file position.", 400);
        }
      }

      const tentativeStart = Math.max(0, endOffset - 256 * 1024);
      const buffer = Buffer.alloc(endOffset - tentativeStart);
      const file = await open(canonicalFilePath, "r");
      let bytesRead: number;
      try {
        ({ bytesRead } = await file.read(
          buffer,
          0,
          buffer.length,
          tentativeStart,
        ));
      } finally {
        await file.close();
      }

      let startOffset = tentativeStart;
      let bytes = buffer.subarray(0, bytesRead);
      if (startOffset > 0) {
        const firstNewline = bytes.indexOf(0x0a);
        if (firstNewline >= 0) {
          startOffset += firstNewline + 1;
          bytes = bytes.subarray(firstNewline + 1);
        }
      }
      if (bytes.includes(0)) throw new ApiError("The selected file is not plain text.", 415);

      const content = new TextDecoder("utf-8").decode(bytes);
      return Response.json(
        {
          name: fileName,
          content,
          size: info.size,
          modifiedAt: info.mtime.toISOString(),
          startOffset,
          endOffset,
          hasEarlier: startOffset > 0,
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const entries = await readdir(/* turbopackIgnore: true */ directory, {
      withFileTypes: true,
    });
    const files: { name: string; size: number; modifiedAt: string }[] = [];
    for (const entry of entries) {
      if (
        !entry.isFile() ||
        !TEXT_EXTENSIONS.has(path.extname(entry.name).toLowerCase())
      ) {
        continue;
      }
      const info = await stat(
        path.join(/* turbopackIgnore: true */ directory, entry.name),
      );
      files.push({
        name: entry.name,
        size: info.size,
        modifiedAt: info.mtime.toISOString(),
      });
    }
    files.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
    return Response.json({ files }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
