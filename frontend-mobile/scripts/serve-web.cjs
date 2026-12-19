// Local test server for the Expo SPA. Never serve the repository root.
const fs = require("node:fs"),
  path = require("node:path"),
  http = require("node:http");
const root = path.resolve(__dirname, "../dist");
const config = require("../vercel.json");
const headers = Object.fromEntries(
  config.headers[0].headers.map((h) => [h.key, h.value]),
);
const types = {
  html: "text/html; charset=utf-8",
  js: "application/javascript",
  mjs: "application/javascript",
  json: "application/json",
  css: "text/css",
  ttf: "font/ttf",
  woff: "font/woff",
  woff2: "font/woff2",
  otf: "font/otf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  svg: "image/svg+xml",
  ico: "image/x-icon",
  wasm: "application/wasm",
  avif: "image/avif",
};
http
  .createServer((req, res) => {
    try {
      let file = path.resolve(
        root,
        "." + decodeURIComponent(new URL(req.url, "http://localhost").pathname),
      );
      if (file !== root && !file.startsWith(root + path.sep)) throw Error();
      if (!fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
        if (path.extname(file)) throw Error();
        file = path.join(root, "index.html");
      }
      const data = fs.readFileSync(file);
      res.writeHead(200, {
        ...headers,
        "Content-Type":
          types[path.extname(file).slice(1)] || "application/octet-stream",
        "Content-Length": data.length,
      });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end();
    }
  })
  .listen(4186, "127.0.0.1", () => console.log("http://127.0.0.1:4186"));
