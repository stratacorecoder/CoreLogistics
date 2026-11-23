import { buildApp } from "./app.js";
import { prepareDatabase } from "./boot.js";
import { dbFile, isMemory, sqlite } from "./db.js";
import { pruneExpiredSessions } from "./modules/auth/service.js";

const { applied, seeded, refreshedTrips, refreshedOrders } = prepareDatabase();
pruneExpiredSessions();
const pruneTimer = setInterval(() => pruneExpiredSessions(), 60 * 60 * 1000);
pruneTimer.unref();

const app = await buildApp({ logger: true });
if (applied.length) app.log.info({ applied }, "migrations applied");
if (seeded) app.log.info("seeded demo data");
if (refreshedTrips || refreshedOrders) app.log.info({ refreshedTrips, refreshedOrders }, "moved stale open jobs onto today's schedule");
app.log.info({ dbFile }, "database");

const port = Number(process.env.PORT ?? 3100);
await app.listen({ port, host: "0.0.0.0" });
if (process.env.NODE_ENV !== "production" || process.env.CORELOGISTICS_ENABLE_DOCS === "1") {
  app.log.info(`API docs at http://localhost:${port}/docs`);
}

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  clearInterval(pruneTimer);
  app.log.info({ signal }, "shutting down");
  try {
    await app.close();
  } catch (err) {
    app.log.error(err, "error closing server");
  }
  try {
    if (!isMemory) sqlite.exec("PRAGMA wal_checkpoint(TRUNCATE)");
    sqlite.close();
  } catch (err) {
    app.log.error(err, "error closing database");
  }
  process.exit(0);
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
