# 当前环境入口

本机阅读和原稿构建使用 Node.js 24.7 或更新的 24.x 版本和锁文件中的 npm 依赖。在仓库根目录运行 `npm ci`、`npm start`，从 `http://127.0.0.1:6806` 阅读。`npm stop` 关闭后台服务。[执行环境](project.yml) · [项目清单](project.json) · [命令说明](docs/agent-environment/commands.md)

`raw/` 保存 Markdown、附件和兼容书签。生成的本机内容包、客户端配置及令牌保存在 `.local/reader/`。项目原有的 `.local/knowledge/`、`.local/concept-discovery.sqlite` 与其他历史数据是保留资料，测试和清理使用独立目录。

正式站运行单个 Node.js 应用容器。站主提供经过核准的内容包，为认证数据和核准记录保管独立备份。服务器从磁盘启动和恢复。[正式发布与备份](docs/agent-environment/content-release.md)

[任务状态](workflow-state.json)只保存当前交接。验证按[风险](rules/testing.md)选择。
