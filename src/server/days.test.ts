import { describe, expect, it } from "vitest";
import { daysSince } from "./days";

describe("daysSince", () => {
  it("compte les jours entiers écoulés", () => {
    const now = Date.UTC(2026, 11, 5, 12);
    expect(daysSince(new Date(Date.UTC(2026, 11, 5, 1)), now)).toBe(0);
    expect(daysSince(new Date(Date.UTC(2026, 11, 3, 12)), now)).toBe(2);
  });
});
