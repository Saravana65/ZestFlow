// Vercel CLI excludes any folder named node_modules, even inside Expo's static assets.
// Only touch the generated export. Keep native code and the real dependency tree intact.
const fs = require("node:fs");
const path = require("node:path");
const dist = path.resolve(__dirname, "../dist");
const from = path.join(dist, "assets/node_modules");
const to = path.join(dist, "assets/expo-vendor");

if (fs.existsSync(from)) {
  if (fs.existsSync(to))
    throw Error("Mixed export. Start with a clean Expo export.");
  fs.renameSync(from, to);
}
if (!fs.existsSync(to)) throw Error("Expected Expo web assets are missing");
for (const file of fs.readdirSync(dist, { recursive: true })) {
  if (!/\.(js|mjs|html|css|json)$/.test(file)) continue;
  const target = path.join(dist, file);
  const content = fs.readFileSync(target, "utf8");
  const updated = content.replaceAll(
    "/assets/node_modules/",
    "/assets/expo-vendor/",
  );
  if (updated !== content) fs.writeFileSync(target, updated);
}
console.log("Static Expo assets prepared for Vercel.");
