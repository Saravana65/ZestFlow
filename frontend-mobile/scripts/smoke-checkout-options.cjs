const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = "https://frontend-mobile-ten.vercel.app";
(async () => {
  assert(process.argv.includes("--submit"), "Pass --submit to place a scheduled simulator order");
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(40000);
  const click = label => page.getByText(label, { exact: true }).filter({ visible: true }).first().click();
  try {
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.getByText(/Central Quad/).first().click();
    await click("Confirm Location");
    await page.getByRole("button",{name:"View menu for Mehfil Biryani"}).click();
    await click("ADD");
    await click("Pack separately");
    await click("View cart");
    await click("Boys Hostel Gate 2");
    await click("Campus Pool");
    const slotsResponse = page.waitForResponse(r => r.url().endsWith("/v1/customer/options") && r.ok());
    await click("Pick scheduled time");
    const { slots } = await (await slotsResponse).json();
    const slot = slots[1];
    const label = new Date(slot).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata", weekday: "short", hour: "numeric", minute: "2-digit",
    }) + " IST";
    await click(label);
    const note = "Meet at the gate beside the reception desk";
    await page.getByPlaceholder("Campus gate or hostel drop note").fill(note);
    await click("STUDENT10");
    const quoted = page.waitForResponse(r => r.url().endsWith("/v1/customer/quotes"));
    await click("Get quote");
    const quote = await (await quoted).json();
    assert.equal(quote.discount_paise, 2490);
    assert.equal(quote.total_paise, 22410);
    assert.equal(quote.delivery_mode, "CAMPUS_POOL");
    assert.equal(quote.target_time, slot);
    assert.equal(quote.delivery_note, note);
    assert.deepEqual(quote.items[0].customization_ids, ["SEPARATE_PACKING"]);
    await click("Demo Wallet");
    const placed = page.waitForResponse(r => r.url().endsWith("/v1/customer/orders") && r.request().method()==="POST");
    await click("Place Order");
    const receipt = await (await placed).json();
    assert.equal(receipt.state, "SCHEDULED_HOLD", JSON.stringify(receipt));
    for (const key of ["total_paise", "discount_paise", "target_time", "delivery_mode", "delivery_note"])
      assert.equal(receipt[key], quote[key]);
    assert.deepEqual(receipt.items, quote.items);
    await page.getByText(/Order confirmed/).filter({visible:true}).first().waitFor();
    await click("Orders");
    await page.getByText(receipt.order_id, {exact:true}).filter({visible:true}).first().waitFor();
    const detail = await page.request.get(base + "/v1/customer/orders/" + receipt.order_id);
    assert.equal((await detail.json()).delivery_note, note);
    const other = await browser.newContext();
    await other.request.post(base + "/v1/customer/session", {headers:{Origin:base}});
    assert.equal((await other.request.get(base + "/v1/customer/orders/" + receipt.order_id)).status(), 404);
    console.log("Confirmed", receipt.order_id, receipt.state, "discount", receipt.discount_paise,
      "total", receipt.total_paise, "schedule", receipt.target_time, "mode", receipt.delivery_mode);
    console.log("Browser quote, confirmation, order history and access isolation passed.");
  } catch (error) {
    console.log((await page.locator("body").innerText()).slice(-1700));
    throw error;
  } finally { await browser.close(); }
})();
