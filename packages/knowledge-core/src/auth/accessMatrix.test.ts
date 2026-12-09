import { describe, expect, it } from "vitest";
import {
  allowedOwnerTeamsForViewer,
  canViewerAccessOwnerTeam,
} from "./accessMatrix.js";

describe("team authorization matrix", () => {
  it("allows HR to read HR and all", () => {
    expect(allowedOwnerTeamsForViewer("hr")).toEqual(["hr", "all"]);
    expect(canViewerAccessOwnerTeam("hr", "hr")).toBe(true);
    expect(canViewerAccessOwnerTeam("hr", "all")).toBe(true);
    expect(canViewerAccessOwnerTeam("hr", "finance")).toBe(false);
  });

  it("allows Finance to read finance and all", () => {
    expect(canViewerAccessOwnerTeam("finance", "finance")).toBe(true);
    expect(canViewerAccessOwnerTeam("finance", "all")).toBe(true);
    expect(canViewerAccessOwnerTeam("finance", "hr")).toBe(false);
  });

  it("allows General to read all only", () => {
    expect(allowedOwnerTeamsForViewer("general")).toEqual(["all"]);
    expect(canViewerAccessOwnerTeam("general", "all")).toBe(true);
    expect(canViewerAccessOwnerTeam("general", "finance")).toBe(false);
    expect(canViewerAccessOwnerTeam("general", "hr")).toBe(false);
  });
});