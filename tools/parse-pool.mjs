export const files =
  "amulet axe belt body boots bow claw crossbow dagger flail flask focus gloves helmet jewel mace quiver ring sceptre shield spear staff sword talisman traptool wand".split(
    " ",
  );
export function parsePool(read) {
  const classes = {
    Staff: "Staves",
    Focus: "Foci",
    Boots: "Boots",
    Gloves: "Gloves",
    TrapTool: "Traps",
    "One Hand Axe": "One Hand Axes",
    "Two Hand Axe": "Two Hand Axes",
  };
  const bases = [],
    mods = [];
  for (const file of files) {
    for (const block of read(file).split('itemBases["').slice(1)) {
      const name =
          block.match(/\n\s*name = "([^"]+)"/)?.[1] ??
          block.match(/^([^"]+)"\]/)?.[1],
        type = block.match(/\n\s*type = "([^"]+)"/)?.[1];
      const tags = [
        ...(block.match(/\n\s*tags = \{([^}]*)\}/)?.[1] ?? "").matchAll(
          /(\w+) = true/g,
        ),
      ].map((x) => x[1]);
      if (!name || !type || !tags.includes("default")) continue;
      const category =
        type === "Flask"
          ? block.match(/subType = "(Life|Mana)"/)?.[1] + " Flasks"
          : (classes[type] ?? type + "s");
      if (!category.startsWith("undefined"))
        bases.push({ name, category, tags });
    }
  }
  const strings = (text) => [...text.matchAll(/"([^"]*)"/g)].map((x) => x[1]);
  for (const line of read("ModItem").split("\n")) {
    const parts = line.match(
      /^\s*\["([^"]+)"\] = \{ type = "(Prefix|Suffix)", affix = "([^"]+)", (.*?)statOrder = .*?level = (\d+), group = "([^"]+)", weightKey = \{([^}]*)\}, weightVal = \{([^}]*)\}, (?:tags = \{([^}]*)\}, )?modTags = \{([^}]*)\}/,
    );
    if (!parts) continue;
    const [, id, side, name, stats, min, group, keys, values, adds, tags] =
      parts;
    const ordered = strings(keys),
      flags = values
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean);
    if (
      !ordered.length ||
      flags.length !== ordered.length ||
      flags.some((x) => x !== "1" && x !== "0")
    )
      throw Error(id);
    const rules = ordered.map((key, i) => [key, flags[i] === "1"]);
    const lines = strings(stats);
    if (!lines.length || !rules.some(([, ok]) => ok)) continue;
    const bounds = lines.flatMap((line) =>
      [
        ...line.matchAll(
          /\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)|(-?\d+(?:\.\d+)?)/g,
        ),
      ].map((m) => [Number(m[1] ?? m[3]), Number(m[2] ?? m[3])]),
    );
    mods.push({
      id,
      side,
      name,
      level: Number(min),
      group,
      rules,
      adds: strings(adds ?? ""),
      tags: strings(tags),
      lines,
      bounds,
      weight: { kind: "unknown" },
    });
  }
  return { bases, mods };
}
