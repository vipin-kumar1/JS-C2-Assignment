import { Router } from "express";
import { postAsk } from "../controllers/ask.controller.js";
import { authenticateApiKey } from "../middleware/authenticateApiKey.js";
import { injectDevBrowserApiKey } from "../middleware/injectDevBrowserApiKey.js";

export const askRouter = Router();

askRouter.post("/ask", injectDevBrowserApiKey, authenticateApiKey, postAsk);