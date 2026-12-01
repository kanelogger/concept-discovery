---
id: quality-control
name: 质量控制
siyuan_id: 20261123000135-c84b73f
description: 德明用八个晚上的课程改变了日本制造业的命运——20个环节各95%合格率最终只有36%的产品合格，质量必须在过程中控制而非终端检验。
aliases:
  - Quality Control
  - 过程质量控制
sources:
  - assets/source-6f21432d8e9a3c0008fc6ac9f7091bb5.md
---

## 核心理解

质量控制把波动当作过程信号。在关键步骤持续抽样并记录时间顺序，区分过程自身的常见波动和需要追查的特殊原因。末端检验能拦截坏品，过程改进能减少坏品产生。

## 适用情境


连续出现质量波动，需要区分常规变异与值得立即追查的异常原因。


## 编辑示例与边界


灌装重量单次略有起伏不必立即调机器；若均值连续偏移，可核对换班、原料和设备。控制限反映过程实际波动，规格限来自用户要求，即使过程稳定也可能稳定地产出不合格品。


## 参考资料


邦比快跑《Munger Models》，第143章《质量控制》。


[Munger Models 网页原文](assets/source-6f21432d8e9a3c0008fc6ac9f7091bb5.md)

## 相关模型


- [概率思维与期望值](../../%E6%95%B0%E5%AD%A6%E4%B8%8E%E7%BB%9F%E8%AE%A1%E5%AD%A6/probabilistic-thinking-expected-value/article.md) — 若产品须逐工序合格，各道工序在此前均已合格条件下的通过率之积为最终通过率，总缺陷率为一减去该值。
  
- [大数定律](../../%E6%95%B0%E5%AD%A6%E4%B8%8E%E7%BB%9F%E8%AE%A1%E5%AD%A6/law-of-large-numbers/article.md) — 当过程稳定，增加抽样有助于更清楚地估计缺陷比例。过程或原料已经改变时，合并更多历史批次可能掩盖新的变化。
  
- [复利效应](../../%E6%95%B0%E5%AD%A6%E4%B8%8E%E7%BB%9F%E8%AE%A1%E5%AD%A6/compound-interest/article.md) — 若每轮改进按同一比例降低剩余缺陷，影响会按比例累积；实际改进速度常随瓶颈和测量上限改变。
  
- 质量控制在生产中的作用类似[安全边际](../../%E6%8A%95%E8%B5%84%E5%AD%A6%E4%B8%8E%E9%87%91%E8%9E%8D%E5%AD%A6/margin-of-safety/article.md)在投资中的作用：为不可避免的变异预留缓冲。
  
- [冗余与备份](../redundancy/article.md) — 过程控制降低缺陷产生的概率，冗余在缺陷发生后维持功能；二者都可以用在硬件或软件中。
  
- [断裂点](../breakpoints/article.md) — 过程波动变大时，更多产品可能接近规格边界；偏离目标的均值也能造成问题，应同时观察这两项。
  
  
- [避免怀疑倾向](../../%E5%BF%83%E7%90%86%E5%AD%A6/doubt-avoidance-tendency/article.md) — 发现一次异常后，可以先按清单复查测量、取样与过程变化，避免为消除疑惑而过早选定原因。
  
- [自视过高的倾向](../../%E5%BF%83%E7%90%86%E5%AD%A6/excessive-self-regard-tendency/article.md) — 质量控制强迫你承认“我的判断可能有误”，对抗过度自信。
  
- 快速[迭代与原型](../iteration-prototyping/article.md)测试是质量控制的前置环节：在早期发现问题远比后期修复成本低。
  
- [逆向思考](../../%E5%85%83%E8%AE%A4%E7%9F%A5%E4%B8%8E%E6%80%9D%E7%BB%B4%E6%96%B9%E6%B3%95%E8%AE%BA/inversion/article.md) — 在决策流程里固定加入“这笔投资会怎样失败”的检查，可以减少不同时间、不同人判断时遗漏风险的差异。
