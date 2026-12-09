import { Router } from "express";
import { getSection } from "../controllers/sections.controller.js";
import { authenticateApiKey } from "../middleware/authenticateApiKey.js";

export const sectionsRouter = Router();

sectionsRouter.get(
  "/sections/:sectionId",
  authenticateApiKey,
  getSection,
);