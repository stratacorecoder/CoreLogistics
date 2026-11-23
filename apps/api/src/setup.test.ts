import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import type { FastifyInstance } from "fastify";
import { buildApp } from "./app.js";
import { migrate } from "./migrate.js";

describe("Out-of-the-box first-run setup", () => {
  let app: FastifyInstance;

  before(async () => {
    migrate();
    app = await buildApp({ logger: false });
    await app.ready();
  });

  it("reports needsSetup=true on a fresh install, creates the first tower admin, and locks /auth/setup afterwards", async () => {
    const beforeStatus = await app.inject({ method: "GET", url: "/auth/status" });
    assert.equal(beforeStatus.statusCode, 200, beforeStatus.payload);
    assert.deepEqual(JSON.parse(beforeStatus.payload), { needsSetup: true });

    const shortPw = await app.inject({
      method: "POST",
      url: "/auth/setup",
      payload: { username: "admin", password: "short", name: "Admin" },
    });
    assert.equal(shortPw.statusCode, 400, shortPw.payload);

    const setupRes = await app.inject({
      method: "POST",
      url: "/auth/setup",
      payload: { username: "admin", password: "strongpass123", name: "Lead Planner" },
    });
    assert.equal(setupRes.statusCode, 200, setupRes.payload);
    const body = JSON.parse(setupRes.payload) as { token: string; user: { role: string; username: string; name: string } };
    assert.ok(body.token);
    assert.equal(body.user.role, "tower");
    assert.equal(body.user.username, "admin");
    assert.equal(body.user.name, "Lead Planner");
    assert.match(String(setupRes.headers["set-cookie"] ?? ""), /cl_session=/);

    const afterStatus = await app.inject({ method: "GET", url: "/auth/status" });
    assert.equal(afterStatus.statusCode, 200, afterStatus.payload);
    assert.deepEqual(JSON.parse(afterStatus.payload), { needsSetup: false });

    const secondSetup = await app.inject({
      method: "POST",
      url: "/auth/setup",
      payload: { username: "attacker", password: "strongpass123", name: "Attacker" },
    });
    assert.equal(secondSetup.statusCode, 409, secondSetup.payload);

    const me = await app.inject({
      method: "GET",
      url: "/auth/me",
      headers: { "x-session": body.token },
    });
    assert.equal(me.statusCode, 200, me.payload);
    assert.equal(JSON.parse(me.payload).role, "tower");
  });
});
