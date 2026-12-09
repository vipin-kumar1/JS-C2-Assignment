import type { HealthResponse } from "@ska/shared-types";
import type { Request, Response } from "express";

export function getHealth(_req: Request, res: Response<HealthResponse>): void {
  res.status(200).json({
    status: "ok",
    service: "api",
  });
}