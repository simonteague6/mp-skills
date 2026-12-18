import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Plugin, Skill } from "@opencode/plugin";

const skillsDir = fileURLToPath(new URL("./skills/", import.meta.url));

function parseSkill(source: string) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  const meta: Record<string, string> = {};
  for (const line of (match?.[1] ?? "").split(/\r?\n/)) {
    const pair = line.match(/^([\w-]+):\s*(.*)$/);
    if (!pair) continue;
    let value = pair[2].trim();
    if (value.startsWith('"')) value = JSON.parse(value);
    else if (value.startsWith("'")) value = value.slice(1, -1).replaceAll("''", "'");
    meta[pair[1]] = value;
  }
  return { meta, content: match ? source.slice(match[0].length) : source };
}

export default Plugin.define({
  id: "mattpocock-skills",
  async setup(ctx) {
    const skills = ["engineering", "productivity"]
      .flatMap((bucket) =>
        readdirSync(join(skillsDir, bucket), { withFileTypes: true })
          .filter((entry) => entry.isDirectory())
          .map((entry) => {
            const path = join(skillsDir, bucket, entry.name, "SKILL.md");
            const { meta, content } = parseSkill(readFileSync(path, "utf8"));
            return {
              id: Skill.ID.make(entry.name),
              name: Skill.Name.make(meta.name ?? entry.name),
              ...(meta.description === undefined ? {} : { description: meta.description }),
              autoinvoke: meta["disable-model-invocation"] !== "true",
              path: Skill.Info.fields.path.make(path),
              content,
            };
          }),
      )
      .sort((a, b) => String(a.id).localeCompare(String(b.id)));

    await ctx.skill.transform((editor) => {
      for (const skill of skills) editor.add(skill);
    });
  },
});
