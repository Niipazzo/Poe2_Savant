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
// Compare observations in their common accounting unit, before any fee.
// The tolerance absorbs conversion round-off, never display rounding.
export function saleConflict(gross: number, observations: readonly number[]) {
  return observations.some(
    (n) =>
      Math.abs(gross - n) >
      Number.EPSILON * 8 * Math.max(Math.abs(gross), Math.abs(n)),
  );
}
export function projectSales<
  T extends { type: string; converted: number | null; gross?: number },
>(rows: T[], policy: "gross" | "net", fee: number) {
  return rows.map((row) => {
    const gross = row.gross ?? row.converted;
    if (
      !["Sale", "As-is", "Checked"].includes(row.type) ||
      gross === null ||
      gross <= 0
    )
      return row;
    return { ...row, gross, converted: proceeds(gross, policy, fee) };
  });
}
export function projectMarket<
  T extends { type: string; converted: number | null },
  S extends T,
>(
  data: {
    items: T[];
    sales: S[];
    values: Partial<Record<"As-is" | "Checked", number | null>>;
  },
  policy: "gross" | "net",
  fee: number,
) {
  const items = projectSales(data.items, policy, fee);
  const values = { ...data.values };
  for (const key of ["As-is", "Checked"] as const) {
    const match = items.find((r) => r.type === key);
    if (match) values[key] = match.converted;
  }
  return { items, values, sales: projectSales(data.sales, policy, fee) };
}
