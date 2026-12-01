import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";

// The app's shadcn components: installed in the style ui.shadcn.com shows (Maia), and wired to the
// app's own `cn` (the CLI once wrote `from "cn"`, and the raw registry has placeholders for its site).
const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");
const uiFiles = readdirSync(new URL("web/components/ui/", root)).filter((f) => f.endsWith(".tsx"));
const text = (file: string) => read(`web/components/ui/${file}`);

describe("the shadcn components", () => {
  it("are installed in the Maia style, as on ui.shadcn.com", () => {
    expect(JSON.parse(read("components.json")).style).toBe("base-maia");
  });

  it("have Maia's shapes: pill buttons and rounded cards", () => {
    expect(read("web/components/ui/button.tsx")).toMatch(/justify-center rounded-4xl/);
    expect(read("web/components/ui/card.tsx")).toMatch(/rounded-2xl/);
  });

  it("import cn from the app's utils and nothing from shadcn's own site", () => {
    expect(uiFiles.length).toBeGreaterThan(10);
    for (const f of uiFiles) {
      expect(text(f), f).not.toMatch(/from ["']cn["']|IconPlaceholder|@\/app\/\(create\)/);
      if (/\bcn\(/.test(text(f))) expect(text(f), f).toMatch(/import \{ cn \} from "@\/lib\/utils"/);
    }
  });

  it("leave no `cn` package behind", () => {
    expect(JSON.parse(read("package.json")).dependencies).not.toHaveProperty("cn");
  });
});
