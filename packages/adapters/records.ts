import { type CaptureView, reviewState } from "../../src/capture";
import { type ClientState, receipt } from "../framework";
import { type openStorage } from "../../src/storage";
import { pinItem } from "../../src/market";
import { permits } from "./releaseScope";
type Store = Awaited<ReturnType<typeof openStorage>>;
export function captureProjection(
  result: CaptureView,
): NonNullable<ClientState["capture"]> {
  return {
    ...result,
    rows: result.rows.map((row) => {
      const {
        id,
        name,
        base,
        level,
        amount,
        unit,
        mods,
        seen,
        context: { at, league, patch },
      } = row;
      const { grade, pending, reasons } = reviewState(row);
      return {
        id,
        name,
        base,
        level,
        amount,
        unit,
        mods,
        seen,
        at,
        league,
        patch,
        grade,
        pending,
        reasons,
      };
    }),
  };
}

export async function completedReceipts(
  storage: Store,
  evidence: Store,
  offset: number,
) {
  const rows = (await storage.completed(offset)).flatMap((x) =>
    x.kind === "craft" ? [x.state] : [],
  );
  return Promise.all(
    rows.map(async (x) => {
      const view = receipt(x);
      if (!permits("quote")) return view;
      const matches = await evidence.find("market", pinItem(x.current.item).id);
      const replaced = new Set(
        matches.flatMap((m) =>
          m.kind === "market" && m.corrects ? [m.corrects] : [],
        ),
      );
      view.sales = matches.flatMap((m) =>
        m.kind === "market" &&
        m.purpose === "Sale" &&
        !replaced.has(m.id) &&
        m.league === view.league &&
        (m.patch ?? "") === view.patch
          ? [
              {
                at: m.at,
                amount: m.price,
                currency: m.currencyId ?? m.currency,
              },
            ]
          : [],
      );
      return view;
    }),
  );
}
