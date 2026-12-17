export const presets = {
  Conservative: { trade: 20, investment: 50, profit: 20, roi: 75, loss: 15 },
  Balanced: { trade: 20, investment: 150, profit: 30, roi: 50, loss: 30 },
  Aggressive: { trade: 20, investment: 500, profit: 50, roi: 30, loss: 50 },
};
export type Profile = keyof typeof presets;
export type Limits = typeof presets.Balanced;
export type Profiles = { active: Profile } & Record<Profile, Partial<Limits>>;
export const initial: Profiles = {
  active: "Balanced",
  Conservative: {},
  Balanced: {},
  Aggressive: {},
};
export function limits(p: Profiles): Limits {
  return { ...presets[p.active], ...p[p.active] };
}

function validOverrides(value: unknown): value is Partial<Limits> {
  return (
    !!value &&
    typeof value === "object" &&
    Object.getPrototypeOf(value) === Object.prototype &&
    Object.entries(value).every(
      ([key, n]) =>
        Object.hasOwn(presets.Balanced, key) &&
        typeof n === "number" &&
        Number.isFinite(n) &&
        n >= 0 &&
        (key !== "loss" || n <= 100),
    )
  );
}
export function readProfiles(input: unknown): Profiles {
  if (
    input &&
    typeof input === "object" &&
    "active" in input &&
    (input.active === "Conservative" ||
      input.active === "Balanced" ||
      input.active === "Aggressive") &&
    "Conservative" in input &&
    validOverrides(input.Conservative) &&
    "Balanced" in input &&
    validOverrides(input.Balanced) &&
    "Aggressive" in input &&
    validOverrides(input.Aggressive)
  ) {
    return {
      active: input.active,
      Conservative: input.Conservative,
      Balanced: input.Balanced,
      Aggressive: input.Aggressive,
    };
  }
  throw Error("Invalid financial preferences");
}

// Supplied amounts are Ex and percentages are percentage points.
// null means evidence is insufficient, never permission to vendor.
export function eligibility(
  policy: Limits,
  { trade, investment, profit, roi, loss }: Partial<Limits>,
) {
  const sell =
    trade !== undefined && Number.isFinite(trade) && trade >= 0
      ? trade >= policy.trade
      : null;
  if (
    investment === undefined ||
    profit === undefined ||
    roi === undefined ||
    loss === undefined ||
    ![investment, profit, roi, loss].every(Number.isFinite) ||
    investment < 0 ||
    loss < 0 ||
    loss > 100
  )
    return { sell, craft: null };
  return {
    sell,
    craft:
      investment <= policy.investment &&
      profit >= policy.profit &&
      roi >= policy.roi &&
      loss <= policy.loss,
  };
}
