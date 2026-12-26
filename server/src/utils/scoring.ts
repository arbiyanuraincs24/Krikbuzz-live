export function calculateOvers(legalBalls: number): string {
  if (!Number.isInteger(legalBalls) || legalBalls < 0) {
    throw new Error("Legal balls must be a non-negative integer");
  }

  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

export function calculateRunRate(
  totalRuns: number,
  legalBalls: number
): number {
  if (totalRuns < 0 || !Number.isInteger(totalRuns)) {
    throw new Error("Runs must be a non-negative integer");
  }

  if (!Number.isInteger(legalBalls) || legalBalls < 0) {
    throw new Error("Legal balls must be a non-negative integer");
  }

  if (legalBalls === 0) return 0;

  return Number((totalRuns / (legalBalls / 6)).toFixed(2));
}

export function calculateInningsScore(deliveries: {
  totalRuns: number;
  isWicket: boolean;
  isLegalBall: boolean;
}[]) {
  return {
    runs: deliveries.reduce((sum, ball) => sum + ball.totalRuns, 0),
    wickets: deliveries.filter((ball) => ball.isWicket).length,
    legalBalls: deliveries.filter((ball) => ball.isLegalBall).length,
  };
}

export function calculatePredictionPoints(
  predictedRuns: number,
  actualRuns: number,
  predictedFours: number,
  actualFours: number,
  predictedSixes: number,
  actualSixes: number,
  predictedWicket: boolean,
  actualWicket: boolean
): number {
  const difference = Math.abs(predictedRuns - actualRuns);

  const runPoints =
    difference === 0 ? 10 :
    difference === 1 ? 7 :
    difference === 2 ? 4 : 0;

  return (
    runPoints +
    (predictedFours === actualFours ? 5 : 0) +
    (predictedSixes === actualSixes ? 5 : 0) +
    (predictedWicket === actualWicket ? 5 : 0)
  );
}