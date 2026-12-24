import { readCue } from "./captureSound";
import { initial, readProfiles } from "./financial";
import { DatabaseSync } from "node:sqlite";

export type Preferences = {
  scanUnits?: string[];
  small?: import("./priceDisplay").SmallUnit;
  size: "Small" | "Medium" | "Large";
  corner: "Top left" | "Top right" | "Bottom left" | "Bottom right";
};

export function normalize(input: unknown): Preferences {
  const value = typeof input === "object" && input !== null ? input : {};
  const size = "size" in value ? value.size : null;
  const corner = "corner" in value ? value.corner : null;
  let units: unknown;
  if ("scanUnits" in value && typeof value.scanUnits === "string") {
    try {
      units = JSON.parse(value.scanUnits);
    } catch {
      /* Reset invalid saved choices. */
    }
  }
  return {
    ...(Array.isArray(units) &&
    units.length >= 1 &&
    units.length <= 3 &&
    units.every(
      (x: unknown) => typeof x === "string" && x.length > 0 && x.length <= 512,
    )
      ? { scanUnits: units as string[] }
      : {}),
    ...("small" in value && value.small === "Chaos"
      ? { small: "Chaos" as const }
      : {}),
    size: size === "Large" || size === "Small" ? size : "Medium",
    corner:
      corner === "Bottom left" ||
      corner === "Bottom right" ||
      corner === "Top left"
        ? corner
        : "Top right",
  };
}

export function openPreferences(path: string) {
  const db = new DatabaseSync(path);
  try {
    const version = db.prepare("PRAGMA user_version").get()?.user_version;
    if (version === 0) {
      if (db.prepare("SELECT 1 FROM sqlite_schema LIMIT 1").get())
        throw new Error("Unsupported unversioned schema");
      db.exec(
        "BEGIN; CREATE TABLE overlay (id INTEGER PRIMARY KEY CHECK(id=1), size TEXT, corner TEXT); PRAGMA user_version=1; COMMIT",
      );
    } else if (version !== 1) throw new Error("Unsupported preferences schema");
    db.exec(
      "CREATE TABLE IF NOT EXISTS price_display (id INTEGER PRIMARY KEY CHECK(id=1), small TEXT NOT NULL)",
    );
    db.exec(
      "CREATE TABLE IF NOT EXISTS scan_display(id INTEGER PRIMARY KEY CHECK(id=1), units TEXT NOT NULL)",
    );
    const read = db.prepare(
      "SELECT size,corner,(SELECT units FROM scan_display WHERE id=1) AS scanUnits,(SELECT small FROM price_display WHERE id=1) AS small FROM overlay WHERE id=1",
    );
    const save = db.prepare("INSERT OR REPLACE INTO overlay VALUES(1,?,?)");
    db.exec(
      "CREATE TABLE IF NOT EXISTS market_display (id INTEGER PRIMARY KEY CHECK(id=1), league TEXT, patch TEXT, unit TEXT)",
    );
    db.exec(
      "CREATE TABLE IF NOT EXISTS market_units(id INTEGER PRIMARY KEY CHECK(id=1),accounting TEXT, display TEXT)",
    );
    db.exec(
      "CREATE TABLE IF NOT EXISTS financial (id INTEGER PRIMARY KEY CHECK(id=1), profiles TEXT NOT NULL)",
    );
    db.exec(
      "CREATE TABLE IF NOT EXISTS currency_pins(name TEXT PRIMARY KEY, category INTEGER NOT NULL)",
    );
    db.exec(
      "CREATE TABLE IF NOT EXISTS capture_sound (id INTEGER PRIMARY KEY CHECK(id=1),tone TEXT, volume INTEGER)",
    );
    return {
      captureSound(input?: unknown) {
        if (input !== undefined) {
          const { tone, volume } = readCue(input);
          db.prepare("INSERT OR REPLACE INTO capture_sound VALUES(1,?,?)").run(
            tone,
            volume,
          );
        }
        return readCue(
          db.prepare("SELECT tone,volume FROM capture_sound WHERE id=1").get(),
        );
      },
      pins: (name?: unknown, category?: unknown) => {
        if (name !== undefined) {
          if (
            typeof name !== "string" ||
            !name ||
            name.length > 512 ||
            typeof category !== "number" ||
            ![0, 1, 2].includes(category)
          )
            throw Error("Invalid pin");
          db.prepare("INSERT OR REPLACE INTO currency_pins VALUES(?,?)").run(
            name,
            category,
          );
        }
        return db
          .prepare("SELECT name,category FROM currency_pins ORDER BY rowid")
          .all()
          .map((row) => [String(row.name), Number(row.category)] as const);
      },
      profiles: () => {
        const row = db
          .prepare("SELECT profiles FROM financial WHERE id=1")
          .get();
        return row
          ? readProfiles(JSON.parse(String(row.profiles)))
          : structuredClone(initial);
      },
      savePolicy: (input: unknown, account: string, display: string) => {
        const profiles = readProfiles(input);
        db.exec("BEGIN IMMEDIATE");
        try {
          db.prepare("INSERT OR REPLACE INTO financial VALUES(1,?)").run(
            JSON.stringify(profiles),
          );
          db.prepare("INSERT OR REPLACE INTO market_units VALUES(1,?,?)").run(
            account,
            display,
          );
          db.exec("COMMIT");
        } catch (error) {
          db.exec("ROLLBACK");
          throw error;
        }
      },
      saveProfiles: (input: unknown) => {
        const profiles = readProfiles(input);
        db.prepare("INSERT OR REPLACE INTO financial VALUES(1,?)").run(
          JSON.stringify(profiles),
        );
        return profiles;
      },
      marketScope: (): import("./prices").Scope => {
        const options = db
          .prepare("SELECT accounting,display FROM market_units WHERE id=1")
          .get();
        const row = db
          .prepare("SELECT league,patch,unit FROM market_display WHERE id=1")
          .get();
        return {
          ...(options?.accounting
            ? { accounting: String(options.accounting) }
            : {}),
          ...(options?.display ? { display: String(options.display) } : {}),
          league: String(row?.league ?? ""),
          patch: String(row?.patch ?? ""),
          unit: String(row?.unit ?? "Ex"),
        };
      },
      setMarketScope: (scope: import("./prices").Scope) => {
        db.prepare("INSERT OR REPLACE INTO market_units VALUES(1,?,?)").run(
          scope.accounting ?? null,
          scope.display ?? null,
        );
        db.prepare("INSERT OR REPLACE INTO market_display VALUES(1,?,?,?)").run(
          scope.league,
          scope.patch,
          scope.unit,
        );
      },
      read: () => normalize(read.get()),
      save: (value: Preferences) => {
        db.exec("BEGIN");
        try {
          save.run(value.size, value.corner);
          if (value.scanUnits)
            db.prepare("INSERT OR REPLACE INTO scan_display VALUES(1,?)").run(
              JSON.stringify(value.scanUnits),
            );
          db.prepare("INSERT OR REPLACE INTO price_display VALUES (1,?)").run(
            value.small ?? "Ex",
          );
          db.exec("COMMIT");
        } catch (error) {
          db.exec("ROLLBACK");
          throw error;
        }
      },
      shortcut: () => {
        if (
          !db
            .prepare(
              "SELECT 1 FROM sqlite_schema WHERE type='table' AND name='inspection'",
            )
            .get()
        )
          return "";
        const letter = db
          .prepare("SELECT letter FROM inspection WHERE id=1")
          .get()?.letter;
        // Keep the existing opt-in while freeing Alt+1 for visibility.
        if (letter === "Ctrl+C") return letter;
        if (letter === "Alt+1") return "2";
        return typeof letter === "string" && /^Alt\+[EQ2]$/.test(letter)
          ? letter.slice(4)
          : "";
      },
      setShortcut: (letter: string) => {
        db.exec(
          "CREATE TABLE IF NOT EXISTS inspection(id INTEGER PRIMARY KEY CHECK(id=1),letter TEXT NOT NULL)",
        );
        db.prepare("INSERT OR REPLACE INTO inspection VALUES(1,?)").run(
          letter === "Ctrl+C" ? letter : letter ? "Alt+" + letter : "",
        );
      },
      close: () => db.close(),
    };
  } catch (error) {
    db.close();
    throw error;
  }
}
