import { describe, expect, it } from "vitest";
import { finalConflicts, type FinalCandidate } from "./finals";

const ace = { id: "a", pseudo: "AceDuMatin" };
const lift = { id: "b", pseudo: "LiftDeFeu" };
const m = (id: string, extra: Partial<FinalCandidate> = {}): FinalCandidate => ({
  id,
  status: "VALIDATED",
  final: true,
  tournament: "TMC Pâques",
  playerA: ace,
  playerB: null,
  ...extra,
});

describe("finalConflicts (spec 022, FR-2203)", () => {
  it("signale deux finales du même tournoi pour un joueur, graphies confondues", () => {
    expect(finalConflicts([m("1"), m("2", { tournament: "tmc  paques", status: "PENDING" })])).toEqual([
      { pseudo: "AceDuMatin", tournament: "TMC Pâques", matchIds: ["1", "2"] },
    ]);
  });

  it("ignore les matchs refusés ou annulés, non finales, ou de tournois différents", () => {
    expect(
      finalConflicts([m("1"), m("2", { status: "CANCELLED" }), m("3", { final: false }), m("4", { tournament: "Open" })]),
    ).toEqual([]);
  });

  it("trie les anomalies par pseudo puis par tournoi", () => {
    const conflicts = finalConflicts([
      m("1", { playerA: lift, tournament: "Open" }),
      m("2", { playerA: lift, tournament: "Open" }),
      m("3", { tournament: "Zénith" }),
      m("4", { tournament: "Zénith" }),
      m("5"),
      m("6"),
    ]);
    expect(conflicts.map((c) => [c.pseudo, c.tournament])).toEqual([
      ["AceDuMatin", "TMC Pâques"],
      ["AceDuMatin", "Zénith"],
      ["LiftDeFeu", "Open"],
    ]);
  });

  it("compte les deux joueurs du club d'une finale", () => {
    const conflicts = finalConflicts([m("1", { playerB: lift }), m("2", { playerA: lift })]);
    expect(conflicts.map((c) => c.pseudo)).toEqual(["LiftDeFeu"]);
  });
});
