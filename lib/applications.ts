import "server-only";

import { realpath, stat } from "node:fs/promises";
import { isAbsolute } from "node:path";
import { ApiError } from "@/lib/api";

export async function validateApplication(
  name: unknown,
  directory: unknown,
): Promise<{ name: string; path: string }> {
  if (
    typeof name !== "string" ||
    name.trim().length === 0 ||
    name.trim().length > 120
  ) {
    throw new ApiError(
      "Application name must be between 1 and 120 characters.",
      400,
    );
  }
  if (typeof directory !== "string" || directory.trim().length === 0) {
    throw new ApiError("A directory path is required.", 400);
  }

  const requestedPath = directory.trim();
  if (!isAbsolute(requestedPath)) {
    throw new ApiError(
      "The application path must be an absolute directory path.",
      400,
    );
  }

  let canonicalPath: string;
  try {
    canonicalPath = await realpath(requestedPath);
  } catch {
    throw new ApiError(
      "The application directory does not exist or cannot be accessed.",
      400,
    );
  }

  let directoryInfo;
  try {
    directoryInfo = await stat(canonicalPath);
  } catch {
    throw new ApiError("The application directory cannot be accessed.", 400);
  }
  if (!directoryInfo.isDirectory()) {
    throw new ApiError("The application path must point to a directory.", 400);
  }
  return { name: name.trim(), path: canonicalPath };
}
