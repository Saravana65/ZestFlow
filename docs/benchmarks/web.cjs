const fs = require("fs"),
  path = require("path");
const { chromium } = require(
  require.resolve("playwright", {
    paths: [process.env.DASHBOARD_DIR || "./frontend"],
  }),
);
const report = {
  searchMs: [],
  orders: [],
  events: [],
  dashboard: [],
  requests: [],
};
(async () => {
  const b = await chromium.launch({ headless: true, channel: "msedge" });
  const d = await b.newPage();
  d.setDefaultTimeout(25000);
  async function prepare(scheduled) {
    const p = await b.newPage({ viewport: { width: 440, height: 980 } });
    p.setDefaultTimeout(90000);
    const click = (t) => p.getByText(t, { exact: true }).first().click();
    p.on("websocket", (w) => {
      if (w.url().includes("/events"))
        w.on("framereceived", (e) => {
          const { order_id, state, is_pooled, rider, eta_mins } = JSON.parse(
            e.payload,
          );
          report.events.push({
            time: Date.now(),
            order_id,
            state,
            is_pooled,
            eta_mins,
            position: !!rider,
          });
        });
    });
    p.on("response", (r) => {
      if (r.url().includes("8193"))
        report.requests.push([new URL(r.url()).pathname, r.status()]);
    });
    await p.goto("http://localhost:8091/connected", {
      waitUntil: "domcontentloaded",
    });
    await click("Enable Connected Mode");
    const input = p.getByPlaceholder("Search restaurants");
    await p.getByText("View menu", { exact: true }).first().waitFor();
    for (let i = 0; i < 6; i++) {
      await input.fill("QZZNOMATCH");
      await p
        .getByText("View menu", { exact: true })
        .first()
        .waitFor({ state: "hidden" });
      const start = performance.now();
      await input.fill("Mehfil");
      await p.getByText("View menu", { exact: true }).first().waitFor();
      report.searchMs.push(performance.now() - start);
    }
    await click("View menu");
    await click("ADD");
    await click("ADD");
    await click("View cart");
    if (scheduled) await click("In 90 simulation minutes");
    await click("Boys Hostel Gate 2");
    await click("Get quote");
    await click("Demo Wallet");
    return async () => {
      await click("Place Order");
      await p.getByText(/Order confirmed/).waitFor();
      const id = (await p.locator("body").innerText()).match(/ORD_\w+/)[0];
      report.orders.push({ id, scheduled });
      await click("Track delivery");
      console.log(id, scheduled);
      return { id, p };
    };
  }
  try {
    await d.goto("http://localhost:5194");
    await d.getByText("Simulation Lab", { exact: true }).first().click();
    const first = await prepare(false),
      second = await prepare(false),
      later = await prepare(true);
    const a = await first(),
      c = await second();
    await d.bringToFront();
    for (const o of [a, c]) {
      await d.getByText(o.id, { exact: false }).first().waitFor();
      report.dashboard.push(o.id);
    }
    for (const [label, endpoint] of [
      ["Apply Kitchen Delay", "kitchen-delay"],
      ["Inject Traffic", "traffic"],
    ]) {
      const response = d.waitForResponse(
        (r) =>
          r.url().endsWith("/chaos/" + endpoint) &&
          r.request().method() === "POST",
      );
      await d.getByText(label, { exact: true }).first().click();
      const r = await response;
      const message = (await r.json()).message;
      console.log(label, r.status(), message);
      await d.waitForTimeout(1400);
      const lines = (await d.locator("body").innerText())
        .split("\n")
        .filter((x) => /delay|traffic|applied|injected|multiplier/i.test(x))
        .slice(-12);
      report.dashboard.push({ label, status: r.status(), message, lines });
    }
    const s = await later();
    await s.p.getByText("SCHEDULED_HOLD", { exact: true }).waitFor();
    report.schedule = true;
    await a.p
      .getByText("DELIVERED", { exact: true })
      .waitFor({ timeout: 480000 });
    report.delivered = true;
  } catch (e) {
    report.error = String(e);
    console.log(
      String(e).slice(0, 320),
      (await d.locator("body").innerText()).slice(-550),
    );
    process.exitCode = 1;
  } finally {
    fs.writeFileSync(
      path.join(__dirname, "web.json"),
      JSON.stringify(report, null, 2),
    );
    await b.close();
  }
})();
