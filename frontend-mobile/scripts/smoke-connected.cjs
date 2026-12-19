// Explicitly opt in. This creates one order on the deployed simulator.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = "https://frontend-mobile-ten.vercel.app";
assert(process.argv.includes("--submit"), "Pass --submit to create a simulator order");

(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    });
    page.setDefaultTimeout(90000);
    const text = label => page.getByText(label, { exact: true }).filter({ visible: true }).first();
    let frames = 0;
    page.on("websocket", ws => {
      if (ws.url().endsWith("/events")) ws.on("framereceived", () => frames++);
    });
    page.on("response", r => {
      if (r.request().resourceType() === "fetch")
        console.log(r.status(), new URL(r.url()).pathname);
    });
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.getByText(/Central Quad/).first().click();
    await text("Confirm Location").click();
    await page.getByRole("button",{name:"View menu for Mehfil Biryani"}).click();
    await page.getByPlaceholder("Search menu").waitFor();
    for (const label of ["ADD", "+", "ADD", "View cart",
      "Boys Hostel Gate 2", "Get quote", "Demo Wallet", "Place Order"])
      await text(label).click();
    await page.getByText(/Order confirmed/).first().waitFor();
    const id = (await page.locator("body").innerText()).match(/ORD_\w+/)[0];
    console.log("Confirmed", id);
    await text("Track delivery").click();
    for (let i = 0; i < 30 && !frames; i++) await page.waitForTimeout(500);
    console.log("Tracking frames", frames);
    await text("Orders").click();
    await text(id).waitFor();
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByPlaceholder("Search menu").waitFor();
    await text("Orders").click();
    await text(id).waitFor();
    const cookie = (await page.context().cookies()).find(c => c.name === "zf_checkout");
    assert(cookie.httpOnly && cookie.secure && cookie.sameSite === "Strict");
    const other = await browser.newContext();
    const api = base + "/v1/customer/";
    assert.equal((await other.request.post(api + "session", { headers: { Origin: base } })).status(), 200);
    assert.equal((await other.request.get(api + "orders/" + id)).status(), 404);
    console.log("Reload, strict cookie and isolation passed");
    assert(frames > 0, "No WebSocket tracking frame");
  } finally {
    await browser.close();
  }
})();
