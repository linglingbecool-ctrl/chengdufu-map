// Exercise the curator page with a synthetic submission and an isolated cloud service.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("/Users/lingling/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright");
const root = path.join(__dirname, "..");

async function check(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: 800 } });
  const item = { id: "fixture", pointName: "测试点位", status: "pending", consentToPublish: true, rightsConfirmed: true };
  const writes = [], errors = [];
  let finish;
  page.on("pageerror", error => errors.push(error.message));
  page.on("dialog", async dialog => { errors.push("native dialog"); await dialog.dismiss(); });
  await page.exposeFunction("testCloudCall", async ({ name, data }) => {
    if (name === "getReviewQueue") return { result: { ok: true, items: [{ ...item }] } };
    if (name === "reviewContribution") {
      writes.push(data);
      return new Promise(resolve => {
        finish = result => {
          if (result.ok) item.status = data.decision;
          resolve({ result });
        };
      });
    }
    return { result: { ok: true, pv: 0, uv: 0, days: [], pages: [] } };
  });
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/cloudbase.full.js")) {
      return route.fulfill({ contentType: "text/javascript", body: "window.cloudbase={init:()=>({auth:{signInAnonymously:async()=>({})},callFunction:window.testCloudCall})};" });
    }
    if (url.host === "review.invalid" && ["/admin.html", "/admin.js", "/admin.css"].includes(url.pathname)) {
      const type = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css" }[path.extname(url.pathname)];
      return route.fulfill({ contentType: type, body: fs.readFileSync(path.join(root, url.pathname.slice(1))) });
    }
    return route.fulfill({ status: 204 });
  });
  try {
    await page.goto("https://review.invalid/admin.html");
    const card = page.locator(".review-card");
    const button = name => card.getByRole("button", { name, exact: true });
    const note = card.locator("textarea");
    const status = card.locator(".card-status");
    await note.fill("本地测试备注");
    await button("不予公开").click();
    await button("确认不予公开").waitFor();
    await button("取消").click();
    assert.deepEqual(writes, []);
    assert.equal(await note.inputValue(), "本地测试备注");
    await button("批准公开").click();
    await button("确认批准公开").waitFor();
    assert.match(await status.textContent(), /测试点位/);
    assert.equal(await button("取消").evaluate(b => document.activeElement === b), true);
    assert.deepEqual(writes, []);
    await button("确认批准公开").click();
    await page.waitForFunction(() => document.querySelector(".review-card [data-decision=approved]").disabled);
    assert.match(await status.textContent(), /正在执行/);
    assert.deepEqual(writes, [{ submissionId: "fixture", decision: "approved", note: "本地测试备注" }]);
    finish({ ok: false, message: "测试服务暂不可用" });
    await card.getByText("操作失败：测试服务暂不可用").waitFor();
    assert.equal(await note.inputValue(), "本地测试备注");
    await button("批准公开").click();
    await button("确认批准公开").click();
    await page.waitForFunction(() => document.querySelector(".review-card [data-decision=approved]").disabled);
    finish({ ok: true });
    await page.locator("#reviewOutcome").getByText(/已批准公开/).waitFor();
    await card.getByText("本条投稿已完成终审", { exact: false }).waitFor();
    assert.equal(await button("批准公开").count(), 0);
    assert.equal(writes.length, 2);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    for (const width of [390, 1280]) await check(browser, width);
    console.log("PASS card confirmation, cancel, service error, retry and successful review at mobile and desktop widths");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
