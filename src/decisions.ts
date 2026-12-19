import { z } from "zod";
export type BuildSelection = { stage: string; budget: number; unit: string };
export function fitsProfile(
  target: BuildSelection,
  selection?: BuildSelection | null,
) {
  return (
    !!selection &&
    target.stage === selection.stage &&
    target.unit === selection.unit &&
    target.budget <= selection.budget
  );
}
export function scoreGoals<T>(
  goals: { all: T[]; weight: number }[],
  factor: number,
  matches: (x: T) => boolean,
) {
  let score = 0;
  const missing: { requirements: T[]; weight: number }[] = [];
  for (const goal of goals) {
    const requirements = goal.all.filter((x) => !matches(x));
    const weight = goal.weight * factor;
    if (requirements.length) missing.push({ requirements, weight });
    else score += weight;
  }
  return { score, missing };
}
export function proceeds(amount: number, policy: "gross" | "net", fee: number) {
  return (
    z.number().positive().parse(amount) *
    (z.enum(["gross", "net"]).parse(policy) === "net"
      ? 1 - z.number().min(0).lt(1).parse(fee)
      : 1)
  );
}
export function projectSales<
  T extends { type: string; converted: number | null },
>(rows: T[], policy: "gross" | "net", fee: number) {
  return rows.map((row) =>
    row.type === "Sale" && row.converted !== null && row.converted > 0
      ? { ...row, converted: proceeds(row.converted, policy, fee) }
      : row,
  );
}
