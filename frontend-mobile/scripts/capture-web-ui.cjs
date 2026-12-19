// Requires Playwright and Edge. Use only with Demo Mode.
const fs = require("node:fs");
fs.mkdirSync("docs/web-ui-evidence", { recursive: true });
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = (process.argv[2] || "http://127.0.0.1:4186").replace(/\/$/, "");
(async () => {
  const browser = await chromium.launch({ headless: true, channel: "msedge" });
  const page = await browser.newPage({
    viewport: { width: Number(process.env.UI_WIDTH || 393), height: 844 },
    isMobile: Number(process.env.UI_WIDTH)<768,
    hasTouch: Number(process.env.UI_WIDTH)<768,
  });
  page.setDefaultTimeout(45000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("websocket", () => errors.push("unexpected socket"));
  const text = (t) => page.getByText(t, { exact: true }).first();
  const click = async (t) => {
    await text(t).click();
    await page.waitForTimeout(650);
  };
  const open = (route) =>
    page.goto(base + route, { waitUntil: "domcontentloaded" });
  const shot = (name) => page.screenshot({path:"docs/web-ui-evidence/"+(process.env.UI_EVIDENCE_LABEL || "after")+"-"+process.env.UI_WIDTH+"-"+name+".png"});
  try {
    await open("/");
    await click(/Central Quad/);
    await click("Confirm Location");
    await page.waitForURL("**/home");
    await shot("home");
    await open("/food");
    await page.waitForTimeout(1000);await shot("discovery");
    await open("/search");
    const input = page.getByRole("textbox").first();
    await input.fill("Saffron Bowl");
    await input.press("Enter");
    await shot("search");
    await click("Saffron Bowl & Biryani");
    await page.waitForURL("**/restaurant/rest-saffron-kitchen");
    console.log("Discovery and search OK");
    await shot("menu");
    await click("ADD");
    await click("View Cart");
    await shot("cart");
    await click("Proceed to Checkout");
    await shot("checkout");
    await click("Campus Pool");
    await shot("pool");
    await click("Schedule Later");
    await click(/Tomorrow/i);
    await click("1:30 PM");
    await shot("schedule");
    await click("Confirm Delivery Time");
    await click(/Place Demo Order/);
    await text(/Demo Order Confirmed/).waitFor();
    await text(/Scheduled order confirmed/).waitFor();
    await text(/Campus Pool order confirmed/).waitFor();
    console.log("Cart, pooled schedule and simulated payment OK");
    await click("Track Demo Order");
    await text(/Campus Food Pooling Route/).waitFor();
    await text(/Timely Ordering schedule active/).waitFor();
    console.log("Tracking OK", page.url());
    await shot("tracking");
    await open("/showcase/live-pulse-demo");
    await click("Load Fixtures");
    await click("+12 Hours");
    await text(/Simulated Clock Offset: \+12h/).waitFor();
    await text(/Eligible Weighted Reviews/).waitFor();
    console.log("Synthetic Live-Pulse OK");
    await shot("live-pulse");
    await open("/profile");await page.waitForTimeout(1000);await shot("profile");
    await open("/review/ZF-DEMO-1001");
    await page.getByTestId("rest-star-5").click();
    await click("Submit Review");
    await text(/Thank you for your feedback!/).waitFor();
    assert.deepEqual(errors, []);
  } catch (e) {
    console.log(
      page.url(),
      e.message.slice(0, 400),
      (await page.locator("body").innerText()).slice(0, 670),
    );
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
