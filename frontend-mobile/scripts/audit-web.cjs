// Run after exporting, with Playwright available on NODE_PATH.
const path = require("node:path"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.argv[2] || "http://127.0.0.1:4186").replace(/\/$/, "");
const dist = path.resolve("dist");
const routes = fs
  .readdirSync("app", { recursive: true })
  .filter((f) => f.endsWith(".tsx") && !f.includes("_layout"))
  .map((f) => {
    if (f === "index.tsx") return "/";
    let r =
      "/" +
      f
        .replaceAll("\\", "/")
        .replace("(tabs)/", "")
        .replace(/\.tsx$/, "")
        .replace(/\/index$/, "");
    return (
      r
        .replace(
          "[id]",
          r.includes("category/")
            ? "cat-biryani"
            : r.includes("collection/")
              ? "col-top-rated"
              : r.includes("restaurant/")
                ? "rest-saffron-kitchen"
                : r.includes("dish/")
                  ? "item-rest-saffron-kitchen-1-1"
                  : "demo-missing",
        )
        .replace("[orderId]", "demo-missing") || "/"
    );
  });
async function audit() {
  const failures = [];
  const files = fs
    .readdirSync(dist, { recursive: true })
    .filter((f) => fs.statSync(path.join(dist, f)).isFile());
  let pending = [...files];
  async function worker() {
    while (pending.length) {
      const file = pending.pop();
      const url =
        base + "/" + file.split(path.sep).map(encodeURIComponent).join("/");
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const response = await fetch(url, {
            signal: AbortSignal.timeout(35000),
          });
          if (/\.m?js$/.test(file))
            assert(
              /javascript/.test(response.headers.get("content-type")),
              "JS MIME",
            );
          assert(response.ok, "HTTP " + response.status);
          const bytes = Buffer.from(await response.arrayBuffer());
          assert(
            bytes.equals(fs.readFileSync(path.join(dist, file))),
            "byte mismatch",
          );
          break;
        } catch (e) {
          if (attempt === 3) failures.push([file, e.message]);
        }
      }
    }
  }
  await Promise.all(Array.from({ length: 5 }, worker));
  console.log("assets", files.length, failures.slice(0, 4));
  const b = await chromium.launch({ channel: "msedge", headless: true });
  try {
    for (const width of [390, 1440]) {
      const p = await b.newPage({
        viewport: { width, height: 900 },
        isMobile: width === 390,
        hasTouch: width === 390,
      });
      const errors = new Set(),
        hosts = new Set();
      p.on("pageerror", (e) => errors.add(e.message.slice(0, 180)));
      p.on("request", (r) => {
        if (!/^https?:/.test(r.url())) return;
        let u = new URL(r.url());
        if (u.origin !== base) hosts.add(u.hostname);
        if (
          (u.origin !== base &&
            /localhost|127\.0\.0\.1|onrender\.com/.test(u.hostname)) ||
          /^\/(v1|ws|chaos|admin)\//.test(u.pathname)
        )
          errors.add(u.origin + u.pathname);
      });
      p.on("response", (r) => {
        if (r.url().startsWith(base + "/") && r.status() >= 400)
          errors.add(r.status() + " " + r.url());
      });
      p.on("websocket", () => errors.add("unexpected WebSocket"));
      await p.addInitScript(() =>
        localStorage.setItem(
          "zestflow-connection-mode",
          JSON.stringify({ state: { operatingMode: "connected" }, version: 0 }),
        ),
      );
      for (const route of routes) {
        try {
          const response = await p.goto(base + route, {
            waitUntil: "domcontentloaded",
            timeout: 45000,
          });
          assert.equal(response.status(), 200);
          await p
            .getByText(/Demo Mode - simulated orders/)
            .waitFor({ timeout: 35000 });
          await p.waitForTimeout(route === "/" ? 5500 : 410);
          await p.waitForFunction(
            () =>
              document.body.innerText
                .replace("Demo Mode - simulated orders and payments", "")
                .trim().length > 4,
            null,
            { timeout: 25000 },
          );
          const body = await p.locator("body").innerText();
          assert(
            !/Unmatched Route|This screen does not exist|Enable Connected Mode|Application error|Something went wrong/.test(
              body,
            ),
            body.slice(0, 150),
          );
          if (route === "/connected") assert(!p.url().endsWith("/connected"));
          if (route === "/settings")
            assert(!body.includes("Backend Connection Mode"));
          if (route === "/")
            console.log("entry", width, p.url(), body.slice(0, 120));
        } catch (e) {
          failures.push([width, route, e.message.slice(0, 130)]);
          if (failures.length > 10) break;
        }
      }
      console.log(
        width,
        routes.length,
        "routes",
        Array.from(hosts),
        Array.from(errors).slice(0, 5),
      );
      if (errors.size) failures.push([width, Array.from(errors)]);
      await p.close();
    }
  } finally {
    await b.close();
  }
  console.log(
    "failures",
    failures.length,
    JSON.stringify(failures).slice(0, 1000),
  );
  if (failures.length) process.exitCode = 1;
}
audit().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
