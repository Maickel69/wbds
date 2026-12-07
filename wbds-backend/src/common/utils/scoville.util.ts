export function calculateScovilleScore(params: {
  pancaCount: number;
  beliefYesCount: number;
  replyCount: number;
  createdAt: Date;
}): number {
  const ageHours = Math.max(0, (Date.now() - params.createdAt.getTime()) / 3_600_000);
  const raw = params.pancaCount * 2.5 + params.beliefYesCount * 1.1 + params.replyCount * 1.8 + 5;
  const score = (raw / Math.pow(ageHours + 2, 1.35)) * 10;
  return Number(score.toFixed(4));
}
