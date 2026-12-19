import type { ReactNode } from "react";
const paths = {
  Inspect: "M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16M17 17l5 5M8 11h6m-3-3v6",
  Limits: "M4 6h4m4 0h8M4 18h8m4 0h4M10 3v6M14 15v6M4 12h10m4 0h2M16 9v6",
  Knowledge: "M3 5q5-2 9 1 4-3 9-1v15q-5-2-9 0-4-2-9 0V5m9 1v14",
  Tools: "m3 20 9-9m3 3-9 9-3-3m5-15 4-3 8 8-3 3-9-8m10 8 2-2 3 3-3 3-2-3",
  Coins:
    "M3 6a9 3 0 1 0 18 0 9 3 0 1 0-18 0m0 0v12a9 3 0 0 0 18 0V6M3 12a9 3 0 0 0 18 0",
  Settings:
    "M12 3v3m0 12v3M3 12h3m12 0h3M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3M12 6a6 6 0 1 0 .01 0M12 10a2 2 0 1 0 .01 0",
  Sell: "M4 17 10 11 14 15 21 6m-6 0h6v6",
  Vendor: "M4 7h16M9 4h6M6 7l1 14h10l1-14M10 11v6m4-6v6",
  Review: "M12 3 2 21h20L12 3Zm0 6v5m0 3v.2",
  Arrow: "M4 12h16m-6-6 6 6-6 6",
  Paste: "M8 5H5v16h14V5h-3M9 3h6v4H9zM9 12h6M9 16h4",
};
export type SymbolName = keyof typeof paths;
export function Icon({ name, size = 18 }: { name: SymbolName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Mark() {
  return (
    <svg
      aria-hidden="true"
      width="38"
      height="44"
      viewBox="0 0 38 44"
      fill="none"
      stroke="currentColor"
    >
      <path d="M19 1 36 21 19 43 2 21Z M19 7 30 21 19 36 8 21Z" />
      <path fill="currentColor" d="M19 11 22 24 19 32 16 24Z" />
      <path d="M3 21h32" />
    </svg>
  );
}
export function Panel({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
export function Verdict({
  value,
  reason,
}: {
  value: "Sell" | "Vendor" | "Manual Review" | "Craft";
  reason: string;
}) {
  const icon =
    value === "Craft" ? "Tools" : value === "Manual Review" ? "Review" : value;
  return (
    <div role="status" className="verdict" data-verdict={value}>
      <strong>
        <Icon name={icon} size={24} />
        {value}
      </strong>
      <p>{reason}</p>
    </div>
  );
}

export function EquipmentInput({
  text,
  edit,
  inspect,
  inline = false,
  rows,
  children,
}: {
  text: string;
  edit: (t: string) => void;
  inspect: () => void;
  inline?: boolean;
  rows: number;
  children?: ReactNode;
}) {
  return (
    <>
      <label>
        {inline ? "Paste item text" : "Item text"}
        <textarea
          rows={rows}
          value={text}
          maxLength={64000}
          placeholder="Paste English item text here…"
          onChange={(e) => edit(e.target.value)}
        />
      </label>
      <div className={inline ? undefined : "row between"}>
        <button
          type="button"
          className={inline ? undefined : "primary"}
          onClick={inspect}
          disabled={!text.trim()}
        >
          {inline ? (
            "Inspect pasted item"
          ) : (
            <>
              <Icon name="Inspect" />
              Inspect item
            </>
          )}
        </button>
        {children}
      </div>
    </>
  );
}
