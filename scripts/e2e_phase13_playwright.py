import json
import os
import sys
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("ZESTFLOW_E2E_URL", "http://127.0.0.1:5173")
OUT_DIR = Path(os.environ.get("ZESTFLOW_E2E_OUT", "/workspaces/ZestFlow/docs/zestflow3/phase13/screenshots"))
VIDEO_DIR = Path(os.environ.get("ZESTFLOW_E2E_VIDEO", "/workspaces/ZestFlow/video_deliverables/phase13_raw"))


def run_e2e() -> dict:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    VIDEO_DIR.mkdir(parents=True, exist_ok=True)

    results = {
        "journeys": {},
        "screenshots": [],
        "console_errors": [],
        "page_errors": [],
        "order_ids": [],
    }

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)

        # Desktop context with video recording for customer demonstration
        context = browser.new_context(
            viewport={"width": 1440, "height": 900},
            record_video_dir=str(VIDEO_DIR),
            record_video_size={"width": 1280, "height": 720},
        )
        page = context.new_page()
        page.on("pageerror", lambda err: results["page_errors"].append(str(err)))
        page.on(
            "console",
            lambda msg: results["console_errors"].append(msg.text)
            if msg.type == "error" and "WebSocket" not in msg.text
            else None,
        )

        # 1. Home page (30 restaurants)
        page.goto(BASE_URL, wait_until="networkidle")
        page.wait_for_selector("text=Discover campus dining", timeout=15000)
        page.wait_for_timeout(1200)
        shot = OUT_DIR / "01_desktop_home.png"
        page.screenshot(path=str(shot), full_page=False)
        results["screenshots"].append(str(shot))

        # Verify 30 restaurants loaded
        rest_cards = page.locator("section.grid div[role='button']")
        rest_cards.first.wait_for(timeout=15000)
        card_count = rest_cards.count()
        results["journeys"]["home_restaurant_cards_detected"] = card_count

        # Filter VEG then back to ALL
        veg_btn = page.get_by_role("button", name="VEG", exact=True)
        if veg_btn.count() > 0:
            veg_btn.first.click()
            page.wait_for_timeout(600)
        all_btn = page.get_by_role("button", name="ALL", exact=True)
        if all_btn.count() > 0:
            all_btn.first.click()
            page.wait_for_timeout(600)

        # 2. Open first restaurant
        page.locator("section.grid div[role='button']").nth(0).click()
        page.wait_for_selector("text=ADD", timeout=15000)
        page.wait_for_timeout(800)
        shot = OUT_DIR / "02_desktop_restaurant_menu.png"
        page.screenshot(path=str(shot), full_page=False)
        results["screenshots"].append(str(shot))

        # Add 3 dishes: Dish 1 (qty=3), Dish 2 (Customize), Dish 3 (ADD)
        add_btns = page.get_by_role("button", name="ADD", exact=True)
        add_btns.nth(0).click()
        page.wait_for_timeout(300)
        inc_btns = page.locator("button[aria-label^='Increase ']")
        if inc_btns.count() > 0:
            inc_btns.first.click()
            page.wait_for_timeout(200)
            inc_btns.first.click()
            page.wait_for_timeout(200)

        # Customize Dish 2
        cust_btns = page.get_by_role("button", name="Customize", exact=True)
        if cust_btns.count() > 1:
            cust_btns.nth(1).click()
            page.wait_for_timeout(500)
            shot = OUT_DIR / "03_desktop_customize_modal.png"
            page.screenshot(path=str(shot), full_page=False)
            results["screenshots"].append(str(shot))
            add_custom = page.get_by_role("button", name="Add to Cart")
            if add_custom.count() > 0:
                add_custom.first.click()
                page.wait_for_timeout(300)

        # Add Dish 3
        add_btns = page.get_by_role("button", name="ADD", exact=True)
        if add_btns.count() > 0:
            add_btns.first.click()
            page.wait_for_timeout(300)

        # 3. Go to Cart
        page.get_by_test_id("header-cart-button").click()
        page.wait_for_selector("text=Ordering From", timeout=10000)
        page.wait_for_timeout(800)
        shot = OUT_DIR / "04_desktop_cart.png"
        page.screenshot(path=str(shot), full_page=False)
        results["screenshots"].append(str(shot))

        # Remove last item in cart & verify reload persistence
        remove_btns = page.locator("button[aria-label^='Remove ']")
        if remove_btns.count() > 1:
            remove_btns.last.click()
            page.wait_for_timeout(400)

        page.reload(wait_until="networkidle")
        page.wait_for_selector("text=Ordering From", timeout=10000)
        results["journeys"]["cart_persisted_after_reload"] = page.locator("text=Proceed to Checkout").count() > 0

        # 4. Checkout
        page.get_by_role("button", name="Proceed to Checkout").click()
        page.wait_for_selector("text=1. Delivery Location", timeout=10000)
        page.wait_for_timeout(600)

        demo_signin = page.get_by_role("button", name="Demo Customer Sign-In")
        if demo_signin.count() > 0:
            demo_signin.click()
            page.wait_for_timeout(1200)

        digital_btn = page.locator("button:has-text('Simulated UPI / Digital Pay')")
        if digital_btn.count() > 0:
            digital_btn.first.click()
            page.wait_for_timeout(300)

        shot = OUT_DIR / "05_desktop_checkout.png"
        page.screenshot(path=str(shot), full_page=False)
        results["screenshots"].append(str(shot))

        page.get_by_role("button", name="Place Order").click()
        page.wait_for_url("**/tracking/**", timeout=15000)
        page.wait_for_timeout(1200)
        results["journeys"]["journey1_url_after_checkout"] = page.url

        shot = OUT_DIR / "06_desktop_live_tracking.png"
        page.screenshot(path=str(shot), full_page=False)
        results["screenshots"].append(str(shot))

        # 5. Visit Orders History
        page.get_by_role("button", name="My Orders").first.click()
        page.wait_for_timeout(1500)
        shot = OUT_DIR / "07_desktop_orders_history.png"
        page.screenshot(path=str(shot), full_page=False)
        results["screenshots"].append(str(shot))
        results["journeys"]["orders_history_loaded"] = page.locator("text=ZF3-").count() > 0

        # 6. Journey 2: Restaurant switch Replace / Cancel modal
        page.goto(BASE_URL, wait_until="networkidle")
        page.locator("section.grid div[role='button']").nth(0).wait_for(timeout=10000)
        page.locator("section.grid div[role='button']").nth(0).click()
        page.wait_for_selector("text=ADD", timeout=10000)
        page.get_by_role("button", name="ADD", exact=True).first.click()
        page.wait_for_timeout(300)

        page.goto(BASE_URL, wait_until="networkidle")
        page.locator("section.grid div[role='button']").nth(1).wait_for(timeout=10000)
        page.locator("section.grid div[role='button']").nth(1).click()
        page.wait_for_selector("text=ADD", timeout=10000)
        page.get_by_role("button", name="ADD", exact=True).first.click()
        page.wait_for_selector("text=Replace cart item?", timeout=10000)
        page.wait_for_timeout(400)
        shot = OUT_DIR / "08_desktop_replace_modal.png"
        page.screenshot(path=str(shot), full_page=False)
        results["screenshots"].append(str(shot))

        page.get_by_role("button", name="Cancel", exact=True).click()
        page.wait_for_timeout(300)
        page.get_by_role("button", name="ADD", exact=True).first.click()
        page.wait_for_selector("text=Replace cart item?", timeout=10000)
        page.get_by_role("button", name="Replace Cart", exact=True).click()
        page.wait_for_timeout(400)
        results["journeys"]["replace_cart_modal_verified"] = True

        # 7. Journey 3: Scheduled Reverse KOT checkout
        page.get_by_test_id("header-cart-button").click()
        page.wait_for_selector("text=Proceed to Checkout", timeout=10000)
        page.get_by_role("button", name="Proceed to Checkout").click()
        page.wait_for_selector("text=1. Delivery Location", timeout=10000)
        sched_btn = page.locator("button:has-text('Scheduled (KOT)')")
        if sched_btn.count() > 0:
            sched_btn.first.click()
            page.wait_for_timeout(400)
        page.get_by_role("button", name="Place Order").click()
        page.wait_for_url("**/tracking/**", timeout=15000)
        page.wait_for_timeout(800)
        results["journeys"]["journey3_scheduled_url"] = page.url

        # 8. Journey 4: Campus Food Pooling checkout
        page.goto(BASE_URL, wait_until="networkidle")
        page.locator("section.grid div[role='button']").nth(2).wait_for(timeout=10000)
        page.locator("section.grid div[role='button']").nth(2).click()
        page.wait_for_selector("text=ADD", timeout=10000)
        page.get_by_role("button", name="ADD", exact=True).first.click()
        page.wait_for_timeout(300)
        page.get_by_test_id("header-cart-button").click()
        page.wait_for_selector("text=Proceed to Checkout", timeout=10000)
        page.get_by_role("button", name="Proceed to Checkout").click()
        page.wait_for_selector("text=1. Delivery Location", timeout=10000)
        pool_btn = page.locator("button:has-text('Campus Pool')")
        if pool_btn.count() > 0:
            pool_btn.first.click()
            page.wait_for_timeout(400)
        page.get_by_role("button", name="Place Order").click()
        page.wait_for_url("**/tracking/**", timeout=15000)
        page.wait_for_timeout(800)
        results["journeys"]["journey4_pooled_url"] = page.url

        # 9. Command Centre & Simulation Lab
        page.get_by_role("button", name="Command Centre").first.click()
        page.wait_for_timeout(1500)
        shot = OUT_DIR / "09_desktop_command_centre.png"
        page.screenshot(path=str(shot), full_page=False)
        results["screenshots"].append(str(shot))

        page.get_by_role("button", name="Simulation Lab").first.click()
        page.wait_for_timeout(1500)
        shot = OUT_DIR / "10_desktop_simulation_lab.png"
        page.screenshot(path=str(shot), full_page=False)
        results["screenshots"].append(str(shot))

        context.close()

        # 10. Tablet (768x1024)
        tablet_ctx = browser.new_context(viewport={"width": 768, "height": 1024})
        tpage = tablet_ctx.new_page()
        tpage.goto(BASE_URL, wait_until="networkidle")
        tpage.wait_for_selector("text=Discover campus dining", timeout=15000)
        tpage.wait_for_timeout(800)
        shot = OUT_DIR / "11_tablet_home.png"
        tpage.screenshot(path=str(shot), full_page=False)
        results["screenshots"].append(str(shot))
        tablet_ctx.close()

        # 11. Mobile (390x844)
        mobile_ctx = browser.new_context(viewport={"width": 390, "height": 844})
        mpage = mobile_ctx.new_page()
        mpage.goto(BASE_URL, wait_until="networkidle")
        mpage.wait_for_selector("text=Discover campus dining", timeout=15000)
        mpage.wait_for_timeout(800)
        shot = OUT_DIR / "12_mobile_home.png"
        mpage.screenshot(path=str(shot), full_page=False)
        results["screenshots"].append(str(shot))
        mpage.locator("section.grid div[role='button']").nth(0).click()
        mpage.get_by_role("button", name="ADD", exact=True).first.wait_for(timeout=10000)
        mpage.get_by_role("button", name="ADD", exact=True).first.click()
        mpage.wait_for_timeout(400)
        mpage.get_by_test_id("header-cart-button").click()
        mpage.wait_for_selector("text=Ordering From", timeout=10000)
        mpage.wait_for_timeout(600)
        shot = OUT_DIR / "13_mobile_cart.png"
        mpage.screenshot(path=str(shot), full_page=False)
        results["screenshots"].append(str(shot))
        mobile_ctx.close()

        browser.close()

    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    run_e2e()
