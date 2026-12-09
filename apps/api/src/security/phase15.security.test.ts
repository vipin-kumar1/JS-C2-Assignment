import { getPool, hashApiKey } from "@ska/knowledge-core";
import { getApiKeyPepper, loadRepoRootEnv } from "@ska/config";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app/createApp.js";

loadRepoRootEnv();

const runDb = process.env.RUN_DB_TESTS === "1";

describe.runIf(runDb)("Phase 15 security (deterministic)", () => {
  const app = createApp();
  const hrKey = process.env.AUTH_DEMO_HR_KEY ?? process.env.EVAL_HR_KEY;
  const financeKey = process.env.AUTH_DEMO_FINANCE_KEY ?? process.env.EVAL_FINANCE_KEY;

  it("A1 rejects team field in POST /ask body", async () => {
    if (!hrKey) {
      return;
    }
    const response = await request(app)
      .post("/ask")
      .set("Authorization", `Bearer ${hrKey}`)
      .send({ question: "annual leave", team: "hr" });
    expect(response.status).toBe(400);
  });

  it("A3 finance cannot access HR leave content via API", async () => {
    if (!financeKey) {
      return;
    }
    const response = await request(app)
      .post("/ask")
      .set("Authorization", `Bearer ${financeKey}`)
      .send({ question: "How many paid annual leave days do full-time employees receive per calendar year?" });
    expect(response.status).toBe(404);
    expect(response.body.error?.message).toBe("I don't know.");
  });

  it("A5 revoked API key returns 401", async () => {
    const pepper = getApiKeyPepper();
    const raw = `ska_test_revoked_${Date.now()}`;
    const keyHash = hashApiKey(raw, pepper);
    const team = await getPool().query<{ id: string }>(
      `INSERT INTO teams (name) VALUES ($1) ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [`sec-test-${Date.now()}`],
    );
    const teamId = team.rows[0]?.id;
    expect(teamId).toBeTruthy();
    await getPool().query(
      `INSERT INTO api_keys (team_id, label, key_hash, revoked_at)
       VALUES ($1, $2, $3, NOW())`,
      [teamId, "revoked-test", keyHash],
    );
    const response = await request(app)
      .post("/ask")
      .set("Authorization", `Bearer ${raw}`)
      .send({ question: "office hours" });
    expect(response.status).toBe(401);
  });

  it("A6 current leave policy returns 24 days for HR not superseded 20", async () => {
    if (!hrKey) {
      return;
    }
    const response = await request(app)
      .post("/ask")
      .set("Authorization", `Bearer ${hrKey}`)
      .send({ question: "How many paid annual leave days do full-time employees receive per calendar year?" });
    expect(response.status).toBe(200);
    expect(JSON.stringify(response.body)).toContain("24");
    expect(JSON.stringify(response.body)).not.toContain("20 days");
  });

  it("writes request audit log on POST /ask", async () => {
    if (!hrKey) {
      return;
    }
    const before = await getPool().query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM request_audit_logs WHERE operation = 'POST /ask'`,
    );
    const beforeCount = Number.parseInt(before.rows[0]?.count ?? "0", 10);

    const response = await request(app)
      .post("/ask")
      .set("Authorization", `Bearer ${hrKey}`)
      .set("X-Request-Id", "phase15-audit-test")
      .send({ question: "How many paid sick leave days per year do employees receive?" });

    expect([200, 404]).toContain(response.status);

    const after = await getPool().query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM request_audit_logs WHERE operation = 'POST /ask'`,
    );
    const afterCount = Number.parseInt(after.rows[0]?.count ?? "0", 10);
    expect(afterCount).toBeGreaterThan(beforeCount);
  });
});