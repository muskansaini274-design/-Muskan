import { defineConfig } from "drizzle-kit";
import * as dotenv from "dotenv";

dotenv.config();

const connectionString = process.env.DATABASE_URL?.trim();
const sqlHost = process.env.SQL_HOST || process.env.PGHOST;
const sqlPort = Number(process.env.SQL_PORT || process.env.PGPORT || 5432);
const sqlDbName = process.env.SQL_DB_NAME || process.env.PGDATABASE;
const user = process.env.SQL_ADMIN_USER || process.env.SQL_USER || process.env.PGUSER;
const password =
  process.env.SQL_ADMIN_PASSWORD || process.env.SQL_PASSWORD || process.env.PGPASSWORD;
const useSsl =
  process.env.SQL_SSL === "true" ||
  process.env.SQL_SSL === "1" ||
  Boolean(connectionString && /sslmode=(require|verify-full|verify-ca)/i.test(connectionString));

if (!connectionString) {
  if (!sqlHost) throw new Error("DATABASE_URL or SQL_HOST must be set.");
  if (!sqlDbName) throw new Error("DATABASE_URL or SQL_DB_NAME must be set.");
  if (!user) throw new Error("DATABASE_URL or SQL_ADMIN_USER/SQL_USER must be set.");
  if (!password) throw new Error("DATABASE_URL or SQL_ADMIN_PASSWORD/SQL_PASSWORD must be set.");
}

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  schemaFilter: ["public"],
  dbCredentials: connectionString
    ? {
        url: connectionString,
      }
    : {
        host: sqlHost!,
        port: sqlPort,
        user: user!,
        password: password!,
        database: sqlDbName!,
        ssl: useSsl ? { rejectUnauthorized: false } : false,
      },
  verbose: true,
});
