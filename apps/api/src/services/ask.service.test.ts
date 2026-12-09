import { describe, expect, it } from "vitest";
import { NOT_FOUND_MESSAGE } from "@ska/knowledge-core";
import { HttpError } from "../errors/HttpError.js";

describe("ask authorization errors", () => {
  it("uses a single not-found message constant", () => {
    expect(NOT_FOUND_MESSAGE).toBe("I don't know.");
  });

  it("maps unauthorized shape to HttpError", () => {
    const error = new HttpError(404, NOT_FOUND_MESSAGE);
    expect(error.statusCode).toBe(404);
  });
});