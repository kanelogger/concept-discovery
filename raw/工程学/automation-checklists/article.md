---
id: automation-checklists
name: 自动化与检查清单
siyuan_id: 20261123000136-76dc433
description: 一张能夹在手掌中的检查清单挽救了波音B-17轰炸机项目——当任务复杂性超过人类认知可靠处理能力时，用系统化流程替代对记忆的依赖。
aliases:
  - Automation & Checklists
  - 操作自动化与检查清单
sources:
  - assets/source-c4b483846c529cadca32fc21ccdc7360.md
---

## 核心理解

对重复、规则明确且可验证的步骤，用自动化减少手工遗漏；对条件多变和后果重大的节点，用清单提示人员观察并作决定。必须设计异常交接和人工恢复路径。

## 适用情境


例行步骤既有可自动执行的部分，也有需要人判断和确认的例外。


## 编辑示例与边界


自动填充发货地址后，遇到邮编与城市不符时停下，并向经办人显示原始输入。若经办人只会点确认，错误可被自动复制到整批订单。用异常样本定期走一遍人工处理流程。


## 参考资料


邦比快跑《Munger Models》，第149章《自动化与检查清单》。


[Munger Models 网页原文](assets/source-c4b483846c529cadca32fc21ccdc7360.md)

## 相关模型


- [容错设计与优雅降级](../fault-tolerance/article.md) — 清单能减少记忆遗漏；要在错误已经发生后继续服务，还需检测、隔离或备用机制。
  
- 检查清单体现了“先想怎么会失败”的[逆向思考](../../%E5%85%83%E8%AE%A4%E7%9F%A5%E4%B8%8E%E6%80%9D%E7%BB%B4%E6%96%B9%E6%B3%95%E8%AE%BA/inversion/article.md)。
  
  
- [避免不一致性倾向](../../%E5%BF%83%E7%90%86%E5%AD%A6/inconsistency-avoidance-tendency/article.md) — 在清单中加入“哪条新证据与上次判断冲突”，可提醒已经公开表态的人重新考虑旧决定。
  
- [冗余与备份](../redundancy/article.md) — 检查清单为人类判断提供了一层冗余保护。
  
- [故障模式分析](../failure-mode-analysis/article.md) — 检查清单的设计应基于对故障模式的系统分析。
  
- [社会认同倾向](../../%E5%BF%83%E7%90%86%E5%AD%A6/social-proof-tendency/article.md) — 清单可以要求投资者分开记录自己的依据与他人的热情，借此检查从众情绪是否替代了分析。
  
- [锚定偏差](../../%E5%BF%83%E7%90%86%E5%AD%A6/anchoring-bias/article.md) — 把是否受最近价格牵引写成固定检查项，能在每次决策前重新审视自己的参照点。
  
- [易得性偏差](../../%E5%BF%83%E7%90%86%E5%AD%A6/availability-misweighing-tendency/article.md) — 清单可以提醒决策者核查近期新闻是否只是容易想起，却未必最能代表长期情况。
