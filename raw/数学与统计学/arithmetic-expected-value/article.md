---
id: arithmetic-expected-value
name: 算术期望值
siyuan_id: 20261123000121-82366e6
description: 算术期望是各结果数值乘以各自概率再求和。
aliases:
  - Arithmetic Expected Value
  - 期望值计算
  - 数学期望
sources:
  - assets/source-c96d992b14d7e373bf57b6baf26b8ec5.md
---

## 核心理解

算术期望是各结果数值乘以各自概率再求和。用同一口径的净收益，计入所有可能分支和失败时付出的代价，才可在长期或重复选择中比较平均价值。

## 适用情境


多种结果会按不同概率出现，想用同一尺度估算其平均价值。


## 编辑示例与边界


抽奖花四元，十分之一机会拿三十元，其余无奖金。平均毛收入三元，每次净期望为负一元。一次仍可能中奖。若多次损益以比例连乘、途中可能耗尽本金，另需考察存活概率与几何增长。


## 参考资料


邦比快跑《Munger Models》，第76章《算术期望值》。


[Munger Models 网页原文](assets/source-c96d992b14d7e373bf57b6baf26b8ec5.md)

## 相关模型


- [概率思维与期望值](../probabilistic-thinking-expected-value/article.md) — 先列出互斥且覆盖主要可能性的结果，再将各自收益乘概率求和，便能把概率判断转成可比较的平均收益。
  
- [少下注下大注](../../%E6%8A%95%E8%B5%84%E5%AD%A6%E4%B8%8E%E9%87%91%E8%9E%8D%E5%AD%A6/bet-seldom-bet-big/article.md) — 投资机会应同时比较胜率、获胜收益和失败损失；是否值得集中投资，还取决于资本承受能力。
  
- [彩池投注系统](../../%E6%8A%95%E8%B5%84%E5%AD%A6%E4%B8%8E%E9%87%91%E8%9E%8D%E5%AD%A6/pari-mutuel-system/article.md) — 彩池中的赔率反映下注者如何分配资金，预测往往还须比较自己的胜率估计。类似地，企业受欢迎与价格是否合算是两问。
  
- 算术期望值比较不同结果的加权平均，[安全边际](../../%E6%8A%95%E8%B5%84%E5%AD%A6%E4%B8%8E%E9%87%91%E8%9E%8D%E5%AD%A6/margin-of-safety/article.md)用来审视估计出错后能否承受损失。保险可能有负的期望净现金收益，却能防止一次难以承受的损失。
  
- [不对称性与凸性](../asymmetry-convexity/article.md) — 收益和损失幅度不对称时，同样的胜率可能给出很不同的期望；将每个方向的实际金额分别加权。
  
- [大数定律](../law-of-large-numbers/article.md) — 在独立同分布且期望绝对值有限等条件下，大量重复试验的样本平均值趋近期望；单个结果和有限期总收益仍有不确定性。
  
- [基本算术与数量级估算](../basic-arithmetic-order-of-magnitude-estimation/article.md) — 把一项罕见损失的概率乘以其大致金额，先做数量级检查，就能判断它是否足以改变整体期望。
  
- [复利效应](../compound-interest/article.md) — 要把正期望的机会转化为持续的财富增长，还需考虑再投资、损失幅度和仓位，尤其要避免单次失败耗尽本金。
