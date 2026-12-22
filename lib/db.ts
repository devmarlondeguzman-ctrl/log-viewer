import "server-only";

import mysql, { type Pool } from "mysql2/promise";

let pool: Pool | undefined;

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (value === undefined) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function getDb(): Pool {
  if (pool) return pool;

  const port = Number(requiredEnv("DB_PORT"));
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("DB_PORT must be a valid TCP port.");
  }

  pool = mysql.createPool({
    host: requiredEnv("DB_HOST"),
    port,
    user: requiredEnv("DB_USER"),
    password: requiredEnv("DB_PASSWORD"),
    database: requiredEnv("DB_NAME"),
    waitForConnections: true,
    connectionLimit: 10,
    charset: "utf8mb4",
  });
  return pool;
}
