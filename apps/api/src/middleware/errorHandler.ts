import { getApiConfig } from "@ska/config";
import type { ApiErrorBody } from "@ska/shared-types";
import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../errors/HttpError.js";

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response<ApiErrorBody>,
  _next: NextFunction,
): void {
  const { nodeEnv } = getApiConfig();
  const requestId = res.locals.requestId ?? req.header("x-request-id") ?? undefined;

  const statusCode = err instanceof HttpError ? err.statusCode : 500;
  const message =
    err instanceof HttpError
      ? err.message
      : nodeEnv === "development"
        ? err instanceof Error
          ? err.message
          : "Internal server error"
        : "Internal server error";

  if (statusCode >= 500) {
    console.error(
      JSON.stringify({
        level: "error",
        msg: "unhandled_error",
        requestId,
        statusCode,
        detail: err instanceof Error ? err.message : "unknown",
      }),
    );
  }

  res.status(statusCode).json({
    error: {
      message,
      statusCode,
      ...(requestId ? { requestId } : {}),
    },
  });
}