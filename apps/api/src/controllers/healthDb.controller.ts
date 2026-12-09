import { checkDatabaseConnectivity } from "@ska/knowledge-core";
import type { DatabaseHealthResponse } from "@ska/shared-types";
import type { Request, Response } from "express";

export async function getDatabaseHealth(
  _req: Request,
  res: Response<DatabaseHealthResponse>,
): Promise<void> {
  const report = await checkDatabaseConnectivity();
  if (report.status === "ok") {
    res.status(200).json(report);
    return;
  }
  res.status(503).json(report);
}