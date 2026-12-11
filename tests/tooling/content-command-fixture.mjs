import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { inventoryDigest } from '../../lib/content-reader-store.mjs';
import { canonical, hash } from '../../lib/read-contract.mjs';
import { buildRawContent } from '../../scripts/build-raw-content.mjs';
import { sourceSnapshot } from '../service/source-fixture.mjs';

const old = '20261101000001-aaaaaaa', reading = '20261101000002-bbbbbbb';
const block = '20261101000003-ccccccc', childBlock = '20261101000004-ddddddd';
const updated = '20261120153000', newUpdated = '20261121153000', shadow = 'https://shadow.example';
const readingPath = '学科/old/assets/reading.md';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'content-commands-'));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  const raw = join(root, 'raw');
  mkdirSync(join(raw, '学科/old/assets'), {recursive:true});
  mkdirSync(join(raw, '学科/new'), {recursive:true});
  const mainBody = '旧解释。\n\n## 自测\n\n记得吗？\n\n## 标签\n\n方法';
  const readingRaw = '补读独有。\n\n[返回旧卡](../article.md)';
  const article = '---\nname: 旧卡\nsiyuan_id: ' + old +
    '\ndescription: 冻结的字段摘要\nsources: [assets/source.md]\nreadings: [{title: 附录, path: assets/reading.md}]\n---\n\n## 核心理解\n\n' + mainBody + '\n';
  const newArticle = '---\nname: 新卡\n---\n\n## 核心理解\n\n另一份原稿。';
  const source = sourceSnapshot('test', {title:'原文',markdown:'字😀'});
  const {markdown: sourceMarkdown, ...sourceMeta} = source;
  writeFileSync(join(raw, '学科/old/article.md'), article);
  writeFileSync(join(raw, readingPath), readingRaw);
  writeFileSync(join(raw, '学科/old/assets/source.md'), sourceMarkdown);
  writeFileSync(join(raw, '学科/old/assets/source.json'), JSON.stringify(sourceMeta));
  writeFileSync(join(raw, '学科/new/article.md'), newArticle);
  const legacyId = 'concept:old';
  const relation = {id:'relation', source_concept_id:'meta:old', target_concept_id:'concept:other'};
  writeFileSync(join(raw, '.sync.json'), JSON.stringify({version:1, identity:'fixture',
    cards:{old:{remoteId:old, legacyId, legacyMeta:{id:'meta:old', version:3}}},
    readings:{[readingPath]:{remoteId:reading, parent:old}}, relations:[relation]}));
  writeFileSync(join(raw, '.bookmarks.json'), JSON.stringify({version:1, libraryId:'fixture', retiredSourceIds:[], documents:{
    [old]:{updated, rawSha256:hash(article), anchors:{[block]:hash(['p', '旧解释。'])}, aliases:[], fieldSections:{description:block}},
    [reading]:{updated, rawSha256:hash(readingRaw), anchors:{[childBlock]:hash(['p', '返回旧卡'])}, aliases:[]},
    new:{updated:newUpdated, rawSha256:hash(newArticle), anchors:{}, aliases:[]},
  }}));

  const createdAt = source.createdAt;
  const proposal = {id:'prop_1111111111111111',kind:'proposal',createdAt,updatedAt:createdAt};
  const audit = {...proposal,id:'prop_2222222222222222',kind:'audit'};
  for (const row of [audit,proposal]) row.revision = hash(canonical(row));
  const event = {id:'evt_1111111111111111',kind:'review',createdAt};

  function build({output = join(root,'release'), unfreeze = false} = {}) {
    const manifest = buildRawContent({rawRoot:raw, output});
    const dbPath = join(output, 'knowledge.sqlite');
    const db = new DatabaseSync(dbPath);
    try {
      db.exec('BEGIN');
      const insertRecord = db.prepare('INSERT INTO records VALUES (?,?,?)');
      for (const row of [proposal, audit]) {
        insertRecord.run('proposals', row.id, JSON.stringify(row));
        manifest.history.proposals[row.id] = hash(canonical(row));
      }
      insertRecord.run('events', event.id, JSON.stringify(event));
      manifest.history.events[event.id] = hash(canonical(event));
      manifest.counts.proposals = 2;
      manifest.counts.events = 1;
      const existingSearch = db.prepare('SELECT text FROM search_text WHERE owner=? AND document=?').get(old, old)?.text ?? '';
      db.prepare('DELETE FROM search_text WHERE owner=? AND document=?').run(old, old);
      db.prepare('INSERT INTO search_text(owner,document,text) VALUES (?,?,?)').run(old, old, existingSearch + '\n仅原生索引字段');
      if (unfreeze) {
        const current = JSON.parse(db.prepare('SELECT payload FROM documents WHERE id=?').get(old).payload);
        delete current.authoredGet;
        current.requiresFreeze = true;
        db.prepare('UPDATE documents SET payload=? WHERE id=?').run(JSON.stringify(current), old);
      }
      db.prepare('UPDATE release_metadata SET inventory_digest=?').run(inventoryDigest(manifest));
      db.exec('COMMIT');
    } finally {
      db.close();
    }
    const dbFile = manifest.files.find(file => file.path === 'knowledge.sqlite');
    if (dbFile) dbFile.sha256 = hash(readFileSync(dbPath));
    writeFileSync(join(output, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
    return dbPath;
  }
  return {root,raw,article,readingRaw,relation,source,proposal,audit,event,build};
}

export { fixture, old, reading, block, childBlock, readingPath, updated, shadow };
