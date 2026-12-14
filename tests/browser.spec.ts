import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { join } from "node:path";
const sizes = [320, 375, 768, 1024, 1440, 1920];
async function check(page: Page, name: string) {
  await page.waitForLoadState("load");
  await expect(page.locator("main")).toBeVisible();
  await expect(page.getByText("We couldn’t load this view")).toHaveCount(0);
  for (const width of sizes) {
    await page.setViewportSize({ width, height: 960 });
    await page.waitForTimeout(100);
    expect
      .soft(
        await page.evaluate(() => document.documentElement.scrollWidth),
        name + " width " + width,
      )
      .toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 1440, height: 960 });
}
async function shot(page: Page, name: string, width = 1536) {
  await page.setViewportSize({ width, height: 1024 });
  await page.waitForTimeout(500);
  if (process.env.QA_OUTPUT)
    await page.screenshot({ path: join(process.env.QA_OUTPUT, name + ".png") });
}
async function access(p: Page) {
  const results = await new AxeBuilder({ page: p })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  for (const x of results.violations)
    console.log(x.id, x.impact, x.nodes[0]?.target, x.nodes[0]?.failureSummary);
  expect
    .soft(
      results.violations
        .filter((x) => x.impact === "critical" || x.impact === "serious")
        .map((v) => v.id),
    )
    .toEqual([]);
}
async function practice(p: Page) {
  await p.goto("/login");
  await p.getByText("Open practice account").click();
  await expect(p).toHaveURL(/dashboard$/, { timeout: 30000 });
}
test("Public pages, prices, charts, comparison, mobile layout and projection", async ({
  page: p,
}) => {
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (["error", "warning"].includes(m.type()))
      errors.push(m.text().slice(0, 160));
  });
  const res = await p.goto("/");
  expect(res?.status()).toBe(200);
  expect(res?.headers()["content-security-policy"]).toContain(
    "frame-ancestors 'none'",
  );
  expect(res?.headers()["x-content-type-options"]).toBe("nosniff");
  await expect(p).toHaveTitle(/Veylora Capital/);
  await expect(p.getByText("$300", { exact: true })).toBeVisible();
  await expect(p.getByText("Demo data")).toHaveCount(0);
  await check(p, "home");
  await access(p);
  await shot(p, "home");
  await shot(p, "mobile", 375);
  await p.getByRole("button", { name: "Next slide" }).click();
  await expect(p.getByText("Global markets.")).toBeVisible();
  await p.getByLabel("Display currency").selectOption("EUR");
  await expect(p.locator(".planRow strong").first()).toContainText("€");
  await p.getByRole("link", { name: "Compare plans" }).first().click();
  await p.locator("main select").first().selectOption("7");
  await expect(p.locator("article").first()).toContainText("Capital");
  await check(p, "comparison");
  await p.goto("/calculator");
  await p.getByLabel("Initial investment").fill("500");
  await p.getByLabel("Monthly contribution").fill("0");
  await p.getByLabel("Duration").fill("1");
  await p.getByLabel("Assumed annual").fill("5");
  await p.getByLabel("Annual fee").fill("0");
  await p.getByLabel("Compounding").selectOption("1");
  await expect(p.locator("main h2").first()).toHaveText("$525.00");
  await check(p, "calculator");
  await p.goto("/markets");
  await p.getByRole("button", { name: "1M", exact: true }).click();
  await expect(p.locator("canvas").first()).toBeAttached();
  await p.getByRole("button", { name: "Gold", exact: true }).click();
  await expect(p.locator("main h2").first()).toHaveText("Gold");
  await check(p, "markets");
  expect(errors).toEqual([]);
});
test("Sessions, ledger, withdrawal hold, receipts, investment, support, notifications and privacy", async ({
  page: p,
}) => {
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (["error", "warning"].includes(m.type()))
      errors.push(m.text().slice(0, 160));
  });
  await practice(p);
  await expect(p.locator(".balance")).toContainText("$11,500.00");
  await check(p, "investor");
  await access(p);
  await shot(p, "dashboard", 1440);
  await shot(p, "investor-mobile", 375);
  await p.getByLabel("Hide balance").click();
  await expect(p.locator(".balance")).not.toContainText("11,500");
  await p.getByLabel("Show balance").click();
  await p.getByLabel("Toggle sidebar").click();
  await expect(p.locator(".rail")).toBeVisible();
  await p.setViewportSize({ width: 1440, height: 960 });
  await p.goto("/dashboard/invest/1");
  await p.getByLabel("Amount in USD").fill("300");
  await p.getByText("Review investment").click();
  await p.getByText("Confirm investment").click();
  await expect(p).toHaveURL(/transactions$/);
  await expect(p.locator(".balance")).toContainText("$11,200.00");
  await p.goto("/dashboard/withdraw");
  await p.getByLabel("Amount in USD").fill("100");
  await p.getByText("Review withdrawal").click();
  await p.getByText("Confirm withdrawal").click();
  await expect(p).toHaveURL(/transactions$/);
  await expect(p.locator(".balance")).toContainText("$11,100.00");
  await p.goto("/dashboard/deposit");
  await p.getByText("Review deposit").click();
  await p.getByText("Confirm deposit").click();
  await expect(p).toHaveURL(/transactions$/);
  await p.getByLabel("Status", { exact: true }).selectOption("pending");
  await expect(p.locator(".receipt")).toHaveCount(2);
  const download = p.waitForEvent("download");
  await p.getByText("Download CSV").click();
  expect((await download).suggestedFilename()).toMatch(/csv/);
  await check(p, "transactions");
  await p.goto("/dashboard/support");
  await p.getByLabel("Subject").fill("Practice session");
  await p
    .getByLabel("Message", { exact: true })
    .fill("Please review my deposit.");
  await p.getByText("Create ticket").click();
  await expect(p.locator(".message")).toContainText("Please review");
  await p.getByLabel("Message", { exact: true }).fill("More information");
  await p.getByText("Send message").click();
  await expect(p.locator(".message")).toHaveCount(2);
  await p.goto("/dashboard/notifications");
  await p.getByText("Mark read").first().click();
  await expect(p.getByText("Mark unread")).toHaveCount(1);
  await p.goto("/admin");
  await expect(p).toHaveURL(/admin-login$/);
  await p.goto("/dashboard/security");
  await p.getByText("Revoke all sessions").click();
  await expect(p).toHaveURL(/login$/);
  await p.goto("/dashboard");
  await expect(p).toHaveURL(/login$/);
  expect(errors).toEqual([]);
});
test("API boundary and session cookie attributes", async ({
  request,
  baseURL,
}) => {
  const headers = { Origin: baseURL! };
  expect(
    (
      await request.post("/api/action", { headers, data: { action: "kyc" } })
    ).status(),
  ).toBe(401);
  expect(
    (
      await request.post("/api/auth", { data: { action: "practice" } })
    ).status(),
  ).toBe(403);
  const r = await request.post("/api/auth", {
    headers,
    data: { action: "practice" },
  });
  expect(r.status()).toBe(200);
  expect(r.headers()["set-cookie"]).toMatch(/HttpOnly/i);
  expect(r.headers()["set-cookie"]).toMatch(/SameSite=lax/i);
  expect(
    (
      await request.post("/api/action", {
        headers,
        data: {
          action: "investment",
          plan: 1,
          amount: "299.99",
          request: crypto.randomUUID(),
        },
      })
    ).status(),
  ).toBe(400);
  expect(
    (
      await request.post("/api/action", {
        headers,
        data: { action: "announce", body: "Forbidden" },
      })
    ).status(),
  ).toBe(400);
  expect(
    (await request.post("/api/webhooks/bank", { data: {} })).status(),
  ).toBe(403);
  expect((await request.get("/api/markets?symbol=UNKNOWN")).status()).toBe(404);
  const result = await request.get("/dashboard");
  expect(result.headers()["x-robots-tag"]).toContain("noindex");
  expect(result.headers()["cache-control"]).toContain("no-store");
});
test("Published in-app routes resolve and fit all six widths", async ({
  page: p,
}) => {
  for (const slug of [
    "about",
    "portfolios",
    "plans",
    "performance",
    "how-it-works",
    "risk",
    "support",
    "contact",
    "privacy",
    "terms",
    "withdrawal-policy",
    "faq",
    "security",
    "register",
    "login",
    "recover",
    "portfolios/1",
  ]) {
    const r = await p.goto("/" + slug);
    expect(r?.status()).toBe(200);
    await check(p, slug);
  }
  await practice(p);
  for (const slug of [
    "investments",
    "settings",
    "security",
    "invest/1",
    "wallet",
    "withdraw",
    "deposit",
    "notifications",
    "support",
    "portfolios",
    "markets",
  ]) {
    await p.goto("/dashboard/" + slug);
    await check(p, slug);
  }
});
