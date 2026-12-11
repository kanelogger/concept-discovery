# 0086 清理仓库无用代码

Status: ready-for-human

## 目标与范围

找出并清理仓库中已退役的遗留代码（思源内核适配、双容器与旧 HTTP 读取层、原稿反向同步/导出、卡片生命周期/数据库优先 4 小时导出守护进程及前端 `/archives` 维护路由、Git/GitHub 删除账本工作流、过渡期 `freeze:content` / `build:content` 编译入口及仅测试这些子系统的 60 个旧测试），简化 20 个现役模块内部的死代码与冗余导出，卸载未使用的 `mdast-util-gfm` 和 `micromark-extension-gfm`（更新 `package.json` / `package-lock.json`），同步相关文档和技能链接，并保留所有现役产品契约（`specs/product-contract.md`）、用户已有的 5 处 `raw/acceptance-fixtures/` 未暂存删除以及 `.local/` 历史私有资料。

## 决策与进度

- 规划阶段曾启动独立只读子会话 `Plan Reviewer`（`284d6004-a26f-4828-8af1-5963a5617ff6`）进行方案审阅，因模型配额耗尽（`RESOURCE_EXHAUSTED (code 429)`）未能完成；由主执行者核对全仓导入图、258 张原稿编译前后对照、回退镜像 SQLite 兼容性及 349 份 Markdown 链接后继续推进。
- 保留 `documents.payload` 中的 `requiresFreeze: false` 字段与 `lib/content-reader-store.mjs` 的 `authoredGet` / `frozenGet` 兼容读取，确保与已部署的回退程序镜像兼容。
- 历史文档（`LESSONS.md`、`docs/plans/route-a-implementation-plan.md`、`tasks/0082-standalone-raw-reader.md`、`.agents/skills/delete-concept-card/references/no-retained-identity.md`）中指向已删文件的相对链接已固定到 `origin/main` 已发布提交 `5e678dbef226eb2f3a182362b72274242839efeb`。
- 独立只读审阅者 `Final Diff Reviewer`（`c95f599c-25ab-4cf9-908d-512ec331b0b8`）核对了契约、回退兼容、悬空引用与提交边界，未发现 P0/P1 回归；指出了 1 处 P2（`tests/performance/card-fixture.mjs` 使用 `## 理解` 而非 `## 核心理解` 且未传 `origin: url`）及 2 处 P3（`lib/read-contract.mjs` 残留未引用导出 `fixedFields`；任务状态与验证表格待同步）。均已修复并重跑相关检查。
- 独立修复复核者 `Post-Fix Reviewer`（`d542fbf4-5196-4cb0-a6eb-06af1484ad7b`）复核修复后差异与复验记录，确认 P0/P1/P2/P3 清零且 5 处 `raw/acceptance-fixtures/` 既有删除未受影响。

## 验证

| 场景 / 改动风险 | 预期结果 | 检查 / 命令 | 实际结果与未覆盖范围 |
| --- | --- | --- | --- |
| 258 张真实原稿编译等价性 | 修改前后 `manifest.json` 逐字节一致，SQLite 各表内容一致 | 修改前后 `buildRawContent` 基线快照比对 | 通过：`manifestSha256` 同为 `beed00aab14e07833bc1ab8befe6b52a180b241e1047a1bde4f48b999b842c2b`，`documents` 258、`identities` 42,295、`tags` 405、`records` 0、`assets` 49、`views` 2 完全一致；临时输出已删除 |
| 仓库入口、文档链接与原稿检查 | 零断链、原稿 258 张卡片与 55 项附件通过 | `npm run doctor`、`npm run validate`、`npm run raw -- check` | 通过：Node v24.22.3、Git 2.56.1；349 份 Markdown 链接通过；258 张卡与 55 项附件通过 |
| 前端打包与资源清理 | 成功构建且无已删生命周期/提醒分包 | `npm run build:web` | 通过（247ms）；`web/generated/` 无 `card-lifecycle` 或 `manual-deletion-notice` 产物 |
| Node 全量回归与本机集成 | 全部通过且无悬空导入或已删依赖引用 | `npm run check`、`npm run test:integration` | 通过：`npm run check`（`validate` + `raw check` + 161/161 单测，因回环监听使用 `BypassSandbox` 重跑；P3 修复移除 `fixedFields` 后已重跑通过）；`npm run test:integration` 1/1 通过（`BypassSandbox`）；全仓静态扫描零悬空导入或已删依赖引用；未在当前环境执行需 Docker 守护进程的 `test:content-container` / `test:content-offline` |
| 浏览器与性能采样回归 | Chromium 登录/分享/阅读/图谱/图鉴及图谱/列表性能夹具通过 | `npm run test:browser`、`node --test tests/performance/field-load.test.mjs`、`node tests/performance/field-load.mjs --fixture --view graph` | 通过：`test:browser` 17/17（`BypassSandbox`）；`field-load.test.mjs` 1/1（`BypassSandbox`）；修复 `card-fixture.mjs` 后实测 `--fixture --view graph` 冷访 5/5、二访 5/5 全部通过（`BypassSandbox`） |
| 差异格式与最终独审 | 无格式错误，完成独立审阅与修复复核 | `git diff --check`、独立审阅 | 通过：`git diff --check` 无告警；`Final Diff Reviewer` 未见 P0/P1，`Post-Fix Reviewer` 复核确认 P0–P3 清零 |

## 交接

已完成全部清理、迁移、文档同步、验证与独立审阅，保留 `raw/acceptance-fixtures/` 下 5 项已有未暂存删除并形成本任务独立本地提交。
