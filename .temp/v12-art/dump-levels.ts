import { LEVELS } from "../../src/levels/index.ts";
import { writeFileSync } from "node:fs";
const out = {
  levels: LEVELS.map((l) => ({
    id: l.id, name: l.name, items: l.items, chores: l.chores,
    fixtures: l.fixtures, pet: l.pet, box: l.box, containers: l.containers,
  })),
};
writeFileSync(".temp/v12-art/levels.json", JSON.stringify(out, null, 1), "utf8");
console.log("levels", out.levels.length);

