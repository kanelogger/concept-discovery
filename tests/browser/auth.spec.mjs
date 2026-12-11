import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test as base, expect } from "@playwright/test";
import { authHTTPSFixture, card, fragment, owner } from "../service/auth-https-fixture.mjs";

const test = base.extend({
  service: async ({}, use) => {
    const service = await authHTTPSFixture({ getShareMaterial: () => ({
      title: "转发给朋友的标题", description: "自动生成的转发摘要", cover: new URL("../../web/share-cover.png", import.meta.url),
    }), wechatShare: {
      sign: async url => ({ appId: "wx0123456789abcdef", timestamp: 1, nonceStr: "fixture", signature: url }),
      sdk: async () => Buffer.from(`
        let ready;
        window.wx = {
          ready(fn) { ready = fn; },
          error() {},
          config(data) { window.wechatConfig = data; ready(); },
          updateAppMessageShareData({ success, fail, ...data }) { window.wechatFriend = data; success(); },
          updateTimelineShareData({ success, fail, ...data }) { window.wechatTimeline = data; success(); },
        };
      `),
    } });
    try { await use(service); }
    finally { await service.close(); }
  },
});

test.use({
  ignoreHTTPSErrors: true,
  launchOptions: { ignoreDefaultArgs: ["--disable-back-forward-cache"] },
});

test.beforeAll(() => {
  execFileSync(process.execPath, [fileURLToPath(new URL("../../scripts/build-web.mjs", import.meta.url))], { stdio: "pipe" });
});

async function login(page) {
  await page.getByLabel("用户名", { exact: true }).fill(owner.username);
  const password = page.getByLabel("密码", { exact: true });
  await password.fill(owner.password);
  await password.press("Enter");
}

const readerURL = (service) => service.url + "/?id=" + card.id + "&tag=learning#" + fragment;

test("the owner copies and revokes a card link that opens in a separate mobile context", async ({ page, service, context, browser }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: service.url });
  service.shareFixture.markdown = "\n\n![配图](assets/share.png)";
  await page.goto(readerURL(service));
  await login(page);
  await page.getByRole("button", { name: "分享", exact: true }).click();
  await expect(page.getByText("转发给朋友的标题", { exact: true })).toBeVisible();
  await expect(page.getByText("自动生成的转发摘要", { exact: true })).toBeVisible();
  await expect(page.locator("#card-share-panel").getByRole("textbox")).toHaveCount(0);
  await page.getByRole("button", { name: "创建分享链接" }).click();
  const field = page.getByLabel("分享链接", { exact: true });
  await expect(field).toHaveValue(/\/share\/[a-f0-9]{32}#[\w-]{43}$/);
  const url = await field.inputValue();
  await page.getByRole("button", { name: "复制链接" }).click();
  await expect(page.getByText("已复制链接", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);
  await page.evaluate(() => Object.defineProperty(navigator.clipboard, "writeText", {
    value: () => Promise.reject(new Error("Clipboard blocked by browser")),
  }));
  await page.getByRole("button", { name: "复制链接" }).click();
  await expect(page.getByText("自动复制失败，请手动复制已选中的链接。")).toBeVisible();
  expect(await field.evaluate(input => input.value.slice(input.selectionStart, input.selectionEnd))).toBe(url);

  const visitor = await browser.newContext({
    ignoreHTTPSErrors: true, viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true,
    userAgent: "Mozilla/5.0 MicroMessenger/8.0",
  });
  try {
    const phone = await visitor.newPage();
    let bodyReads = 0;
    let failNextWithGateway = false;
    await phone.route("**/api/card-share/read", route => {
      bodyReads++;
      if (bodyReads === 1) return route.abort("connectionreset");
      if (failNextWithGateway) {
        failNextWithGateway = false;
        return route.fulfill({ status: 502, contentType: "text/html", body: "<h1>Bad Gateway</h1>" });
      }
      return route.continue();
    });
    const entry = new URL(url);
    entry.searchParams.set("from", "friend");
    await phone.route("https://share-source.example/", route => route.fulfill({
      contentType: "text/html; charset=utf-8", body: `<meta name="viewport" content="width=device-width, initial-scale=1"><a href="${entry.href}">打开知识卡</a>`,
    }));
    await phone.goto("https://share-source.example/");
    await phone.getByRole("link", { name: "打开知识卡" }).click({ timeout: 10000 });
    await expect(phone.getByRole("heading", { name: card.title, exact: true })).toBeVisible();
    await expect(phone.getByText(card.body)).toBeVisible();
    expect(bodyReads).toBe(2);
    await expect.poll(() => phone.evaluate(() => window.wechatFriend?.title)).toBe("转发给朋友的标题");
    await expect(phone.getByText("微信转发样式已就绪，可用右上角菜单转发。")).toBeVisible();
    const configured = await phone.evaluate(() => ({ friend: window.wechatFriend, timeline: window.wechatTimeline, config: window.wechatConfig }));
    expect(configured.friend.desc).toBe("自动生成的转发摘要");
    expect(configured.friend.link).toBe(url);
    expect(configured.timeline.title).toBe(configured.friend.title);
    expect(configured.timeline.imgUrl).toBe(configured.friend.imgUrl);
    expect(configured.config.signature).toBe(entry.href.split("#")[0]);
    expect((await visitor.request.get(configured.friend.imgUrl)).status()).toBe(200);
    await expect(phone.getByRole("img", { name: "配图" })).toHaveJSProperty("complete", true);
    expect(await phone.getByRole("img", { name: "配图" }).evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    expect(await phone.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    expect(await visitor.cookies()).toEqual([]);

    await phone.route("**/api/card-share/wechat-config", route => route.fulfill({
      status: 503, json: { ok: false, error: { message: "fixture: provider unavailable" } },
    }));
    failNextWithGateway = true;
    await phone.reload();
    await expect(phone.getByText("微信暂未加载转发样式，仍可分享普通链接。")).toBeVisible();
    await expect(phone.getByText(card.body)).toBeVisible();
    expect(bodyReads).toBe(4);

    await phone.goto(service.url + "/cards");
    await expect(phone.getByRole("heading", { name: "登录知识库", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "撤销链接" }).click();
    await expect(page.getByText("分享链接已撤销")).toBeVisible();
    await phone.goBack();
    await expect(phone.getByRole("heading", { name: "此分享链接无效或已撤销" })).toBeVisible();
    await expect(phone.getByText(card.body)).toHaveCount(0);
    expect(bodyReads).toBe(5);
  } finally {
    await visitor.close();
  }
});

test("an old card bookmark resumes after password login and logout locks other tabs", async ({ page, service, context }) => {
  await page.goto(readerURL(service));
  await expect(page).toHaveURL(/\/login\?/);
  await expect(page.getByRole("heading", { name: "登录知识库", exact: true })).toBeVisible();
  await expect(page.getByText(card.body)).toHaveCount(0);
  await login(page);
  await expect(page.getByRole("heading", { name: card.title, exact: true })).toBeVisible();
  await expect(page.locator("#reader")).toContainText(card.body);
  const restored = new URL(page.url());
  expect(restored.searchParams.get("tag")).toBe("learning");
  expect(restored.hash).toBe("#" + fragment);

  const other = await context.newPage();
  await other.goto(readerURL(service));
  await expect(other.locator("#reader")).toContainText(card.body);
  await page.getByRole("button", { name: "退出登录", exact: true }).click();
  await expect(page.getByRole("heading", { name: "登录知识库", exact: true })).toBeVisible();
  await expect(other.getByRole("heading", { name: "登录知识库", exact: true })).toBeVisible();
  await expect(other.locator("#reader")).toHaveCount(0);
  await expect(other).not.toHaveTitle(new RegExp(card.title));
  expect((await context.request.get(service.url + "/assets/image.png")).status()).toBe(401);
});

test("an in-flight card response cannot restore the private workspace after logout", async ({ page, service, context }) => {
  await page.goto(readerURL(service));
  await login(page);
  await expect(page.locator("#reader")).toContainText(card.body);
  const other = await context.newPage();
  await other.goto(service.url + "/cards");
  const cardLink = other.getByRole("link", { name: card.title, exact: true });
  await expect(cardLink).toBeVisible();
  const requested = Promise.withResolvers();
  const release = Promise.withResolvers();
  service.beforeRead.current = (name) => {
    if (name !== "get-document") return;
    requested.resolve();
    return release.promise;
  };
  try {
    await cardLink.click();
    await requested.promise;
    await page.getByRole("button", { name: "退出登录", exact: true }).click();
    await expect(other.getByRole("heading", { name: "登录知识库", exact: true })).toBeVisible();
    release.resolve();
    await expect(other.locator("#reader")).toHaveCount(0);
    await expect(other).not.toHaveTitle(new RegExp(card.title));
  } finally {
    service.beforeRead.current = null;
    release.resolve();
  }
});

test("a live graph retains positions on refresh and a replacement workspace starts the same graph afresh", async ({ page, service }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const other = { id: "20261123080002-authabc", title: "另一张卡" };
  let graphReads = 0;
  await page.route("**/api/graph", route => {
    const first = ++graphReads === 1;
    return route.fulfill({ json: { ok: true, data: {
      complete: !first, nodes: first ? [card, other] : [other, card], edges: [],
    } } });
  });
  await page.goto(service.url + "/graph");
  await login(page);
  const selected = page.locator(`.graph-node[data-node-id="${card.id}"]`);
  const otherNode = page.locator(`.graph-node[data-node-id="${other.id}"]`);
  await expect(selected).toBeVisible();
  const previous = await selected.getAttribute("transform");
  const otherPosition = await otherNode.getAttribute("transform");
  expect(previous).not.toBe(otherPosition);

  await selected.press("Enter");
  await expect(selected).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "重试", exact: true }).click();
  await expect(page.locator(".graph-node").first()).toHaveAttribute("data-node-id", other.id);
  await expect(selected).toHaveAttribute("transform", previous);

  // A failed session check disposes the workspace before React unmounts its canvas.
  // Retrying authenticates the same session, so the selected node remains in history.
  await page.route("**/api/session", route => route.fulfill({ status: 503, json: { ok: false } }), { times: 1 });
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByRole("heading", { name: "暂时无法验证会话" })).toBeVisible();
  await expect(selected).toHaveCount(0);
  await page.getByRole("button", { name: "重试", exact: true }).click();
  await expect(selected).toHaveAttribute("aria-pressed", "true");
  // With identical nodes and no edges, the first and second layout slots are deterministic.
  await expect(selected).toHaveAttribute("transform", otherPosition);
});

test("an idle document locks when its session expires", async ({ page, service }) => {
  await page.clock.install({ time: service.now() });
  await page.goto(readerURL(service));
  await login(page);
  await expect(page.locator("#reader")).toContainText(card.body);
  const sessionAge = 24 * 60 * 60_000 + 1_000;
  service.advance(sessionAge);
  await page.clock.fastForward(sessionAge);
  await expect(page.getByText("会话已过期，请重新登录", { exact: true })).toBeVisible();
  await expect(page.locator("#reader")).toHaveCount(0);
  expect(new URL(page.url()).hash).toBe("#" + fragment);
});

test("a delayed logout response cannot clear a newer login in another tab", async ({ page, service, context }) => {
  await page.goto(readerURL(service));
  await login(page);
  await expect(page.locator("#reader")).toContainText(card.body);
  const revoked = Promise.withResolvers();
  const release = Promise.withResolvers();
  const delivered = Promise.withResolvers();
  await page.route("**/api/session/logout", async route => {
    try {
      const response = await route.fetch();
      revoked.resolve(response);
      await release.promise;
      await route.fulfill({ response });
      delivered.resolve();
    } catch (error) {
      revoked.reject(error);
      delivered.reject(error);
    }
  });
  try {
    await page.getByRole("button", { name: "退出登录", exact: true }).click();
    expect((await revoked.promise).status()).toBe(204);
    service.advance(60_000);
    const other = await context.newPage();
    await other.goto(readerURL(service));
    await login(other, service);
    await expect(other.locator("#reader")).toContainText(card.body);
    release.resolve();
    await delivered.promise;
    await other.reload();
    await expect(other.locator("#reader")).toContainText(card.body);
  } finally {
    release.resolve();
  }
});

test("returning to a previously opened private page after revocation does not disclose it", async ({ page, service, context }, testInfo) => {
  await page.addInitScript(() => {
    window.addEventListener("pageshow", event => {
      if (event.persisted && document.querySelector("[data-private-workspace]")) {
        sessionStorage.setItem("fixture-private-cached-page-restored", "true");
      }
    }, { capture: true });
  });
  await page.goto(readerURL(service));
  await login(page, service);
  await expect(page.locator("#reader")).toContainText(card.body);
  const cookie = (await context.cookies(service.url)).find(item => item.name === "__Host-cd-session");
  // A public same-origin page leaves the reading document in browser history.
  await page.goto(service.url + "/api/status");
  await service.revoke(cookie.value);
  await page.goBack({ waitUntil: "commit" });
  await expect(page.getByRole("heading", { name: "登录知识库", exact: true })).toBeVisible();
  await expect(page.locator("#reader")).toHaveCount(0);
  const persisted = await page.evaluate(() => sessionStorage.getItem("fixture-private-cached-page-restored") === "true");
  testInfo.annotations.push({
    type: "back-forward-cache",
    description: persisted ? "Verified pageshow.persisted on restored private document" : "Browser loaded a fresh document. Ordinary back verified only.",
  });
});

test("站主升级旧分享预览后仍可复制同一凭证并打开原链接", async ({ page, service, context }) => {
  const token = service.legacyShare();
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: service.url });
  await page.goto(readerURL(service));
  await login(page);
  await page.getByRole("button", { name: "分享", exact: true }).click();
  const field = page.getByLabel("分享链接", { exact: true });
  const oldURL = service.url + "/share#" + token;
  await expect(field).toHaveValue(oldURL);

  const requested = Promise.withResolvers(), release = Promise.withResolvers();
  await page.route("**/api/card-shares/*", async route => {
    if (route.request().method() === "PATCH") {
      requested.resolve();
      await release.promise;
    }
    await route.continue();
  });
  const upgrade = page.getByRole("button", { name: "启用新版转发预览" });
  const copy = page.getByRole("button", { name: "复制链接" });
  try {
    await upgrade.click();
    await requested.promise;
    await expect(upgrade).toBeDisabled();
    await expect(copy).toBeDisabled();
    await expect(page.getByRole("button", { name: "撤销链接" })).toBeDisabled();
    release.resolve();
    await expect(page.getByText("分享预览已更新")).toBeVisible();
    await expect(copy).toBeFocused();
    const url = new URL(await field.inputValue());
    expect(url.pathname).toMatch(/^\/share\/[a-f0-9]{32}$/);
    expect(url.hash).toBe("#" + token);
    await copy.press("Enter");
    await expect(page.getByText("已复制链接")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url.href);
    await page.goto(oldURL);
    await expect(page.getByRole("heading", { name: card.title })).toBeVisible();
    await expect(page.getByText(card.body, { exact: true })).toBeVisible();
  } finally { release.resolve(); }
});
