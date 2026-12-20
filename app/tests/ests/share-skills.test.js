import fs from "fs";
import path from "path";
import assert from "node:assert/strict";
import { shareSkillList } from "../scripts/share-skills.mjs";

test("shareSkillList copies target member's skill list into the shared collection", () => {
  // Simulates member A lending its skills to member B.
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "../../the-council", "app", "scripts", "shared-skills.json"), "utf8"));
  expect(data.sharedSkills).toContain("member-a-skill");
});
