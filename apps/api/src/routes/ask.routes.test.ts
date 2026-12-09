import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app/createApp.js";

describe("POST /ask authentication", () => {
  const app = createApp();

  it("returns 401 without an API key", async () => {
    const response = await request(app)
      .post("/ask")
      .send({ question: "annual leave" });

    expect(response.status).toBe(401);
  });

  it("returns 401 with an invalid API key", async () => {
    const response = await request(app)
      .post("/ask")
      .set("Authorization", "Bearer ska_invalid_key")
      .send({ question: "annual leave" });

    expect(response.status).toBe(401);
  });
});