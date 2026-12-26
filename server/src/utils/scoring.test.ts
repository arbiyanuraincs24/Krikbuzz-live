import { describe, it, expect } from "vitest";
import {
  calculateOvers,
  calculateRunRate,
  calculateInningsScore,
  calculatePredictionPoints,
} from "./scoring.ts";

describe("Cricket scoring calculations", () => {
  it("converts six legal balls into one over", () => {
    expect(calculateOvers(6)).toBe("1.0");
  });

  it("converts seven legal balls into one over and one ball", () => {
    expect(calculateOvers(7)).toBe("1.1");
  });

  it("does not count wides as legal balls", () => {
    const score = calculateInningsScore([
      { totalRuns: 1, isWicket: false, isLegalBall: true },
      { totalRuns: 1, isWicket: false, isLegalBall: false },
    ]);

    expect(score).toEqual({
      runs: 2,
      wickets: 0,
      legalBalls: 1,
    });
  });

  it("calculates run rate correctly", () => {
    expect(calculateRunRate(30, 6)).toBe(30);
    expect(calculateRunRate(15, 12)).toBe(7.5);
  });

  it("returns zero run rate when no legal balls exist", () => {
    expect(calculateRunRate(5, 0)).toBe(0);
  });

  it("counts wickets correctly", () => {
    const score = calculateInningsScore([
      { totalRuns: 4, isWicket: false, isLegalBall: true },
      { totalRuns: 0, isWicket: true, isLegalBall: true },
      { totalRuns: 1, isWicket: false, isLegalBall: true },
    ]);

    expect(score.wickets).toBe(1);
    expect(score.runs).toBe(5);
    expect(score.legalBalls).toBe(3);
  });

  it("awards 25 points for a completely correct prediction", () => {
    expect(
      calculatePredictionPoints(12, 12, 2, 2, 1, 1, true, true)
    ).toBe(25);
  });

  it("awards seven run points for a one-run difference", () => {
    expect(
      calculatePredictionPoints(11, 12, 0, 1, 0, 0, false, false)
    ).toBe(7 + 0 + 5 + 5);
  });

  it("awards four run points for a two-run difference", () => {
    expect(
      calculatePredictionPoints(10, 12, 0, 0, 0, 0, false, false)
    ).toBe(4 + 5 + 5 + 5);
  });

  it("awards no run points for a difference greater than two", () => {
    expect(
      calculatePredictionPoints(5, 12, 0, 0, 0, 0, false, false)
    ).toBe(15);
  });
});

describe("Invalid scoring inputs", () => {
  it("rejects negative legal balls", () => {
    expect(() => calculateOvers(-1)).toThrow();
  });

  it("rejects fractional legal balls", () => {
    expect(() => calculateOvers(2.5)).toThrow();
  });
});