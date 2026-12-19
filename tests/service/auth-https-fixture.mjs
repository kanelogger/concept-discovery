import { execFile, execFileSync } from "node:child_process";
import { createHash, X509Certificate } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { createServer as createTLS, request as requestTLS } from "node:https";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { initializeAuthStore, openAuthStore } from "../../server/auth-store.mjs";
import { createReaderApp } from "../../server/reader-http.mjs";
import { renderMarkdown } from "../../server/render.mjs";

const loopback = "127.0.0.1";
const exec = promisify(execFile);
const listen = server => new Promise((resolve, reject) => {
  server.once("error", reject);
  server.listen(0, loopback, () => {
    server.removeListener("error", reject);
    resolve(server.address().port);
  });
});
const close = server => new Promise(resolve => {
  if (!server?.listening) return resolve();
  server.close(resolve);
  server.closeAllConnections();
});

export const owner = {
  username: "synthetic-owner",
  password: "A synthetic long fixture password!",
};
export const card = {
  id: "20261123080000-authabc",
  title: "私有登录验收卡",
  body: "这个正文只能在登录后读取。",
};
export const fragment = "20261123080001-authabc";
export const agentToken = "synthetic-agent-token";
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF/0AAAAASUVORK5CYII=", "base64");

export async function authHTTPSFixture({ wechatShare, getShareMaterial, contentApproval, through, retained, rawId, listItems = [card] } = {}) {
  const root = mkdtempSync(join(tmpdir(), "cd-auth-https-"));
  const keyFile = join(root, "tls.key");
  const certFile = join(root, "tls.crt");
  let proxy, application, authStore, middle;
  let target;
  let instant = Date.now();
  let applicationOptions;
  let assetReads = 0, programRequests = 0;
  const calls = [];
  const beforeRead = { current: null };
  const shareFixture = { active: true, markdown: "" };
  const now = () => instant;
  const storeOptions = { databasePath: join(root, "owner.sqlite"), now };
  async function useStore() {
    authStore = openAuthStore(storeOptions);
    application = createReaderApp({ ...applicationOptions, authStore });
    const port = await listen(application);
    middle = through ? await through(port) : null;
    target = middle?.port ?? port;
  }
  async function cleanup() {
    await close(proxy);
    await middle?.close();
    await close(application);
    authStore?.close();
    rmSync(root, { recursive: true, force: true });
  }
  try {
    execFileSync("openssl", ["req", "-x509", "-nodes", "-newkey", "rsa:2048", "-days", "1", "-sha256",
      "-subj", "/CN=concept-discovery-isolated", "-addext", "subjectAltName=IP:127.0.0.1",
      "-keyout", keyFile, "-out", certFile], { stdio: "ignore" });
    const cert = readFileSync(certFile);
    const spki = new X509Certificate(cert).publicKey.export({ type: "spki", format: "der" });
    const publicKeyPin = createHash("sha256").update(spki).digest("base64");
    proxy = createTLS({ cert, key: readFileSync(keyFile) }, (req, res) => {
      if (/^\/ui\/[^?]+\.(?:js|css)(?:\?|$)/.test(req.url)) programRequests++;
      const upstream = request({ host: loopback, port: target, method: req.method, path: req.url, headers: req.headers }, response => {
        res.writeHead(response.statusCode, response.headers);
        response.pipe(res);
      });
      upstream.on("error", () => {
        if (!res.headersSent) res.writeHead(502);
        res.end();
      });
      res.on("close", () => upstream.destroy());
      req.pipe(upstream);
    });
    const url = "https://" + loopback + ":" + await listen(proxy);
    await initializeAuthStore(storeOptions, owner);
    const contentReader = {
      activeMain(ref) {
        if (shareFixture.active && ref === card.id) return { id: card.id, title: card.title, rawId };
        if (retained && ref === retained.id) return retained;
        return null;
      },
      async dispatch(command, input) {
        calls.push(command);
        await beforeRead.current?.(command, input);
        if (command === "get-document" && input.id === card.id) {
          const markdown = '<span id="' + fragment + '"></span>\n\n## 理解\n\n' + card.body + shareFixture.markdown;
          return {
            id: card.id,
            title: card.title,
            markdown,
            html: renderMarkdown(markdown),
            blocks: [],
            readings: [],
            question: "",
            editable: false,
            deletable: false,
          };
        }
        if (command === "get-document" && input.id === retained?.id) {
          return {
            id: retained.id,
            title: retained.title,
            markdown: retained.body,
            html: renderMarkdown(retained.body),
            blocks: [],
            readings: [],
            question: "",
            editable: false,
            deletable: false,
          };
        }
        if (command === "list") return { items: listItems, total: listItems.length, tags: [] };
        throw new Error("Fixture received unexpected command");
      },
      async readView(name) {
        const data = name === "scenarios" ? {
          catalog: { status: "missing", groups: [], diagnostics: [], ids: [] },
          disciplines: [{ id: "example", title: "研究方法", items: listItems.map(item => ({ cardId: item.id })) }],
          cards: listItems.map(({ id, title }) => ({ id, title, excerpt: "测试摘要" })),
        } : { complete: true, nodes: [card], edges: [] };
        return {
          body: Buffer.from(JSON.stringify({ ok: true, data })),
          etag: `"fixture-${name}"`,
        };
      },
      async readAsset(path, signal) {
        signal?.throwIfAborted();
        assetReads++;
        if (path === "/assets/share-large.png") {
          return new Response(png, { headers: { "Content-Type": "image/png", "Content-Length": String(7 * 1024 * 1024) } });
        }
        if (path === "/assets/share.png") {
          return new Response(png, { headers: { "Content-Type": "image/png" } });
        }
        return new Response("合成附件", { headers: { "Content-Type": "text/plain" } });
      },
    };
    applicationOptions = {
      publicUrl: url,
      authMode: "required",
      agentToken,
      wechatShare,
      getShareMaterial,
      contentApproval,
      contentReader,
    };
    await useStore();
    const client = join(root, "client.json");
    writeFileSync(join(root, "agent-token"), agentToken, { mode: 0o600 });
    writeFileSync(client, JSON.stringify({ url, tokenFile: "agent-token" }), { mode: 0o600 });
    return {
      url, calls, now, beforeRead, shareFixture, publicKeyPin, programRequests: () => programRequests,
      assetReads: () => assetReads,
      advance(ms) { instant += ms; },
      revoke(token) { authStore.logout(token); },
      fixtureShareStore: () => authStore.shares,
      legacyShare() {
        return authStore.shares.create(card.id, authStore.shares.state(card.id).generation, { title: card.title, html: `<p>${card.body}</p>` });
      },
      async withShadow(start, check) {
        // Copy the quiescent synthetic auth DB, then exercise both versions behind the same TLS origin.
        await middle?.close();
        await close(application);
        authStore.close();
        let candidate;
        try {
          candidate = await start(storeOptions.databasePath);
          target = candidate.address().port;
          await check();
        } finally {
          await close(candidate);
          await useStore();
        }
      },
      async restart() {
        await middle?.close();
        await close(application);
        authStore.close();
        await useStore();
      },
      request(path, { method = "GET", headers = {}, data } = {}) {
        return new Promise((resolve, reject) => {
          const body = data === undefined ? undefined : JSON.stringify(data);
          const req = requestTLS(url + path, { ca: cert, method, headers: {
            ...(body === undefined ? {} : { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body) }),
            ...headers,
          } }, res => {
            const chunks = [];
            res.on("data", chunk => chunks.push(chunk));
            res.on("error", reject);
            res.on("end", () => {
              const text = Buffer.concat(chunks).toString("utf8");
              resolve({ status: res.statusCode, headers: res.headers, text, json: () => JSON.parse(text) });
            });
          });
          req.on("error", reject);
          req.end(body);
        });
      },
      async cli(command) {
        const run = exec(process.execPath,
          [fileURLToPath(new URL("../../bin/concept-discovery.mjs", import.meta.url)), command],
          { env: { ...process.env, CONCEPT_DISCOVERY_CONFIG: client, NODE_EXTRA_CA_CERTS: certFile }, timeout: 30_000 });
        run.child.stdin.end("{}");
        const { stdout } = await run;
        return JSON.parse(stdout);
      },
      close: cleanup,
    };
  } catch (error) {
    await cleanup();
    throw error;
  }
}
