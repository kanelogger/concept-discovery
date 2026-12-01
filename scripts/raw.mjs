import { parseArgs } from 'node:util';
import { checkRawContent } from './build-raw-content.mjs';

const usage = `npm run raw -- check [--raw-root <原稿目录>] [--json]   校验原稿、引用与附件
npm start                                          构建并启动本机阅读服务
npm run build:raw -- --raw-root raw --out <新目录>   构建 SQLite 内容包`;

try {
  const {positionals,values} = parseArgs({allowPositionals:true,options:{
    'raw-root':{type:'string'},json:{type:'boolean'},help:{type:'boolean',short:'h'},
  }});
  if (values.help || !positionals.length) console.log(usage);
  else {
    if (positionals.length !== 1 || positionals[0] !== 'check') throw new Error(usage);
    console.log(JSON.stringify(checkRawContent(values['raw-root']),null,values.json ? undefined : 2));
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
