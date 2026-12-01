# 0074 补充逆向思考的网页原文

Status: ready-for-human

## 目标与范围

将已保存的 Munger Models 网页（`7e37bcd:docs/assets/inversion.md`）补到[逆向思考卡片](../raw/metacognition-and-thinking-methods/inversion/article.md)的原稿目录。

## 决策

两份原文的开头和主要小节对应同一篇文章。沿用旧来源的标识与作者记录，将网页原文（`7e37bcd:raw/元认知与思维方法论/inversion/assets/source-4aafd0533ebdba021ee5bada52166fef.md`）收录为第 2 版，使用抓取文件中的标题、URL 和获取时间。第 1 版及其链接继续保留。

## 验证

- `npm run raw -- check` 通过，识别 259 张卡和 213 份来源。新快照与抓取文件逐字节一致。
- 离线资料编译通过。读回同一来源的第 1、2 版，核对快照哈希与两个卡片链接。仓库文档及引用通过 `npm run validate`。
- 改动仅交付本地原稿。未同步知识库、发布网站或运行应用集成测试。
