import { createHash } from 'node:crypto';

const directories = {
  '会计学': 'accounting',
  '元认知与思维方法论': 'metacognition-and-thinking-methods',
  '历史学与哲学': 'history-and-philosophy',
  '复杂系统与决策科学': 'complex-systems-and-decision-science',
  '工程学': 'engineering',
  '微观经济学': 'microeconomics',
  '心理学': 'psychology',
  '投资原则与品格': 'investment-principles-and-character',
  '投资学与金融学': 'investing-and-finance',
  '数学与统计学': 'mathematics-and-statistics',
  '法学与政治学': 'law-and-politics',
  '物理学与化学': 'physics-and-chemistry',
  '生物学与进化论': 'biology-and-evolution',
  '管理学与商业': 'management-and-business',
  '任务验收': 'acceptance-fixtures',
  '未分类': 'uncategorized',
  '未归档': 'unfiled',
  '哲学': 'philosophy',
};
const reserved = new Set(Object.values(directories));
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function rawDisciplineDirectory(label) {
  if (Object.hasOwn(directories, label)) return directories[label];
  if (slug.test(label) && !reserved.has(label) && !/^discipline-[a-f0-9]{16}$/.test(label)) return label;
  // A new label can use any script. Keep its name in the card and use a
  // deterministic ASCII directory until the library chooses a named slug.
  return 'discipline-' + createHash('sha256').update(label).digest('hex').slice(0, 16);
}
