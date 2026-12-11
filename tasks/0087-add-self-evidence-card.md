# 0087 新增自明性知识卡

Status: ready-for-human

## 目标与范围

新增 [自明性](../raw/metacognition-and-thinking-methods/self-evidence/article.md) 知识卡，说明其源自逻辑学与认识论的核心含义（“不证自明、无需外部解释就能成立”）、哲学与公理化演进、运用步骤、案例、边界误用、权威参考来源及卡间关联，并同步更新学科导读与原稿总览计数。

## 决策与进度

- 对照斯坦福哲学百科全书（SEP）关于基础主义（Foundationalism）、先验辩护（A Priori Justification）与弗雷格—希尔伯特之争（Frege-Hilbert Controversy）及亚里士多德第一原理/无矛盾律资料撰写，兼顾经典逻辑起点与现代形式公理化修正。
- 卡片主归属放在「元认知与思维方法论」（与第一性原理、笛卡尔方法、可证伪性等推理原则一致），同时通过 `also_in: [历史学与哲学]` 收录进「历史学与哲学」导读。
- 同步更新 `raw/metacognition-and-thinking-methods/README.md`、`raw/history-and-philosophy/README.md` 与 `raw/README.md` 收录数（总数 258 → 259）。

## 验证

| 检查 | 结果 |
| --- | --- |
| `npm run raw -- check` | 通过。原稿共 259 张卡片、55 项附件，`valid: true`。 |
| `npm run validate` | 通过。仓库入口、任务指针和本地链接有效。 |
| 临时 SQLite 内容包构建与读回 | 通过。`build:raw` 编译 259 张卡片、1958 条图谱边；经 `server/content-reader.mjs` 核对「自明性」「不证自明」「Self-evidence」「无矛盾律」均可搜到本卡，按 ID 读回标题、双学科标签、Markdown 与 HTML 完整。临时目录 `/tmp/cd-verify-self-evidence` 已清理。 |
| `git diff --check` 与差异审查 | 通过。仅包含新增卡片、三级导读/总览和本任务记录，未触碰工作树原有修改。 |

## 交接

本次完成本地原稿撰写、导读更新与离线构建读回验证。线上发布、浏览器实机和全量代码回归未运行；本任务仅调整静态知识内容与任务记录。
