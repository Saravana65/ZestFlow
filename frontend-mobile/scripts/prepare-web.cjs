// Vercel CLI excludes any folder named node_modules, even inside Expo's static assets.
// Only touch the generated export. Keep native code and the real dependency tree intact.
const fs = require("node:fs");
const path = require("node:path");
const dist = path.resolve(__dirname, "../dist");
const assets = path.join(dist, "assets");
const to = path.join(assets, "expo-vendor");
const candidates = [
  path.join(assets, "node_modules"),
  ...fs.readdirSync(assets, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name.startsWith("__"))
    .map((entry) => path.join(assets, entry.name, "node_modules")),
].filter((candidate) => fs.existsSync(candidate));

if (candidates.length > 1 || (candidates.length && fs.existsSync(to))) {
  throw Error("Mixed export. Start with a clean Expo export.");
}

const from = candidates[0];
const originalPrefix = from
  ? "/" + path.relative(dist, from).split(path.sep).map(encodeURIComponent).join("/") + "/"
  : "/assets/node_modules/";
if (from) fs.renameSync(from, to);
if (!fs.existsSync(to)) throw Error("Expected Expo web assets are missing");
for (const file of fs.readdirSync(dist, { recursive: true })) {
  if (!/\.(js|mjs|html|css|json)$/.test(file)) continue;
  const target = path.join(dist, file);
  const content = fs.readFileSync(target, "utf8");
  const updated = content.replaceAll(
    originalPrefix,
    "/assets/expo-vendor/",
  );
  if (updated !== content) fs.writeFileSync(target, updated);
}
console.log("Static Expo assets prepared for Vercel.");
