import PG from "embedded-postgres";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { Client } from "pg";
const password = randomBytes(24).toString("hex");
const db = new PG({
  databaseDir: "/tmp/es-" + password.slice(0, 8),
  user: "postgres",
  password,
  port: 55438,
  persistent: false,
  postgresFlags: ["-c", "unix_socket_directories="],
  autoRehydrateSymlinks: true,
});
await db.initialise();
await db.start();
process.env.DATABASE_URL =
  "postgres://postgres:" + password + "@127.0.0.1:55438/postgres";
const c = new Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
for (const i of ["001", "002", "003"])
  await c.query(readFileSync("migrations/" + i + ".sql", "utf8"));
await c.query(
  "alter role sphere_runtime login password \x27" + password + "\x27",
);
process.env.DATABASE_URL = process.env.DATABASE_URL.replace(
  "//postgres:",
  "//sphere_runtime:",
);
await c.query(
  "insert into sessions select encode(sha256(convert_to(repeat('a',64),'UTF8')),'hex'),id,now()-interval '1 day' from users limit 1",
);
await c.end();
await import("../local.js");
process.on("SIGTERM", async () => {
  await db.stop();
  process.exit();
});
