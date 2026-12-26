import json
import shutil
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE_URL = "http://127.0.0.1:5173"
RAW_DIR = Path("video_deliverables/live_sim_raw")
OUT_VIDEO = Path("video_deliverables/final_out/ZestFlow_3_Live_Simulation_Tracking.webm")


def main() -> None:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    OUT_VIDEO.parent.mkdir(parents=True, exist_ok=True)

    timeline_samples = []
    with sync_playwright() as p:
        try:
            browser = p.chromium.launch(headless=True, channel="msedge")
        except Exception:
            browser = p.chromium.launch(headless=True, channel="chrome")
        ctx = browser.new_context(
            viewport={"width": 1280, "height": 720},
            record_video_dir=str(RAW_DIR),
            record_video_size={"width": 1280, "height": 720},
        )
        page = ctx.new_page()

        # 1. Open Home & select custom delivery coordinates ("ECIL X Roads")
        page.goto(BASE_URL, wait_until="networkidle")
        page.get_by_test_id("header-location-button").click()
        page.wait_for_selector("text=Select Delivery Location", timeout=10000)
        page.locator("input[placeholder*='Search landmark']").fill("ECIL")
        page.wait_for_selector("text=ECIL X Roads", timeout=10000)
        page.locator("button:has-text('ECIL X Roads')").first.click()
        page.wait_for_timeout(1000)

        # 2. Open first restaurant ("Shah Ghouse Kitchen" or first card) & add 2 dishes
        page.locator("section.grid div[role='button']").nth(0).click()
        page.get_by_role("button", name="ADD", exact=True).first.wait_for(timeout=10000)
        add_btns = page.get_by_role("button", name="ADD", exact=True)
        add_btns.nth(0).click()
        page.wait_for_timeout(300)
        add_btns = page.get_by_role("button", name="ADD", exact=True)
        if add_btns.count() > 0:
            add_btns.nth(0).click()
            page.wait_for_timeout(300)

        # 3. Cart -> Checkout -> Demo Sign-In -> Place Order
        page.get_by_test_id("header-cart-button").click()
        page.wait_for_selector("text=Proceed to Checkout", timeout=10000)
        page.get_by_role("button", name="Proceed to Checkout").click()
        page.wait_for_selector("text=1. Delivery Location", timeout=10000)

        demo_btn = page.get_by_role("button", name="Demo Customer Sign-In")
        if demo_btn.count() > 0:
            demo_btn.click()
            page.wait_for_timeout(1000)

        page.get_by_role("button", name="Place Order").click()
        page.wait_for_url("**/tracking/ZFO-*", timeout=15000)
        order_id = page.url.split("/tracking/")[-1].split("?")[0]

        # 4. Watch continuous rider movement & automatic progression up to 65s
        page.wait_for_selector("text=Live Delivery Map", timeout=10000)
        delivered = False
        for sec in range(0, 120, 3):
            body_text = page.locator("main aside").inner_text()
            lines = [ln.strip() for ln in body_text.splitlines() if ln.strip()]
            timeline_samples.append({"t_sec": sec, "summary": " | ".join(lines[:10])})
            if page.locator("text=Order Delivered").count() > 0:
                delivered = True
                page.wait_for_timeout(2000)
                break
            page.wait_for_timeout(3000)

        # 5. Verify same ZFO order in Fleet Command Centre
        page.get_by_role("button", name="Command Centre").first.click()
        page.wait_for_timeout(2500)
        cc_has_order = page.locator(f"text={order_id}").count() > 0

        # 6. Verify in Customer Order History
        page.get_by_role("button", name="My Orders").first.click()
        page.wait_for_timeout(2000)
        orders_has_order = page.locator(f"text={order_id}").count() > 0

        video_path = page.video.path() if page.video else None
        ctx.close()
        browser.close()

    if video_path and Path(video_path).exists():
        shutil.copyfile(video_path, OUT_VIDEO)
        shutil.rmtree(RAW_DIR, ignore_errors=True)

    print(
        json.dumps(
            {
                "order_id": order_id,
                "delivered_automatically": delivered,
                "command_centre_shows_order": cc_has_order,
                "orders_history_shows_order": orders_has_order,
                "video_file": str(OUT_VIDEO),
                "video_bytes": OUT_VIDEO.stat().st_size if OUT_VIDEO.exists() else 0,
                "samples_count": len(timeline_samples),
                "first_sample": timeline_samples[0] if timeline_samples else None,
                "last_sample": timeline_samples[-1] if timeline_samples else None,
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
