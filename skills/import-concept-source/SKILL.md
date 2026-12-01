---
name: import-concept-source
description: 将网页全文或已保存的 Markdown 收录到指定知识卡。在卡片内维护作品、出处与相关概念，或按明确要求单独保存原文快照。
---

# 补充知识卡原文

在 Concept Discovery 仓库中执行，从 [raw 格式](../../raw/README.md)确认来源、资料目录和卡片标识。只收到 URL 时用标题、URL 标识、卡片别名和已有来源确认目标。多张卡都匹配且无法判定时，先提供候选。保存网页但没有指定知识库用途时，使用 URL 转 Markdown 流程。

## 获取并核对

使用已有网页读取工具取得全文，或调用当前环境可用的 `kane-url-to-markdown`。把 Markdown 放在临时目录或用户指定的位置，带 `title`、最终 `url`、`fetched_at` 和已核实的作者等元数据。保留原文、引文、列表和链接。对照原页抽查开头、中段和结尾，并确认导语、正文后的问答与互动清单文字都已保存。网页工具返回截断文本或丢失链接时，读取已加载的浏览器正文再转换。

先与卡片的「作品全文」及 `sources` 比较。作者、开头、主要小节和问答可用于判断是否同一篇。等同内容补齐缺失的出处后保留一个入口。不同作品分别收录。

随卡维护的作品写入 `article.md` 的「作品全文」。更新该作品的小节，保留作者、自己的笔记、独有内容和可核实的引用。相关概念优先链接到已确认的本地卡片。随后运行 `npm run raw -- check`。

## 单独保存来源快照

对明确要求保留原始材料及版本身份的来源，使用这一流程。

从仓库根调用只读的[规划脚本](scripts/plan-source.mjs)。下面的 `--replaces` 仅在已确认是同一篇文章时使用，值为旧旁注的 `id`。测试用 `--raw-root` 指向隔离副本。

```bash
node skills/import-concept-source/scripts/plan-source.mjs --card <卡片标识> \
  --markdown <已核对的Markdown路径> --replaces <旧快照ID>
```

- 按返回的 `source.path` 逐字节复制 Markdown，在同名 JSON 中写入 `source.metadata`。路径从原稿根计算。`reuse: true` 时沿用已有文件与获取时间。
- 在卡片 YAML `sources` 中登记 `source.relativePath`。同一文章更新时替换旧路径，同时改指正文里对旧原文的链接。卡片已有「参考资料」时可在那里增加一个明确的入口。保留卡片的理解、问答和其他作品。
- 若返回独占旧快照的 `previous.archive`，将旧 Markdown 和同名 JSON 原样移至该资料目录。在 `archive.article` 填 `kind: source`、旧标题 `name`，用 `sources: [<archive.relativePath>]` 登记原文。旧记录已被别处引用时保留在现有路径。按[快照契约](../../specs/wiki-content.md#来源与快照)保留历史标识和初始导出记录。已经存在多个版本时，可多次对同一个当前版本规划移出旧引用。
- 检查各目标路径和当前文件字节后应用改动。若 Git 将转换器产生的段落硬换行报告为行尾空白，可在生成新快照前用行末反斜杠表示同一换行，再核对渲染。保留代码缩进及已登记快照的原字节。
- 若中断在写完新 Markdown 与旁注之后，使用同一个输入复跑规划。规划会复用一致的文件，并列出待更新的卡片引用。若只剩单个文件或已有文件不符，先核对字节与原计划。

## 验证和交付

运行 `npm run raw -- check`、`npm run validate` 与 Git 差异检查。测试时为原稿检查传入同一个 `--raw-root`。对照新旁注的哈希、版本、出处和实际文件。用 [compileContentMaterials](../../lib/content-materials.mjs) 和 [compileRawCard](../../lib/raw-format.mjs) 核对每篇作品只有一个当前卡片链接，旧快照仍解析到同一 ID 和原文。已有正式库的历史记录从上一核准内容包继承。新原稿可直接构建并通过资料页核对。[内容编译说明](../../docs/agent-environment/commands.md#离线构建只读内容包)

只要求测试时在隔离原稿副本里执行，从真实 URL 或已提供的 Markdown 走完整流程，复跑并检查是否出现重复来源。交付时给出当前原文、卡片及实际验证范围。正式发布按用户明确授权执行。
