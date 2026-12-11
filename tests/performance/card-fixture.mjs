import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const docId = i => 'card-' + String(i + 1).padStart(4, '0');

// The SQL, application/Web routes and browser assets are from the measured checkout.
// Only the raw corpus is synthetic.
export async function withCardFixture({ root, size }, run) {
  const reservation = createServer();
  await new Promise((yes, no) => reservation.once('error', no).listen(0, '127.0.0.1', yes));
  const { port } = reservation.address();
  await new Promise(yes => reservation.close(yes));
  const url = 'http://127.0.0.1:' + port;
  const dir = mkdtempSync(join(tmpdir(), 'cd-graph-fixture-'));
  const rawRoot = join(dir, 'raw'), output = join(dir, 'release');
  for (let i = 0; i < size; i++) {
    const id = docId(i), cardDir = join(rawRoot, '分类' + (i % 6), id);
    mkdirSync(cardDir, { recursive: true });
    const next = docId((i + 1) % size);
    const target = docId(i > 0 && i % 7 === 0 ? 0 : (i + 7) % size);
    writeFileSync(join(cardDir, 'article.md'), [
      '---',
      'name: 合成卡 ' + i,
      '---',
      '',
      '## 核心理解',
      '用同一组合成卡对照列表和图谱。'.repeat(35),
      `[[${next}]] 和 [[${target}]]`,
    ].join('\n'));
  }
  writeFileSync(join(rawRoot, '.sync.json'), JSON.stringify({ version: 1, identity: 'fixture' }));
  const { buildRawContent } = await import(pathToFileURL(resolve(root, 'scripts/build-raw-content.mjs')));
  const { openContentReader } = await import(pathToFileURL(resolve(root, 'server/content-reader.mjs')));
  const { createReaderApp } = await import(pathToFileURL(resolve(root, 'server/reader-http.mjs')));
  buildRawContent({ rawRoot, output });
  const contentReader = await openContentReader({ directory: output, libraryId: 'fixture', origin: url });
  const app = createReaderApp({ authMode: 'local', agentToken: 'synthetic', publicUrl: url, contentReader });
  try {
    await new Promise((yes, no) => app.once('error', no).listen(port, '127.0.0.1', yes));
    return await run(url, { requests: 0, documents: size, bytes: 0 });
  } finally {
    const closed = new Promise(yes => app.close(yes));
    app.closeAllConnections();
    await closed;
    contentReader.close();
    rmSync(dir, { recursive: true, force: true });
  }
}
