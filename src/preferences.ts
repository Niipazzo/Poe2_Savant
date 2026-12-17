import { DatabaseSync } from "node:sqlite";

export type Preferences = {
  size: "Small" | "Medium" | "Large";
  corner: "Top left" | "Top right" | "Bottom left" | "Bottom right";
};

export function normalize(input: unknown): Preferences {
  const value = typeof input === "object" && input !== null ? input : {};
  const size = "size" in value ? value.size : null;
  const corner = "corner" in value ? value.corner : null;
  return {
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
    const read = db.prepare("SELECT size,corner FROM overlay WHERE id=1");
    const save = db.prepare("INSERT OR REPLACE INTO overlay VALUES(1,?,?)");
    return {
      read: () => normalize(read.get()),
      save: (value: Preferences) => {
        save.run(value.size, value.corner);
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
          letter ? "Alt+" + letter : "",
        );
      },
      close: () => db.close(),
    };
  } catch (error) {
    db.close();
    throw error;
  }
}
