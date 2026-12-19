# Concept Discovery

<img src="web/favicon.svg" alt="" width="48" height="48">

Concept Discovery 是一个可自托管的中文个人知识卡网站。用 Markdown 整理概念、引用和作品全文，在网页里搜索、阅读和回想。仓库自带 259 张知识卡，可以按学科或更新时间浏览，也可以沿图谱追到卡片中的引用原句。

## 快速开始

安装 Node.js 24.7 或更新的 24.x 版本，在项目根目录运行以下两条命令。

```sh
npm ci
npm start
```

打开[本机知识库](http://127.0.0.1:6806)。首次启动会将仓库的 Markdown 和附件编译为 SQLite 内容包，并在后台启动阅读服务。改稿后再运行 `npm start` 即可更新。用 `npm stop` 停止服务。

## 阅读与维护

- **知识卡**默认按学科列出卡片，点击「卡堆阅读」可以逐张翻阅。有策展内容时也可按问题场景浏览。可在同页搜索正文、按标签和更新日期筛选。有自测问题的卡片可以先试着回想，再展开参考正文。
- **图谱**展示卡片之间的实际引用，可直接打开引用原句。

卡片中的原文链接仍可打开对应快照。已有资料书签也可继续使用。

在 `raw/` 编辑 Markdown 和附件，新卡可从模板开始。运行 `npm run raw -- check` 检查相互引用和材料，再运行 `npm start`，即可用网页或 CLI 读回。需要单独导出内容包时，运行 `npm run build:raw -- --raw-root raw --out .local/export-1`，每次指定新目录。[原稿格式](raw/README.md) · [知识卡模板](templates/wiki/article.md) · [Agent 技能](skills/concept-discovery/SKILL.md)

## 开发与托管

项目图解见[技术架构](docs/architecture/technical-architecture.html)、[业务架构](docs/architecture/business-architecture.html)和[部署流程](docs/architecture/deployment-flow.html)。在浏览器中打开 HTML，可从右上角菜单导出 PNG 或 PDF。

本机检查使用 `npm run check`。默认服务绑定 `127.0.0.1`。远程访问需要配置 HTTPS 和站主账户。[命令参考](docs/agent-environment/commands.md) · [托管与备份](docs/reading-experience.md) · [产品契约](specs/product-contract.md)

软件采用 [MIT 许可证](LICENSE)。

<!-- kane-agent-harness:begin readme/readme -->
## 项目协作

从根 [AGENTS.md](AGENTS.md) 进入协作规则和任务记录。开发或运行检查前，从[环境清单](project.yml)核对工具、工作目录、前置条件与副作用，按其指向的真实配置执行。首次接入工具链时，把核实过的运行方式登记在对应的项目说明中。
<!-- kane-agent-harness:end readme/readme -->
