import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, rmdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { hash } from './read-contract.mjs';
import { inventoryDigest } from './content-reader-store.mjs';
import { writeContentDatabase } from './content-database-writer.mjs';

export function writeContentRelease(destination, {compiled, materials, views, manifestData}) {
  const counts={cards:compiled.cards.length,readings:compiled.readings.length,sources:materials.sources.length,
    proposals:materials.proposals.length,events:materials.events.length,assetPaths:materials.assets.length,
    graphEdges:views.graph.edges.length};
  mkdirSync(dirname(destination),{recursive:true});
  const staged=mkdtempSync(join(dirname(destination),'.content-build-'));
  try {
    const dbPath=join(staged,'knowledge.sqlite');
    writeContentDatabase(dbPath,{...compiled,materials,views,inventoryDigest:inventoryDigest(manifestData)});
    const files=[{path:'knowledge.sqlite',sha256:hash(readFileSync(dbPath))}];
    mkdirSync(join(staged,'assets'));
    const written=new Map();
    for (const item of materials.assets) {
      if (!/^[a-zA-Z0-9._-]+$/.test(item.filename) || !item.filename.startsWith(item.hash) || hash(item.bytes)!==item.hash) {
        throw new Error('附件内容与发布名称不符');
      }
      if (written.has(item.filename)) {
        if (written.get(item.filename)!==item.hash) throw new Error('附件发布路径重名');
        continue;
      }
      const path='assets/'+item.filename;
      writeFileSync(join(staged,path),item.bytes,{flag:'wx'});
      written.set(item.filename,item.hash);
      files.push({path,sha256:item.hash});
    }
    files.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
    const manifest = {...manifestData, counts, files};
    writeFileSync(join(staged,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
    // Reserve exactly this new name. POSIX rename alone replaces an unrelated empty directory.
    mkdirSync(destination,{mode:0o700});
    try { renameSync(staged,destination); }
    catch (error) {
      rmdirSync(destination);
      throw error;
    }
    return manifest;
  } finally {
    rmSync(staged,{recursive:true,force:true});
  }
}
