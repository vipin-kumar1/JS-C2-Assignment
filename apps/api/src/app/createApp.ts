import cors from "cors";
import express, { type Express } from "express";
import { getApiConfig } from "@ska/config";
import { errorHandler } from "../middleware/errorHandler.js";
import { notFoundHandler } from "../middleware/notFoundHandler.js";
import { requestIdMiddleware } from "../middleware/requestId.js";
import { requestLogger } from "../middleware/requestLogger.js";
import { registerRoutes } from "../routes/index.js";

export function createApp(): Express {
  const { corsOrigin } = getApiConfig();
  const app = express();

  app.disable("x-powered-by");
  app.use(
    cors({
      origin: corsOrigin,
      credentials: false,
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(requestIdMiddleware);
  app.use(requestLogger);

  registerRoutes(app);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}