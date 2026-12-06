import { describe, expect, it } from "vitest";
import { parisDayRange, parisDayStart } from "./dates";

describe("jours à l'heure de Paris (filtre de dates du journal, FR-2062)", () => {
  it("tient compte de l'heure d'hiver et de l'heure d'été", () => {
    expect(parisDayStart("2026-12-05").toISOString()).toBe("2026-12-04T23:00:00.000Z");
    expect(parisDayStart("2026-07-14").toISOString()).toBe("2026-07-13T22:00:00.000Z");
    // jours de changement d'heure : minuit est encore à l'heure de la veille
    expect(parisDayStart("2026-03-29").toISOString()).toBe("2026-03-28T23:00:00.000Z");
    expect(parisDayStart("2026-10-25").toISOString()).toBe("2026-10-24T22:00:00.000Z");
  });

  it("donne une plage dont la fin est le début du jour suivant", () => {
    expect(parisDayRange({ min: "2026-11-01", max: "2026-11-30" })).toEqual({
      gte: new Date("2026-10-31T23:00:00.000Z"),
      lt: new Date("2026-11-30T23:00:00.000Z"),
    });
    expect(parisDayRange({ max: "2026-03-28" })).toEqual({ lt: new Date("2026-03-28T23:00:00.000Z") });
    expect(parisDayRange({ max: "2026-03-29" })).toEqual({ lt: new Date("2026-03-29T22:00:00.000Z") });
    expect(parisDayRange({})).toEqual({});
  });
});
