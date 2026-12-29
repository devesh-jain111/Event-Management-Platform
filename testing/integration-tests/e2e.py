"""End-to-end browser test: drives the real Next.js frontend against the real Express API + MongoDB.
Usage: python3 e2e.py [FRONTEND_URL] [SCREENSHOT_DIR]
Requires seeded demo data (npm run seed in backend) and `pip install playwright`.
"""
import sys, time, re, os
from playwright.sync_api import sync_playwright, expect

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3000"
SHOTS = sys.argv[2] if len(sys.argv) > 2 else "docs/screenshots"
os.makedirs(SHOTS, exist_ok=True)
results = []

def step(name):
    def deco(fn):
        def run(*a):
            t = time.time()
            try:
                fn(*a); results.append((name, "PASS", round(time.time() - t, 1), ""))
            except Exception as e:
                results.append((name, "FAIL", round(time.time() - t, 1), str(e).splitlines()[0][:200])); raise
        return run
    return deco

def shot(page, name):
    page.wait_for_timeout(600)
    page.screenshot(path=f"{SHOTS}/{name}.png", full_page=False)

def login(page, email, pw="Demo@12345"):
    page.goto(f"{BASE}/login")
    page.get_by_label("Email").fill(email)
    page.get_by_label("Password").fill(pw)
    page.get_by_role("button", name="Log in").click()

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/bin/chromium", args=["--no-sandbox"])
    ctx = browser.new_context(viewport={"width": 1440, "height": 900})
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    stamp = str(int(time.time()))
    email = f"e2e{stamp}@example.test"

    @step("Landing page loads live events from API")
    def t1():
        page.goto(BASE); expect(page.locator(".event-card").first).to_be_visible(timeout=15000); shot(page, "01-landing")
        page.locator("#explore").scroll_into_view_if_needed(); shot(page, "02-landing-live-events")
    t1()

    @step("Events listing: search + category filter")
    def t2():
        page.goto(f"{BASE}/events"); expect(page.locator(".event-card").first).to_be_visible(timeout=15000); shot(page, "03-events-listing")
        page.get_by_role("button", name="Music", exact=True).click()
        expect(page.locator(".event-card")).to_have_count(1, timeout=10000)
        page.get_by_role("button", name="All", exact=True).click()
        page.get_by_label("Search events").fill("summit"); page.get_by_role("button", name="Search").click()
        expect(page.locator(".event-card h3")).to_have_text(["Future of AI Summit 2027"], timeout=10000)
        shot(page, "04-events-search")
        page.get_by_label("Search events").fill("zzzznomatch"); page.get_by_role("button", name="Search").click()
        expect(page.get_by_text("No events found")).to_be_visible(timeout=10000); shot(page, "05-empty-state")
    t2()

    @step("Register new attendee (role forced to attendee)")
    def t3():
        page.goto(f"{BASE}/register"); shot(page, "06-register")
        page.get_by_label("Full name").fill("E2E Tester"); page.get_by_label("Email").fill(email)
        page.locator("input[autocomplete=new-password]").first.fill("Password123"); page.get_by_label("Confirm password").fill("Password123")
        page.get_by_role("button", name="Create account").click()
        expect(page).to_have_url(re.compile(r"/dashboard$"), timeout=15000)
        expect(page.get_by_text("ATTENDEE DASHBOARD")).to_be_visible()
    t3()

    @step("Book a free event and see confirmation + tickets")
    def t4():
        page.goto(f"{BASE}/events?q=Founders"); page.locator(".event-card").first.click()
        expect(page.get_by_role("heading", name="Founders Breakfast Meetup")).to_be_visible(timeout=15000); shot(page, "07-event-details")
        page.get_by_role("button", name="Reserve free ticket").click()
        expect(page.get_by_text("Booking confirmed")).to_be_visible(timeout=15000); shot(page, "08-booking-confirmed")
    t4()

    @step("Duplicate booking blocked in UI")
    def t5():
        page.goto(f"{BASE}/events?q=Founders"); page.locator(".event-card").first.click()
        expect(page.get_by_text("You're going!")).to_be_visible(timeout=15000)
    t5()

    @step("Paid event: demo payment decline, then success")
    def t6():
        page.goto(f"{BASE}/events?q=Yoga"); page.locator(".event-card").first.click()
        expect(page.get_by_text("Demo checkout")).to_be_visible(timeout=15000)
        page.get_by_label("Card number").fill("4111 1111 1111 0000"); page.get_by_role("button", name=re.compile("Pay")).click()
        expect(page.get_by_text("Demo payment declined")).to_be_visible(timeout=10000); shot(page, "09-demo-payment-declined")
        page.get_by_label("Card number").fill("4242 4242 4242 4242"); page.get_by_role("button", name=re.compile("Pay")).click()
        expect(page.get_by_text("Booking confirmed")).to_be_visible(timeout=15000)
    t6()

    ticket_code = {}
    @step("QR ticket page renders")
    def t7():
        page.goto(f"{BASE}/dashboard")
        page.locator(".card", has_text="Founders Breakfast Meetup").get_by_role("link", name="View tickets").click()
        page.locator("a[href^='/tickets/']").first.click()
        expect(page.get_by_alt_text(re.compile("QR code"))).to_be_visible(timeout=15000)
        ticket_code["v"] = page.locator("p.font-mono").first.inner_text().strip(); shot(page, "10-qr-ticket")
    t7()

    @step("Attendee dashboard lists bookings; cancel paid booking with demo refund")
    def t8():
        page.goto(f"{BASE}/dashboard"); expect(page.get_by_text("Sunrise Yoga Retreat")).to_be_visible(timeout=15000); shot(page, "11-attendee-dashboard")
        page.once("dialog", lambda d: d.accept())
        page.locator(".card", has_text="Sunrise Yoga Retreat").get_by_role("button", name="Cancel").click()
        expect(page.get_by_text(re.compile("Demo refund of"))).to_be_visible(timeout=15000)
    t8()

    @step("Attendee requests organizer access")
    def t9():
        page.get_by_label("Organization").fill("E2E Events Co"); page.get_by_role("button", name="Request access").click()
        expect(page.get_by_text("pending admin review")).to_be_visible(timeout=10000)
    t9()

    @step("Attendee blocked from organizer/admin pages")
    def t10():
        page.goto(f"{BASE}/admin"); expect(page.get_by_text("Access denied")).to_be_visible(timeout=15000)
    t10()

    ctx2 = browser.new_context(viewport={"width": 1440, "height": 900}); org = ctx2.new_page()
    @step("Organizer logs in, creates, edits an event")
    def t11():
        login(org, "organizer@eventify.demo"); expect(org).to_have_url(re.compile(r"/organizer$"), timeout=15000)
        expect(org.locator("table")).to_be_visible(timeout=15000); shot(org, "12-organizer-dashboard")
        org.get_by_role("link", name="+ Create event").click()
        org.get_by_label("Event title").fill(f"E2E Launch Party {stamp}")
        org.get_by_label("Description").fill("An event created by the automated end-to-end test.")
        org.get_by_label("Venue", exact=True).fill("Test Hall"); org.get_by_label("City", exact=True).fill("Chennai")
        org.get_by_label("Starts").fill("2027-06-01T18:00"); org.get_by_label("Ends").fill("2027-06-01T22:00")
        org.get_by_label("Capacity").fill("2"); shot(org, "13-create-event")
        org.get_by_role("button", name="Create event").click()
        expect(org.get_by_role("heading", name=f"E2E Launch Party {stamp}")).to_be_visible(timeout=15000)
        org.goto(BASE + org.locator("a[href$='/edit']").first.get_attribute("href"))
        org.get_by_label("City", exact=True).fill("Kochi")
        org.get_by_role("button", name="Save changes").click()
        expect(org.get_by_text("Kochi")).to_be_visible(timeout=15000)
    t11()

    @step("Organizer checks in the attendee's ticket; second check-in rejected")
    def t12():
        org.goto(f"{BASE}/organizer/check-in"); org.get_by_label("Ticket code").fill(ticket_code["v"])
        org.get_by_role("button", name="Check in").click()
        expect(org.get_by_text("checked in to")).to_be_visible(timeout=10000); shot(org, "14-check-in-success")
        org.get_by_label("Ticket code").fill(ticket_code["v"]); org.get_by_role("button", name="Check in").click()
        expect(org.get_by_text("already checked in")).to_be_visible(timeout=10000)
    t12()

    @step("Organizer views attendees list")
    def t13():
        org.goto(f"{BASE}/organizer"); org.locator("tr", has_text="Founders Breakfast Meetup").get_by_role("link", name="Attendees").click()
        expect(org.get_by_text("E2E Tester")).to_be_visible(timeout=15000); shot(org, "15-attendees")
    t13()

    @step("Organizer deletes the test event")
    def t14():
        org.goto(f"{BASE}/organizer"); org.once("dialog", lambda d: d.accept())
        org.locator("tr", has_text=f"E2E Launch Party {stamp}").get_by_role("button", name="Delete").click()
        expect(org.get_by_text("Event deleted")).to_be_visible(timeout=10000)
    t14()

    ctx3 = browser.new_context(viewport={"width": 1440, "height": 900}); adm = ctx3.new_page()
    @step("Admin approves organizer request")
    def t15():
        login(adm, "admin@eventify.demo"); expect(adm).to_have_url(re.compile(r"/admin$"), timeout=15000)
        expect(adm.get_by_text("E2E Events Co")).to_be_visible(timeout=15000); shot(adm, "16-admin-dashboard")
        adm.locator(".card", has_text="E2E Events Co").get_by_role("button", name="Approve").click()
        expect(adm.get_by_text("approved as an organizer")).to_be_visible(timeout=10000)
        adm.get_by_role("button", name="Users").click(); expect(adm.get_by_text(email)).to_be_visible(timeout=10000); shot(adm, "17-admin-users")
    t15()

    @step("Promoted user now sees organizer dashboard")
    def t16():
        page.goto(f"{BASE}/organizer"); expect(page.get_by_text("ORGANIZER DASHBOARD")).to_be_visible(timeout=15000)
    t16()

    mob = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True).new_page()
    @step("Responsive mobile navigation")
    def t17():
        mob.goto(BASE); expect(mob.locator(".event-card").first).to_be_visible(timeout=15000); shot(mob, "18-mobile-landing")
        mob.get_by_label("Toggle menu").click(); expect(mob.locator(".nav-links").get_by_role("link", name="Explore", exact=True)).to_be_visible(); shot(mob, "19-mobile-menu")
        mob.locator(".nav-links").get_by_role("link", name="Explore", exact=True).click(); expect(mob).to_have_url(re.compile("/events"))
    t17()

    browser.close()
    print("\n| # | Step | Result | Time (s) |\n|---|---|---|---|")
    for i, (n, r, t, e) in enumerate(results, 1):
        print(f"| {i} | {n} | {r} | {t} |" + (f" {e}" if e else ""))
    print(f"\nUncaught browser errors: {len(errors)}"); [print(" -", e) for e in errors]
