import { EventQuerySchema, EventRecordSchema, type EventRecord } from "@corelogistics/contracts";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import { originAllowedForRequest } from "../../app.js";
import { one } from "../../db.js";
import { forbidden } from "../../errors.js";
import { listEvents, subscribe } from "../../events.js";
import { sessionUser, tokenOf } from "../auth/service.js";

function driverCanSeeEvent(driverId: string, e: EventRecord): boolean {
  if (e.driverId === driverId) return true;
  if (e.type === "ops.nudge" && e.payload?.targetRole === "driver" && !e.driverId) return true;
  if (e.tripId) {
    const trip = one<{ driver_id: string | null }>("SELECT driver_id FROM trips WHERE id = ?", [e.tripId]);
    if (trip?.driver_id === driverId) return true;
  }
  return false;
}

export default async function streamRoutes(app: FastifyInstance) {
  const r = app.withTypeProvider<ZodTypeProvider>();

  r.get(
    "/events",
    { schema: { tags: ["events"], summary: "Event log, newest first", querystring: EventQuerySchema, response: { 200: z.array(EventRecordSchema) } } },
    async (req) => {
      const user = sessionUser(tokenOf(req));
      if (user?.role === "driver") {
        if (!user.driverId) throw forbidden("This login is not tied to a driver record");
        if (req.query.driverId && req.query.driverId !== user.driverId) {
          throw forbidden("You may only view your own events");
        }
        if (req.query.tripId) {
          const trip = one<{ driver_id: string | null }>("SELECT driver_id FROM trips WHERE id = ?", [req.query.tripId]);
          if (trip && trip.driver_id !== user.driverId) {
            throw forbidden("This trip is assigned to another driver");
          }
        }
        const events = listEvents({ ...req.query, limit: Math.min(500, req.query.limit * 4) });
        return events.filter((e) => driverCanSeeEvent(user.driverId!, e)).slice(0, req.query.limit);
      }
      return listEvents(req.query);
    },
  );

  r.get(
    "/stream",
    {
      schema: {
        tags: ["events"],
        summary: "Server-Sent Events: every new event as `data: <EventRecord JSON>`",
        description: "Optional `siteId` filter (site-less events such as fleet changes are always sent). Supports `Last-Event-ID` replay.",
        querystring: z.object({ siteId: z.string().optional() }),
      },
    },
    async (req, reply) => {
      const user = sessionUser(tokenOf(req));
      if (user?.role === "driver" && !user.driverId) {
        throw forbidden("This login is not tied to a driver record");
      }
      const { siteId } = req.query;
      const wanted = (e: EventRecord) => {
        if (siteId && e.siteId && e.siteId !== siteId) return false;
        if (user?.role === "driver") return driverCanSeeEvent(user.driverId!, e);
        return true;
      };
      reply.hijack();
      const res = reply.raw;
      const rawOrigin = typeof req.headers.origin === "string" ? req.headers.origin.trim() : undefined;
      const origin = rawOrigin && originAllowedForRequest(rawOrigin, req) ? rawOrigin : undefined;
      const headers: Record<string, string> = {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      };
      if (origin) {
        headers["Access-Control-Allow-Origin"] = origin;
        headers["Access-Control-Allow-Credentials"] = "true";
        headers.Vary = "Origin";
      }
      res.writeHead(200, headers);

      let closed = false;
      let ping: ReturnType<typeof setInterval> | null = null;
      let off: (() => void) | null = null;
      const cleanup = () => {
        if (closed) return;
        closed = true;
        if (ping) clearInterval(ping);
        off?.();
      };
      const safeWrite = (chunk: string) => {
        if (closed || res.writableEnded || res.destroyed) {
          cleanup();
          return false;
        }
        try {
          res.write(chunk);
          return true;
        } catch {
          cleanup();
          return false;
        }
      };

      const send = (e: EventRecord) => safeWrite(`id: ${e.id}\nevent: event\ndata: ${JSON.stringify(e)}\n\n`);
      safeWrite("retry: 3000\n\n");

      const lastId = Number(req.headers["last-event-id"]);
      if (Number.isFinite(lastId) && lastId > 0) {
        for (const e of listEvents({ afterId: lastId, siteId, limit: 200 }).reverse()) {
          if (wanted(e) && !send(e)) return;
        }
      }

      off = subscribe((e) => {
        if (wanted(e)) send(e);
      });
      ping = setInterval(() => {
        safeWrite(": ping\n\n");
      }, 25_000);
      req.raw.on("close", cleanup);
      res.on("close", cleanup);
      res.on("error", cleanup);
    },
  );
}
