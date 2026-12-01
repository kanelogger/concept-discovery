# 0075 整合逆向思考原文

Status: ready-for-human

## 目标与决策

[逆向思考卡片](../raw/metacognition-and-thinking-methods/inversion/article.md)只引用一份网页原文（`7e37bcd:raw/元认知与思维方法论/inversion/assets/source-4aafd0533ebdba021ee5bada52166fef.md`）。两份材料的文章段落和问答内容一致，沿用带出处 URL、导语和链接的网页版。

按现有独立资料格式保留旧快照（`7e37bcd:raw/未归档/source-a4d015a01df1c7d077b8b095964d1312/article.md`），原快照正文和旁注逐字节迁出卡片目录。保留初次导出的历史绑定，旧快照 ID 继续解析到同一正文。

## 验证

- 解析两版 Markdown，规范化排版与空白后对照文章正文及六条问答，内容一致。卡片目录仅有网页版原文，编译后的卡片仅有一个资料链接。
- `npm run raw -- check` 和 `npm run validate` 通过。离线资料编译读回新旧两条快照，旧正文和旁注与迁出前逐字节一致，历史 URL 仍使用原快照 ID。
- 离线同步计划样本复用旧快照 ID，并报告原路径已移出。此次仅整理本地原稿，未同步知识库或发布站点。
