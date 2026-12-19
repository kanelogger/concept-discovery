// The same visual vocabulary is reused across disciplines. Assign motifs before
// the protected catalogue is sent so the public UI has no card inventory.
const editorial = new Map([
  ['first-principles-thinking'], ['occams-razor'], ['inversion'], ['second-order-thinking'],
  ['circle-of-competence-metacognitive-level'], ['map-is-not-the-territory', 'river', 'route'],
  ['confirmation-bias'], ['bayes-theorem', undefined, 'probability'],
  ['compound-interest', undefined, 'growth'], ['complex-systems', 'meadow'],
  ['iceberg-model', 'glacier'], ['conways-law'],
].map(([slug,feature,example],priority)=>[slug,{priority,feature,example}]));

export function presentation(slug) {
  return editorial.get(slug);
}

const motifs = [
  /第一性|分解|组合|模块|分工/, /剃刀|简化/, /逆向|趋同|适应性/, /二阶|因果|连锁|单点|骨牌/,
  /能力圈|边界|范围/, /地图|概念图|路径依赖|网络理论/, /确认偏误|求证|循证|验证|基本归因/, /锚定|稳定|保守/,
  /羊群|从众|社会认同|涌现|协作/, /损失|权衡|对比|平衡|制衡|禀赋/, /斐波那契|指数增长|幂律|非线性/, /概率|期望|风险优先|下注|随机/,
  /正态|回归均值|分布|大数定律|取样/, /贝叶斯|预测|趋势|幸存者偏差|以史为鉴/, /复利|内在价值|贴现|资本/, /机会成本|选择|决策|路径/,
  /沉没|事故|灭绝|失败|脆弱性/, /反馈|系统思维|耦合|冗余|互补/, /蝴蝶|复杂系统|微小|演化/, /冰山|表外|否认|忽视/,
  /适应|进化|自组织/, /安全边际|工程|容错|桥|维护/, /共振|周期|均衡|均值/, /时间|延迟|耐心|等待|衰老|帕金森|林迪/,
  /权利|法律|法学|合同|责任|归责|义务|专利|举证/, /帝国|历史|权威|制度|结构/, /苏格拉底|哲学|理性|认知谦逊|斯多葛/, /终身学习|阅读|知识|理论|学科/,
  /算术|组合|数学|价值|数值|比例|统计|数量|估算/, /会计|收益|摊销|报表|财务|账|现金流|折旧/, /市场|买卖|商品|交易|定价|价格|供给|优势/, /运输|生产|规模|库存|竞争|成本/,
  /信号|原则|方向|指引|激励机制|品质|独立/, /大脑|神经|认知|心理学|思维|联想/, /情绪|人格|社会|人性|错觉|倾向|痛苦|厌恶/, /博弈|对抗|策略|困境|竞争性|对手/,
  /洞察|灵感|创新|发现|好奇/, /实证|实验|观察|验证|证伪|样本/, /化学|催化|临界|突变|相变|反应/, /引力|天体|环境|跨学科|轨道/,
  /地质|断裂|山|边界|极端|峰值/, /遗传|基因|突变|免疫/, /共生|协同|生物|生态位|分化/, /生态|树|根源|系统结构/,
  /磁|吸引|偏好|极化/, /目标|精确|效率|校准|偏差|错误/, /波|冲浪|动量|不确定|混沌/, /杠杆|支点|权力|边际/,
  /铁锤|工具|动力|制造/, /质量|测量|标准|限度|证据/, /清单|矩阵|检验|管理|计划/, /阶梯|递进|层次|升级|抽象/,
  /惯性|气压|乐观|探索/, /定律|时钟|速度|频率/, /智慧|思想|真相|信念|启蒙|自省/, /设计|模型|原型|创意|费曼|沟通/,
  /锁定|约束|瓶颈|防御|保护|抗脆弱/, /旋转|加速|循环|惯量|运动/, /复杂|矛盾|冲突|关系|关联|困难/, /记录|批判|写作|提问|追问|判断|分析/
];

export function illustration(title, subject, token) {
  if(title.includes("铁锤"))return 48;
  const motif=motifs.findIndex(pattern=>pattern.test(title));
  if (motif>=0) return motif;
  const pool= /物理|化学/.test(subject)?[36,37,38,39,40,44,46,47,49,57]:
    /生物/.test(subject)?[18,20,37,41,42,43,55]:
    /金融|会计|投资|经济/.test(subject)?[9,11,14,15,28,29,30,31,32,35]:
    /思维|认知|心理/.test(subject)?[6,26,27,33,34,36,45,54,59]:
    /工程|系统/.test(subject)?[0,17,21,22,48,49,50,56,58]:
    [4,5,8,9,10,11,12,13,23,25,26,27,28,32,36,37,39,51,53,58];
  return pool[parseInt(token.slice(0,4),16)%pool.length];
}
