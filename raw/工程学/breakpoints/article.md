---
id: breakpoints
name: 断裂点
siyuan_id: 20261123000134-5e53bfc
description: 塔科马海峡大桥在不算猛烈的风中摇晃一小时后瞬间断裂——系统的退化是渐进甚至不可见的，但崩溃是突然的、剧烈的、不可逆的。
aliases:
  - Breakpoints
  - 工程断裂点
sources:
  - assets/source-f22a7605eb9727329c2ac5feee3dfabb.md
---

## 核心理解

系统可能在重复载荷或持续压力下累积损伤，到某一条件才突然失去功能。表面正常并不表示离极限还有多少距离。密切跟踪退化指标及其趋势，在功能丧失前设置检查和处置阈值。

## 适用情境


负载逐渐增加却可能突然失效，需要识别局部受损如何演变为整体中断。


## 编辑示例与边界


一辆长期使用的行李车仍能行走，但轮轴异响日渐频繁。把磨损测量与维护记录放在一起，按规定送检。工程极限受材料、使用历史与环境影响，不能凭一次成功使用倒推剩余寿命。华盛顿州交通部桥史将塔科马海峡大桥最终失稳主要归于气动扭转颤振。判断结构破坏的机制，要区分这种气动失稳与周期外力引起的强迫共振。


## 参考资料


邦比快跑《Munger Models》，第139章《断裂点》。


[Munger Models 网页原文](assets/source-f22a7605eb9727329c2ac5feee3dfabb.md)

## 相关模型


- [冗余与备份](../redundancy/article.md) — 给关键承载路径设置独立备份，能在主路径失效时分担载荷；也需核对备份是否会因同一失效原因一起失效。
  
- [安全边际](../../%E6%8A%95%E8%B5%84%E5%AD%A6%E4%B8%8E%E9%87%91%E8%9E%8D%E5%AD%A6/margin-of-safety/article.md)在投资中的作用，就是确保你和断裂点之间有足够缓冲。
  
- 断裂（归零）是[复利](../../%E6%95%B0%E5%AD%A6%E4%B8%8E%E7%BB%9F%E8%AE%A1%E5%AD%A6/compound-interest/article.md)的终极敌人：一次断裂终结所有积累。
  
- [概率思维与期望值](../../%E6%95%B0%E5%AD%A6%E4%B8%8E%E7%BB%9F%E8%AE%A1%E5%AD%A6/probabilistic-thinking-expected-value/article.md) — 评估断裂风险时需要考虑小概率但灾难性后果的期望损失。
  
  
- [被剥夺超级反应倾向](../../%E5%BF%83%E7%90%86%E5%AD%A6/deprival-superreaction-tendency/article.md) — 临近无法承受的损失时，人可能过度冒险或过早退出；实际判断应核对可选行动及其后果。
  
- [逆向思考](../../%E5%85%83%E8%AE%A4%E7%9F%A5%E4%B8%8E%E6%80%9D%E7%BB%B4%E6%96%B9%E6%B3%95%E8%AE%BA/inversion/article.md) — “我会死在哪里？”正是断裂点分析的起点。
  
- [质量控制](../quality-control/article.md)通过减少缺陷来降低系统在生产环节触及断裂点的概率。
