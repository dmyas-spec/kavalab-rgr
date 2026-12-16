import { mkdir, cp, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const build = spawnSync(
  process.execPath,
  [
    path.join(root, "node_modules/tailwindcss/lib/cli.js"),
    "-i",
    "css/input.css",
    "-o",
    "css/tailwind.css",
    "--minify",
  ],
  { cwd: root, stdio: "inherit" },
);
if (build.status !== 0) process.exit(build.status || 1);
const dist = path.join(root, "dist");
await mkdir(dist, { recursive: true });
for (const f of [
  "index.html",
  "menu.html",
  "constructor.html",
  "about.html",
  "contacts.html",
  "finder.html",
  "my-coffee.html",
  "css",
  "js",
  "assets",
  "data",
])
  await cp(path.join(root, f), path.join(dist, f), { recursive: true });
await writeFile(path.join(dist, "robots.txt"), "User-agent: *\nAllow: /\n");
console.log("Built seven KavaLab pages");
