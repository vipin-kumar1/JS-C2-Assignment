import type { Express } from "express";
import { askRouter } from "./ask.routes.js";
import { healthRouter } from "./health.routes.js";
import { sectionsRouter } from "./sections.routes.js";

export function registerRoutes(app: Express): void {
  app.use(healthRouter);
  app.use(askRouter);
  app.use(sectionsRouter);
}