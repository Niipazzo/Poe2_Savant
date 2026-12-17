import type { TradePair } from "./records";
import { ids } from "./prices";

const currency = "Metadata/Items/Currency/";
const prefix = currency + "Currency";
const exalt = prefix + "AddModToRare";
const bridges = [prefix + "ModValues", prefix + "RerollRare"];
const names = new Map(
  Object.entries(ids).map(([key, name]) => [
    (key === "StrongboxKey" ? currency : prefix) + key,
    name,
  ]),
);

const labels = new Map([
  [currency + "OmenOnAbyssRerollOptions", "Omen of Abyssal Echoes"],
  [currency + "OmenOnAnnulRemoveAbyssMod", "Omen of Light"],
  [prefix + "Identification", "Scroll of Wisdom"],
  [prefix + "VerisiumMetal1", "Verisium"],
  [prefix + "AfflictionShard", "Simulacrum Splinter"],
  [prefix + "BreachShard", "Breach Splinter"],
]);
export function displayName(id: string) {
  return (
    names.get(id) ??
    labels.get(id) ??
    (id.split("/").pop() || id).replace(/([a-z])([A-Z])/g, "$1 $2")
  );
}

type Route = {
  legs: TradePair[];
  price: number;
  weight: number;
  thin: boolean;
};
export type MarketQuote = {
  id: string;
  name: string;
  units: number | null;
  price: number | null;
  routes: Route[];
  confidence:
    | "Reference"
    | "Unpriced"
    | "Thin"
    | "Conflict"
    | "Single route"
    | "Supported";
};

// Weight by the bottleneck expressed in units of the item, never by its price.
// The square root limits dominance by one large market. A median stays on an observed route.
function route(first: TradePair, second?: TradePair): Route {
  const ratio = first[3] / first[2];
  const capacity = second ? Math.min(first[2], second[2] / ratio) : first[2];
  const legs = second ? [first, second] : [first];
  return {
    legs,
    price: ratio * (second ? second[3] / second[2] : 1),
    weight: Math.sqrt(capacity),
    thin: legs.some(([, , x, y]) => Math.min(x, y) <= 1),
  };
}
function summarise(
  id: string,
  units: number | null,
  routes: Route[],
): MarketQuote {
  const row = { id, name: names.get(id) ?? id, units, routes };
  if (id === exalt && units)
    return { ...row, price: 1, confidence: "Reference" };
  const ordered = routes.slice().sort((a, b) => a.price - b.price);
  const first = ordered[0],
    last = ordered.at(-1);
  if (!first || !last) return { ...row, price: null, confidence: "Unpriced" };
  let remaining = ordered.reduce((total, x) => total + x.weight, 0) / 2;
  const price =
    ordered.find((x) => (remaining -= x.weight) <= 0)?.price ?? last.price;
  const confidence =
    last.price > first.price * 1.2
      ? "Conflict"
      : routes.every((x) => x.thin)
        ? "Thin"
        : routes.length === 1
          ? "Single route"
          : "Supported";
  return { ...row, price, confidence };
}

// Caller supplies one canonical PoE2 league/hour digest. No previous hour can bridge a rate.
export function priceMarkets(
  pairs: TradePair[],
  lastSeen: Record<string, number> = {},
): MarketQuote[] {
  const volumes = new Map<string, number | null>(
    Object.keys(lastSeen).map((k) => [k, null]),
  );
  const edges = new Map<string, Map<string, TradePair>>();
  function add(a: string, b: string, x: number, y: number) {
    const active = x > 0 && y > 0;
    volumes.set(a, (volumes.get(a) ?? 0) + (active ? x : 0));
    if (!active) return;
    const targets = edges.get(a) ?? new Map<string, TradePair>();
    targets.set(b, [a, b, x, y]);
    edges.set(a, targets);
  }
  for (const [a, b, x, y] of pairs) {
    add(a, b, x, y);
    add(b, a, y, x);
  }
  const result: MarketQuote[] = [];
  for (const [id, units] of volumes) {
    const targets = edges.get(id),
      direct = targets?.get(exalt);
    const routes = direct ? [route(direct)] : [];
    for (const bridge of bridges) {
      if (id === bridge || id === exalt) continue;
      const first = targets?.get(bridge),
        second = edges.get(bridge)?.get(exalt);
      if (first && second) routes.push(route(first, second));
    }
    result.push(summarise(id, units, routes));
  }
  return result.sort(byVolume);
}
export function byVolume(
  a: Pick<MarketQuote, "units" | "id" | "name">,
  b: Pick<MarketQuote, "units" | "id" | "name">,
) {
  return (
    (b.units ?? -1) - (a.units ?? -1) ||
    displayName(a.id).localeCompare(displayName(b.id)) ||
    a.id.localeCompare(b.id)
  );
}
