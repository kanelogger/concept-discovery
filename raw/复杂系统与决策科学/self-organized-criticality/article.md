---
id: self-organized-criticality
name: 自组织临界性
siyuan_id: 20261123000137-ca50853
description: 沙堆会自发演化到临界状态，每添一粒沙都可能引发任意规模的雪崩——从地震到金融崩盘，灾难性大事件与日常小波动有完全相同的触发机制。
aliases:
  - Self-Organized Criticality
  - SOC
  - 自组织临界
sources:
  - assets/source-4c139eb1545febbe354a937a9f4c29a1.md
---

## 核心理解

有些受缓慢驱动、能局部释放压力的系统，会自行接近临界状态，小扰动可能引起规模差异很大的级联。沙堆模型里不断加沙、局部超阈值便向邻近位置转移，是这种机制的理想化例子。

## 适用情境


持续微小输入间或引发大规模变化，需要检验系统是否会自行接近临界状态。


## 编辑示例与边界


面对偶发大拥堵，可区分最后进入的车辆与事前积累的密度和连接方式。检验是否真符合自组织临界性，要看驱动、局部阈值、级联机制及数据；只看到一次大事件或重尾分布还不够。


## 参考资料


邦比快跑《Munger Models》，第157章《自组织临界性》。


[Munger Models 网页原文](assets/source-4c139eb1545febbe354a937a9f4c29a1.md)

## 相关模型


- [正常事故](../../%E5%B7%A5%E7%A8%8B%E5%AD%A6/normal-accidents/article.md)理论考察意外耦合与有限处置时间，自组织临界模型考察局部扰动能否演成大规模级联。外部冲击也可参与两类过程。
  
- [脆弱性与反脆弱性](../fragility-antifragility/article.md) — 自组织临界模型提示小扰动可能触发大级联；若要让系统从扰动中受益，还需能隔离损失并利用反馈改进。
  
- [紧耦合与松耦合](../../%E5%B7%A5%E7%A8%8B%E5%AD%A6/tight-coupling-loose-coupling/article.md) — 在沙堆模型中，局部阈值、邻接和耗散规则一起影响级联。把模型用于实际系统时，应查哪些连接能截断传播。
  
- 雪崩是[涌现](../emergence/article.md)现象的一种：大量沙粒局部互动的结果无法从单个沙粒的属性中预测。
  
- [相变与临界现象](../../%E7%89%A9%E7%90%86%E5%AD%A6%E4%B8%8E%E5%8C%96%E5%AD%A6/phase-transitions/article.md) — 一些缓慢驱动、局部耗散的模型会在无须精调外部参数时呈现临界统计特征。具体系统是否如此，需检验驱动方式和事件分布。
  
- [不对称性与凸性](../../%E6%95%B0%E5%AD%A6%E4%B8%8E%E7%BB%9F%E8%AE%A1%E5%AD%A6/asymmetry-convexity/article.md) — 极端事件可能因幂律尾而更常见；这些事件对某项决策有利还是有害，取决于暴露方向和收益函数。
  
- [安全边际](../../%E6%8A%95%E8%B5%84%E5%AD%A6%E4%B8%8E%E9%87%91%E8%9E%8D%E5%AD%A6/margin-of-safety/article.md) — 为低频大冲击留余量时，需要说明按哪种范围设计，以及超出承载能力时如何隔离损失。
  
- [概率思维与期望值](../../%E6%95%B0%E5%AD%A6%E4%B8%8E%E7%BB%9F%E8%AE%A1%E5%AD%A6/probabilistic-thinking-expected-value/article.md) — 当真实尾部比正态模型更厚时，沿用正态参数会低估某些极端事件的频率；概率分析本身可以采用其他分布。
