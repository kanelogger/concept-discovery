# 0073 保存逆向思维网页

Status: ready-for-human

## 目标与范围

使用 kane-url-to-markdown 将 [Munger Models 的逆向思维页面](https://mungermodels.com/models/inversion)保存为 inversion.md（`7e37bcd:docs/assets/inversion.md`）。

## 验证

- 读取已加载网页中的正文、导语与常见问题，去除页面导航、推广和交互按钮。将六条交互检查项保留为静态 Markdown 列表。
- 从实际文件解析 Markdown，与浏览器 DOM 对照。规范化空白后的全文、19 个小标题、12 个链接及六条检查项一致。已保留原 URL、页面标题、语言和获取时间。
- `npm run validate` 校验任务指针和文档链接。此次只保存资料与归档记录，未运行应用测试。

## 交接

已结束本次浏览器任务会话并清理提取临时文件。资料可从上述路径打开。
