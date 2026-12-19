import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test as base } from "@playwright/test";
import { buildRawContent } from "../../scripts/build-raw-content.mjs";
import { startContentShadow } from "../../scripts/start-content-shadow.mjs";
import { sourceSnapshot } from "../service/source-fixture.mjs";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const digest = data => createHash("sha256").update(data).digest("hex");
const writeJSON = (path, value) => writeFileSync(path, JSON.stringify(value));

const libraryId = "browser-shadow-fixture";
const title = "整理观察笔记";
const keyword = "窗边蓝石";
const question = "怎样保存观察？";
const source = sourceSnapshot("shadow-observation", {
  title: "观察手记原文",
  markdown: "第一行观察。\n\n第二行保留原样。",
  author: "测试记录员",
});

function buildFixture(root) {
  const rawRoot = join(root, "raw");
  const { markdown: sourceMarkdown, ...sourceMeta } = source;
  const articles = [
    ["new", title, `记录${keyword}的颜色。\n\n[查阅观察手记](assets/source.md)`, "sources: [assets/source.md]\n"],
    ["guide", "观察指南", "参阅 [[new]]，整理每次记录。\n\n## 适用情境\n\n需要核实观察的时候。\n\n## 作品全文\n\n### 深读笔记\n\n记录更多细节。", "aliases: [Field Notes]\n"],
    ["atlas", "场景图鉴", `按问题查找卡片。\n\n## 观察方法\n\n### ${question}\n\n- [整理笔记](../new/article.md)`, ""],
  ];
  const documents = {};
  for (const [id, name, body, extraFrontmatter] of articles) {
    const directory = join(rawRoot, "研究方法", id);
    mkdirSync(directory, { recursive: true });
    const article = `---\nname: ${name}\nid: ${id}\n${extraFrontmatter}---\n\n## 核心理解\n\n${body}\n`;
    writeFileSync(join(directory, "article.md"), article);
    documents[id] = { updated: "20261126090000", rawSha256: digest(article), anchors: {}, aliases: [] };
    if (id === "new") {
      mkdirSync(join(directory, "assets"), { recursive: true });
      writeFileSync(join(directory, "assets", "source.md"), sourceMarkdown);
      writeJSON(join(directory, "assets", "source.json"), sourceMeta);
    }
  }
  writeJSON(join(rawRoot, ".sync.json"), { version: 1, identity: libraryId });
  writeJSON(join(rawRoot, ".bookmarks.json"), { version: 1, libraryId, documents, retiredSourceIds: [] });
  buildRawContent({ rawRoot, output: join(root, "release") });
}

async function loopbackPort() {
  const probe = createServer();
  await new Promise((resolve, reject) => probe.once("error", reject).listen(0, "127.0.0.1", resolve));
  const { port } = probe.address();
  await probe[Symbol.asyncDispose]();
  return port;
}

const test = base.extend({
  shadowUrl: [async ({}, use) => {
    const root = mkdtempSync(join(tmpdir(), "cd-shadow-browser-"));
    let server;
    try {
      execFileSync(process.execPath, [join(repositoryRoot, "scripts/build-web.mjs")]);
      buildFixture(root);
      const port = await loopbackPort();
      const publicUrl = "http://127.0.0.1:" + port;
      const config = join(root, "shadow.json");
      writeFileSync(join(root, "agent-token"), randomUUID(), { mode: 0o600 });
      writeJSON(config, {
        backend: "content-shadow", publicUrl, port, auth: { mode: "local" }, libraryId,
        agentTokenFile: "agent-token", contentRelease: "release",
        manifestSha256: digest(readFileSync(join(root, "release", "manifest.json"))),
      });
      server = await startContentShadow(config);
      await use(publicUrl);
    } finally {
      if (server) await server[Symbol.asyncDispose]();
      rmSync(root, { recursive: true, force: true });
    }
  }, { scope: "worker" }],
});

test("SQLite list searches card bodies and distinguishes the new bookmark from the card slug", async ({ page, shadowUrl }) => {
  await page.goto(shadowUrl + "/cards");
  await expect(page.locator(".order")).toHaveText("按学科");
  await expect(page.locator(".atlas-card-list .card-title-link")).toHaveCount(3);
  await expect(page.locator(".atlas-card-list")).toContainText(keyword);
  await expect(page.getByRole("navigation", { name: "主导航" }).locator("button, a")).toHaveText(["知识卡", "图谱"]);
  const cards = page.locator("#card-list .card-title-link");
  await page.locator("#search-input").fill(keyword);
  await expect(cards).toHaveCount(1);
  const filters = new URLSearchParams({ q: keyword });
  const detail = shadowUrl + "/?id=new&" + filters;
  await expect(cards.locator("h3")).toHaveText(title);
  await expect(cards).toHaveAttribute("href", "/?id=new&" + filters);
  await cards.click();
  await expect(page).toHaveURL(detail);
  await expect(page.locator("#document-title")).toHaveText(title);
  await page.reload();
  await expect(page.locator("#document-body")).toContainText(keyword);

  await page.getByRole("link", { name: "查阅观察手记" }).click();
  await expect(page).toHaveURL(shadowUrl + "/wiki?source=" + source.id);
  await expect(page.getByRole("heading", { name: source.title })).toBeVisible();
  await expect(page.locator(".wiki-source-text")).toHaveJSProperty("textContent", source.markdown);
  await page.goBack();
  await expect(page).toHaveURL(detail);
  await expect(page.locator("#document-title")).toHaveText(title);

  await page.goto(shadowUrl + "/cards/new?" + filters);
  await expect(page).toHaveURL(shadowUrl + "/cards?" + filters);
  await expect(page.locator("#search-input")).toHaveValue(keyword);
  await expect(cards.locator("h3")).toHaveText([title]);
});

test("Chinese composition waits for a committed term, and keyboard search opens the first hit", async ({page,shadowUrl})=>{
  await page.goto(shadowUrl+"/cards");
  const input=page.getByRole("searchbox");
  await expect(page.locator(".row")).toHaveCount(3);
  await page.keyboard.press("Control+k");
  await expect(input).toBeFocused();
  await input.dispatchEvent("compositionstart");
  await input.fill("chuang");
  await input.press("Enter");
  await expect(input).toHaveValue("chuang");
  await expect(page.locator(".row")).toHaveCount(3);
  await input.fill(keyword);
  await input.dispatchEvent("compositionend",{data:keyword});
  await expect(page.locator("#card-list h3")).toHaveText(title);
  await input.press("Enter");
  await expect(page.locator("#document-title")).toHaveText(title);
  await page.keyboard.press("Control+k");
  await expect(input).toBeFocused();
  await expect(page.locator(".row")).toHaveCount(3);
  await input.press("ArrowDown");
  await expect(page.locator(".open-row").first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".open-row").nth(1)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(input).toBeFocused();
});

test("a failed directory cannot broaden a filtered collection to unrelated cards",async({page,shadowUrl})=>{
  await page.goto(shadowUrl+"/cards");
  await page.locator('.row[data-card="new"] .save-card').click();
  await page.locator('.rail-items [data-do="saved"]').click();
  await page.getByRole("searchbox").fill("观察");
  await expect(page.locator("#card-list h3")).toHaveText(title);
  await page.route("**/api/scenarios",route=>route.abort(),{times:1});
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("索引未载入");
  await expect(page.locator(".row")).toHaveCount(0);
  await page.getByRole("button",{name:"重新读取"}).click();
  await expect(page.locator("#card-list h3")).toHaveText(title);
});

test("saved cards and theme sync between tabs without storing titles or prose",async({page,shadowUrl})=>{
  await page.goto(shadowUrl+"/cards");
  const second=await page.context().newPage();
  await second.goto(shadowUrl+"/cards?view=saved");
  await expect(second.locator(".empty")).toBeVisible();
  await page.locator('.row[data-card="new"] .save-card').click();
  await expect(second.locator(".row h3")).toHaveText(title);
  await second.locator(".order").click();
  await second.getByRole("button",{name:"按更新时间"}).click();
  await expect(second).toHaveURL(shadowUrl+"/cards?view=saved&sort=updated");
  await second.reload();
  await expect(second.locator(".order")).toHaveText("按更新时间");
  await expect(second.locator(".row h3")).toHaveText(title);
  await second.locator('[data-do="theme"]').click();
  await expect(page.locator("html")).toHaveClass(/night/);
  const stored=await second.evaluate(()=>JSON.stringify(localStorage));
  expect(stored).not.toContain(title);
  expect(stored).not.toContain(keyword);
  await second.locator(".row .save-card").click();
  await expect(page.locator(".row .save-card.marked")).toHaveCount(0);
  await second.close();
});

test("desktop subject, search and deck retain the card, side, focus and deep link", async ({ page, shadowUrl }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(shadowUrl + "/");
  await page.getByRole("link", {name:"研究方法",exact:true}).click();
  const categoryUrl = page.url();
  const order = await page.locator(".atlas-card-list h3").allTextContents();
  const search = page.getByRole("searchbox");
  await search.fill(keyword);
  await expect(page.locator("#card-list h3")).toHaveText(title);
  await expect(search).toBeFocused();
  await page.getByRole("button", { name: "重置" }).click();
  await expect(page).toHaveURL(categoryUrl);
  await page.getByRole("button", { name: "卡堆阅读" }).click();
  await page.locator(".pile").click();
  const deck=page.locator(".flash");
  await deck.press("ArrowRight");
  await expect(page.locator(".front h1")).toHaveText(order[1]);
  await deck.click();
  await expect(deck).toHaveAttribute("aria-pressed","true");
  const open=page.getByRole("button",{name:"阅读详情"});
  await open.click();
  await expect(page.locator("#document-title")).toHaveText(order[1]);
  await page.goBack();
  await expect(open).toBeFocused();
  await expect(deck).toHaveAttribute("aria-pressed","true");
  await expect(page.locator(".front h1")).toHaveText(order[1]);
  await page.getByRole("button", { name: "返回卡堆" }).click();
  await page.getByRole("button", { name: "返回列表" }).click();
  await expect(page.locator(".atlas-card-list h3")).toHaveText(order);
  await page.goto(categoryUrl.replace("/cards#", "/scenarios?view=discipline#"));
  await expect(page).toHaveURL(categoryUrl);
  await expect(page.locator(".atlas-card-list h3")).toHaveText(order);
});

test("a failed catalogue still offers retry and the timeline; ordering survives reload", async ({ page, shadowUrl }) => {
  await page.route("**/api/scenarios", route => route.abort(), { times: 1 });
  await page.goto(shadowUrl + "/cards");
  await expect(page.getByRole("alert")).toContainText("无法读取分类");
  await expect(page.getByRole("button",{name:"按更新时间"})).toBeEnabled();
  await expect(page.getByRole("searchbox")).toBeEnabled();
  await page.getByRole("button",{name:"重新读取"}).click();
  await expect(page.locator(".atlas-card-list a")).toHaveCount(3);
  await page.locator(".order").press("Enter");
  await page.getByRole("button",{name:"按更新时间"}).click();
  await expect(page).toHaveURL(shadowUrl+"/cards?view=updated");
  await page.reload();
  await expect(page.locator(".order")).toHaveText("按更新时间");
  await expect(page.locator("#card-list h3")).toHaveCount(3);
});

test("a 1024px desktop keeps date, tag and keyword filters through a card and reset", async ({page,shadowUrl})=>{
  await page.setViewportSize({width:1024,height:768});
  await page.goto(shadowUrl+"/cards?view=updated");
  await expect(page.locator("#card-list h3")).toHaveCount(3);
  expect(await page.locator("#workspace").evaluate(el=>el.scrollWidth)).toBeLessThanOrEqual(1024);
  const filters=page.getByRole("button",{name:"筛选",exact:true});
  await filters.click();
  await page.locator("#tag-options button").nth(1).click();
  await filters.click();
  await page.locator("#updated-date").fill("2026-11-26");
  await page.locator("#search-input").fill(keyword);
  await expect(page.locator("#card-list h3")).toHaveText(title);
  await page.locator("#card-list a").click();
  await page.locator("#back-to-list").click();
  await expect(page.locator(".active-filters")).toContainText("2026-11-26");
  await expect(page.locator(".active-filters")).toContainText("研究方法");
  await expect(page.locator("#search-input")).toHaveValue(keyword);
  await page.locator("#clear-search").click();
  await expect(page.locator(".order")).toHaveText("按更新时间");
  await expect(page.locator("#card-list h3")).toHaveCount(3);
});

test("a single search hit keeps its flipped side and scope across reader, reload and recovery", async ({page,shadowUrl})=>{
  await page.goto(shadowUrl+"/cards");
  await page.getByRole("searchbox").fill(keyword);
  await expect(page.locator("#card-list h3")).toHaveText(title);
  await page.locator("#library-deck").click();
  await expect(page.locator(".turn").first()).toBeHidden();
  await page.locator(".flash").click();
  await page.locator("#deck-read").click();
  await expect(page.locator("#document-title")).toHaveText(title);
  await page.goBack();
  await page.reload();
  await expect(page.locator(".flash")).toHaveAttribute("aria-pressed","true");
  await expect(page.locator(".meter")).toContainText("1 / 1");
  await page.locator("#deck-read").click();
  await page.locator("#reader-bin").click();
  await page.goBack();
  await expect(page.locator(".empty-pack")).toBeVisible();
  await page.locator(".study-top [data-do=bin]").click();
  await expect(page.locator(".row h3")).toHaveText(title);
  await page.locator(".restore-card").click();
  await expect(page.locator(".empty")).toBeVisible();
  await page.goBack();
  await expect(page.locator(".front h1")).toHaveText(title);
});

test("real sheets respond to pointer draws; favourites survive reload and only the reader archives",async({page,shadowUrl})=>{
  await page.goto(shadowUrl+"/cards");
  await page.locator("#library-deck").click();
  await page.locator(".pile").click();
  const card=page.locator(".flash");
  await expect(card).toBeVisible();
  await page.locator(".pack").evaluate(el=>Promise.all(el.getAnimations({subtree:true}).map(a=>a.finished)));
  const original=await page.locator(".front h1").innerText();
  const {x,y,width,height}=await card.boundingBox();
  async function drag(dx,dy){
    await page.mouse.move(x+width/2,y+height/2);
    await page.mouse.down();
    await page.mouse.move(x+width/2+dx,y+height/2+dy,{steps:8});
    await expect(page.locator(".pack")).toHaveClass(/ready/);
    await page.mouse.up();
  }
  await drag(0,-145);
  await expect(page.locator(".front h1")).not.toHaveText(original);
  await drag(165,0);
  await expect(page.locator(".front h1")).toHaveText(original);
  await expect(page.locator(".live .save-card")).toHaveAttribute("aria-pressed","true");
  await page.keyboard.press("Delete");
  await expect(page.locator(".swipe-strip,#reader-bin")).toHaveCount(0);
  await expect(page.locator("[data-count=bin]")).toHaveText("0");
  await page.locator(".study-top [data-do=saved]").click();
  await expect(page.locator(".row h3")).toHaveText(original);
  await page.reload();
  await expect(page.locator(".row h3")).toHaveText(original);
  await page.locator(".row .save-card").click();
  await expect(page.locator(".empty")).toBeVisible();
});

test("prose disclosures, recall, text size, focus mode and graph continue from the reader", async({page,shadowUrl})=>{
  await page.goto(shadowUrl+"/cards/guide");
  const chapters=page.locator(".reader-chapters details");
  await expect(chapters.first()).toBeVisible();
  await chapters.first().locator("summary").click();
  await expect(page.getByText("记录更多细节。",{exact:true})).toBeVisible();
  await page.locator("#reader-size").click();
  await page.getByRole("button",{name:"放大字号"}).click();
  await page.keyboard.press("Escape");
  await page.getByRole("button",{name:"专注阅读"}).click();
  await page.keyboard.press("Escape");
  await page.locator("#reader-answer summary").click();
  await page.locator("#reader-graph").click();
  await expect(page.locator("#graph-selected-title")).toHaveText("观察指南");
  await page.goBack();
  await expect(page.locator("#reader-answer")).toHaveJSProperty("open",true);
  await expect(chapters.first()).toHaveJSProperty("open",true);
});

test("SQLite graph opens its linked slug in a new tab and the atlas restores its selected card", async ({ page, shadowUrl }) => {
  await page.goto(shadowUrl + "/graph");
  await expect(page.locator('.graph-edge[data-source="guide"][data-target="new"]')).toHaveCount(1);
  const [reader] = await Promise.all([
    page.waitForEvent("popup"),
    page.locator('.graph-node[data-node-id="new"]').dblclick(),
  ]);
  try {
    await expect(reader).toHaveURL(shadowUrl + "/?id=new");
    await expect(reader.locator("#document-title")).toHaveText(title);
  } finally {
    await reader.close();
  }
  await expect(page).toHaveURL(shadowUrl + "/graph");
  await page.getByRole("button", { name: "知识卡", exact: true }).click();
  await page.locator(".order").click();
  await page.getByRole("button",{name:"按问题场景"}).click();
  await expect(page.getByRole("heading", { name: new RegExp(question) })).toBeVisible();
  await expect(page.locator(".card-title-link")).toHaveAttribute("href","/?id=new");
  await page.locator("#library-deck").click();
  await expect(page.locator(".front h1")).toHaveText(title);
  await page.locator("#deck-read").click();
  await expect(page).toHaveURL(shadowUrl + "/?id=new");
  await expect(page.locator("#document-title")).toHaveText(title);
  await page.locator("#back-to-list").click();
  await expect(page.locator(".front h1")).toHaveText(title);
});

test("the index reads the catalogue once, defers secondary views and uses the list and detail seeds", async ({page,shadowUrl})=>{
  const commands=[], paths=[];
  page.on("request", req=>{
    const path=new URL(req.url()).pathname;
    paths.push(path);
    if(path.startsWith("/api/v1/commands/")) commands.push(path);
  });
  await page.goto(shadowUrl+"/cards");
  await expect(page.locator(".card-title-link").first()).toBeVisible();
  expect(paths.filter(path=>path==="/api/scenarios")).toHaveLength(1);
  expect(paths.filter(path=>/\/card-(deck|timeline)-/.test(path))).toHaveLength(0);
  expect(commands).not.toContain("/api/v1/commands/list");
  for (const target of ["/cards?view=updated", "/cards?page=1"]) {
    await page.goto(shadowUrl + target);
    await expect(page.locator("#card-list .card-title-link")).toHaveCount(3);
    await page.locator(".order").click();
    await expect(page.getByRole("button", { name: "按问题场景" })).toBeVisible();
    expect(commands).not.toContain("/api/v1/commands/list");
  }
  await page.goto(shadowUrl+"/?id=new");
  await expect(page.locator("#document-title")).toHaveText(title);
  expect(commands).not.toContain("/api/v1/commands/get-document");
  await expect(page.locator("#initial-page")).toHaveCount(0);
});

test("a late reader stylesheet waits for layout, respects navigation, and offers recovery after a network failure", async ({ page, shadowUrl }) => {
  const css = "**/ui/assets/card-reader-*.css";
  const requested = Promise.withResolvers();
  const release = Promise.withResolvers();
  await page.route(css, async route => {
    requested.resolve();
    await release.promise;
    await route.continue();
  }, { times: 1 });
  await page.goto(shadowUrl + "/cards");
  const link = page.getByRole("link", { name: title, exact: true });
  try {
    await link.click();
    await requested.promise;
    await expect(page.locator("#reader")).toHaveCount(0);
    await page.locator("#cards-nav").click();
    await expect(link).toBeVisible();
  } finally { release.resolve(); }
  await link.click();
  await expect(page.locator("#document-title")).toHaveText(title);
  await expect(page.locator(".reader-heading")).toHaveCSS("margin-bottom", "27px");

  await page.route(css, route => route.abort("failed"), { times: 1 });
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("页面组件未能加载");
  await page.getByRole("button", { name: "刷新当前页" }).click();
  await expect(page.locator("#document-title")).toHaveText(title);
  await expect(page).toHaveURL(shadowUrl + "/?id=new");
});

test("owner rechecks the current session before revealing the SQLite seed, including a logout while JS is delayed", async ({browser}) => {
  const {withShadowList} = await import('../performance/shadow-list.mjs');
  const {owner} = await import('../service/auth-https-fixture.mjs');
  await withShadowList(async service=>{
    const context=await browser.newContext({ignoreHTTPSErrors:true});
    try {
      const current=await context.newPage();
      const requests=[];
      current.on('request',req=>requests.push(new URL(req.url()).pathname));
      await current.goto(service.url+'/login');
      await current.locator('#login-username').fill(owner.username);
      await current.locator('#login-password').fill(owner.password);
      await current.locator('.session-form button[type=submit]').click();
      await expect(current.locator('.card-title-link')).toHaveCount(20);
      await current.locator(".order").click();
      await expect(current.getByRole("button", { name: "按问题场景" })).toHaveCount(0);
      await current.keyboard.press("Escape");
      await expect(current.getByRole("navigation", { name: "学科类目" }).locator("a[data-do=category]")).toHaveCount(5);
      expect(requests).toContain('/api/session');
      expect(requests).not.toContain('/api/v1/commands/list');
      const delayed=await context.newPage();
      let revealed=false;
      await delayed.exposeFunction('reportedPrivateView',()=>{revealed=true;});
      await delayed.addInitScript(()=>{
        new MutationObserver(()=>{
          if(document.querySelector('.card-title-link')?.checkVisibility()) window.reportedPrivateView();
        }).observe(document,{subtree:true,childList:true,attributes:true});
      });
      const waiting=Promise.withResolvers(), release=Promise.withResolvers();
      await delayed.route('**/ui/app-*.js',async route=>{
        waiting.resolve();
        await release.promise;
        await route.continue();
      },{times:1});
      try {
        await delayed.goto(service.url+'/cards',{waitUntil:'commit'});
        await waiting.promise;
        await expect(delayed.locator('#initial-page')).toHaveCount(1);
        await current.bringToFront();
        await current.getByRole('button',{name:'退出登录'}).click();
        await expect(current.locator('#login-username')).toBeVisible();
        await delayed.bringToFront();
      } finally {release.resolve();}
      await expect(delayed.locator('#login-username')).toBeVisible();
      expect(revealed).toBe(false);
    } finally{await context.close();}
  });
});

test("a logout broadcast precedes a delayed successful first session response", async ({browser}) => {
  const {withShadowList} = await import('../performance/shadow-list.mjs');
  const {owner} = await import('../service/auth-https-fixture.mjs');
  await withShadowList(async service=>{
    const context=await browser.newContext({ignoreHTTPSErrors:true});
    try {
      const current=await context.newPage();
      await current.goto(service.url+'/login');
      await current.locator('#login-username').fill(owner.username);
      await current.locator('#login-password').fill(owner.password);
      await current.locator('.session-form button[type=submit]').click();
      await expect(current.locator('.card-title-link')).toHaveCount(20);
      const pending=await context.newPage(), checked=Promise.withResolvers(), release=Promise.withResolvers();
      const logoutSeen=Promise.withResolvers();
      await pending.exposeFunction('recordLogout',()=>logoutSeen.resolve());
      await pending.addInitScript(()=>{
        const channel=new BroadcastChannel('concept-discovery.session');
        channel.onmessage=event=>{if(event.data?.logout)window.recordLogout();};
      });
      await pending.route('**/api/session',async route=>{
        const response=await route.fetch();
        checked.resolve(response.status());
        await release.promise;
        await route.fulfill({response});
      },{times:1});
      try {
        await pending.goto(service.url+'/cards',{waitUntil:'commit'});
        expect(await checked.promise).toBe(200);
        await current.getByRole('button',{name:'退出登录'}).evaluate(button=>button.click());
        await logoutSeen.promise;
        await expect(current.locator('#login-username')).toBeVisible();
      } finally {release.resolve();}
      await expect(pending.locator('#login-username')).toBeVisible();
      await expect(pending.locator('.card-title-link')).toHaveCount(0);
    } finally {await context.close();}
  });
});

for (const anchor of ["20261126090000-absent0", "part-new--0123456789abcdef01234567"]) test(`a retired bookmark ${anchor} opens its owner and reports the changed position`, async ({page,shadowUrl})=>{
  await page.goto(shadowUrl+'/?id=new#'+anchor);
  await expect(page.locator('#document-title')).toHaveText(title);
  await expect(page.locator('.reader-notice')).toContainText('原来的引用位置已变化');
  await expect(page.locator('#document-body')).toContainText(keyword);
});
