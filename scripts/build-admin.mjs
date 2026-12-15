// Build panel admin: admin/src/app.jsx -> admin/app.js, admin/src/app.css -> admin/app.css.
// React ikut dibundel, Tailwind dikompilasi, jadi halaman admin tidak memuat skrip
// dari CDN mana pun dan CSP-nya bisa ketat (tanpa 'unsafe-eval' / 'unsafe-inline').
// Setelah build, versi + hash SRI di admin/index.html diperbarui otomatis.
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const admin = path.join(root, "admin");

await build({
  entryPoints: [path.join(admin, "src", "app.jsx")],
  outfile: path.join(admin, "app.js"),
  bundle: true,
  minify: true,
  format: "iife",
  target: ["es2020"],
  jsx: "transform",
  define: { "process.env.NODE_ENV": '"production"' },
  legalComments: "none",
  logLevel: "warning",
});

execFileSync(
  process.execPath,
  [
    path.join(root, "node_modules", "tailwindcss", "lib", "cli.js"),
    "-c", path.join(admin, "src", "tailwind.config.cjs"),
    "-i", path.join(admin, "src", "app.css"),
    "-o", path.join(admin, "app.css"),
    "--minify",
  ],
  { stdio: ["ignore", "ignore", "inherit"] },
);

const htmlPath = path.join(admin, "index.html");
let html = readFileSync(htmlPath, "utf8");
for (const file of ["app.js", "app.css"]) {
  const buf = readFileSync(path.join(admin, file));
  const sri = "sha384-" + createHash("sha384").update(buf).digest("base64");
  const ver = createHash("sha256").update(buf).digest("hex").slice(0, 10);
  const attr = file === "app.js" ? "src" : "href";
  const re = new RegExp(`${attr}="${file.replace(".", "\\.")}(\\?v=[^"]*)?" integrity="[^"]*"`);
  if (!re.test(html)) throw new Error(`Tag ${file} tidak ditemukan di admin/index.html`);
  html = html.replace(re, `${attr}="${file}?v=${ver}" integrity="${sri}"`);
  console.log(`${file}: ${(buf.length / 1024).toFixed(0)} KB, v=${ver}`);
}
writeFileSync(htmlPath, html);
