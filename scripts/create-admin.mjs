import { createInterface } from "node:readline";
import { randomBytes, scryptSync } from "node:crypto";
import mysql from "mysql2/promise";

function askHidden(prompt) {
  const input = process.stdin;
  if (!input.isTTY || typeof input.setRawMode !== "function") {
    throw new Error("Run this command in an interactive terminal.");
  }

  return new Promise((resolve, reject) => {
    let value = "";
    process.stdout.write(prompt);
    input.setRawMode(true);
    input.resume();

    function finish(error) {
      input.setRawMode(false);
      input.removeListener("data", onData);
      process.stdout.write("\n");
      if (error) reject(error);
      else resolve(value);
    }

    function onData(chunk) {
      for (const character of chunk.toString("utf8")) {
        if (character === "\u0003") {
          finish(new Error("Admin setup cancelled."));
          return;
        }
        if (character === "\r" || character === "\n") {
          finish();
          return;
        }
        if (character === "\u007f" || character === "\b") {
          value = value.slice(0, -1);
        } else {
          value += character;
        }
      }
    }

    input.on("data", onData);
  });
}

async function main() {
  const prompt = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const name = (await prompt.question("Administrator name: ")).trim();
  const email = (await prompt.question("Administrator email: ")).trim().toLowerCase();
  prompt.close();

  if (!name || name.length > 120) {
    throw new Error("Name must be between 1 and 120 characters.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Enter a valid email address.");
  }

  const password = await askHidden("Password (minimum 12 characters): ");
  const confirmation = await askHidden("Confirm password: ");
  if (password.length < 12 || password.length > 200) {
    throw new Error("Use a password between 12 and 200 characters.");
  }
  if (password !== confirmation) {
    throw new Error("The passwords do not match.");
  }

  const salt = randomBytes(16);
  const passwordHash = `${salt.toString("hex")}:${scryptSync(password, salt, 64).toString("hex")}`;
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  try {
    await connection.beginTransaction();
    const [state] = await connection.query(
      "SELECT completed FROM setup_state WHERE id = 1 FOR UPDATE",
    );
    if (!state[0]) throw new Error("The setup_state row is missing from the database.");

    const [users] = await connection.query("SELECT COUNT(*) AS count FROM users");
    if (Number(users[0].count) > 0) {
      throw new Error("An account already exists. Sign in and add users in the app.");
    }

    await connection.execute(
      "INSERT INTO users (display_name, email, password_hash, is_active, is_admin, role_name, can_access_applications, can_access_logs, can_access_users) VALUES (?, ?, ?, TRUE, TRUE, 'Administrator', TRUE, TRUE, TRUE)",
      [name, email, passwordHash],
    );
    await connection.execute("UPDATE setup_state SET completed = TRUE WHERE id = 1");
    await connection.commit();
    console.log("Administrator created. Sign in through the Logscope login page.");
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
