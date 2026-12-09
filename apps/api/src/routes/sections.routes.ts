import { Router } from "express";
import { getSection } from "../controllers/sections.controller.js";
import { authenticateApiKey } from "../middleware/authenticateApiKey.js";
import { injectDevSectionApiKey } from "../middleware/injectDevSectionApiKey.js";

export const sectionsRouter = Router();

sectionsRouter.get(
  "/sections/:sectionId",
  injectDevSectionApiKey,
  authenticateApiKey,
  getSection,
);