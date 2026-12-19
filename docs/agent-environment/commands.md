# 当前命令

本机使用 Node.js 24.7 或更新的 24.x 版本及 npm 锁定的依赖。首次运行 `npm ci`，再运行 `npm start`。网页、CLI、构建和本机集成检查都可直接使用 Node.js。

| 命令 | 用途 |
| --- | --- |
| `npm start` | 编译当前原稿，启动或更新后台阅读服务。 |
| `npm stop` | 关闭本项目的本机服务。 |
| `./start-dev.sh start`、`stop`、`restart` | 从脚本所在仓库启动、停止或更新本机服务。 |
| `npm run raw -- check` | 逐份检查 Markdown、卡间引用、来源、补读和附件。 |
| `npm run build:raw -- --raw-root raw --out .local/export-1` | 将当前原稿写成独立内容包，目标须为新目录。 |
| `npm run doctor`、`npm run validate` | 分别检查 Node 与 Git 环境、仓库入口与文档链接。 |
| `npm run check` | 校验文档、原稿并运行 Node 回归。 |
| `npm run test:integration` | 在独立临时目录验证本机启动、原稿更新与读回。 |
| `npm run test:browser` | 用 Playwright Chromium 验证认证与 SQLite 阅读。 |

## 本地知识原稿

在 `raw/` 下选择学科目录，为新卡创建一个带 YAML 的 `article.md`。用稳定的英文 `id` 或目录名标识卡片。插图和补读放在相应的 `assets/`，正文中可直接使用相对路径链接到另一张卡。保留原稿根的隐藏身份与书签文件。已迁入卡片的 `id`、公开网址和历史书签可能不同。[原稿格式与模板](../../raw/README.md)

修改后运行 `npm run raw -- check`，再用 `npm start` 更新阅读服务。测试原稿副本时，用 `npm run raw -- check --raw-root /path/to/raw` 指定文件夹。旧书签解析到对应卡片，保留且可唯一确认的段落会定位到正文。缺少原稿或历史记录时，先核对上版和当前文件，再重试构建。

## 离线构建只读内容包

从仓库的原稿导出一个新版本。

```sh
npm run build:raw -- --raw-root raw --out .local/export-1
```

内容包包含 `knowledge.sqlite`、`assets/` 和 `manifest.json`。更新既有正式库时，指定该库的上一核准版本和站主独立保存的清单 SHA-256。请将下列路径和摘要替换为本次已核实的值。

```sh
npm run build:raw -- --raw-root raw --out /path/to/new-release \
  --previous /path/to/approved-release --previous-sha256 VERIFIED_MANIFEST_SHA256
npm run content:inspect -- /path/to/new-release VERIFIED_LIBRARY_ID
```

上版提供公开卡片 ID、旧段落和附件的归属，以及历史来源、提案与事件。已有卡的原稿缺失时，先找回对应原稿或核对归档处置。需归档的卡保留文件，并在 YAML 中设 `status: archived`。本机新建库的库存与正式库可不同，正式更新以该站已经核准的库存为准。若上一正式版含仅在该站维护的额外活动卡，可在已核实需继续保留的前提下，为上面的命令追加 `--retain-unmatched`。此选项要求提供上一版及其独立摘要，且当前原稿至少匹配该版的一张活动卡。它携带正式版独有的活动卡、补读、书签和附件。用新清单的 `inputs.retainedMainIds` 核对实际携带的主卡。日后要编辑其中一张，可用原有标识补回原稿。

内容包还需经过站主核准、认证卷和累计删除记录核对，方可对外提供阅读。[单容器发布与恢复](content-release.md)

## 只读应用 CLI

本机运行 `npm start` 后，在项目根目录执行以下命令。默认客户端配置位于 `.local/reader/client.json`。要读取其他实例，可将 `CONCEPT_DISCOVERY_CONFIG` 指向该实例的私有客户端配置。独立令牌留在目标配置引用的文件或环境变量中。

```sh
printf '%s\n' '{"query":"瓶颈","limit":5}' | node bin/concept-discovery.mjs search
```

| 读取内容 | 命令 |
| --- | --- |
| 卡片列表、搜索、结构化字段、整篇正文 | `list`、`search`、`get`、`get-document` |
| 资料和自测问题 | `sources-list`、`source-get`、`wiki-card` |
| 历史整理提案和知识事件 | `wiki-proposals`、`wiki-proposal`、`wiki-events` |

`list` 的 `includeTags: "page"` 为当页条目返回 `items[].tags`。需要当前关键词和日期下的全部可选标签时，使用 `includeTags: true` 并读取顶层 `tags`。指定 `tag` 时先筛选再分页。

网页与日常 CLI 使用相同的只读命令清单，公开 `get-document` 返回 `editable: false`、`deletable: false`。查询从 stdin 接收 JSON，成功时输出 `{ok:true,data}`，失败时向 stderr 输出错误并返回非零状态。旧写入命令会被拒绝。[应用与卡片读取](../../skills/concept-discovery/SKILL.md) · [原文与历史提案读取](../../skills/concept-discovery/references/wiki-workflows.md)

## 应用启动与状态

`npm run build:web` 使用 esbuild 将现有 React 组件打包到 Preact 兼容层，版本由锁文件固定。构建清单包括有指纹的 JS、CSS、WebP。公开的美术素材来自 `web/art/`，知识库附件仍由受保护的内容服务提供。重新运行 `npm start` 刷新本机程序和内容。

`npm start` 在后台监听 `127.0.0.1:6806`。设置 `CONCEPT_LOCAL_PORT` 可选用其他回环端口。网页读取本机当前版本，`GET /api/status` 返回 `{"ok":true,"data":{"readOnly":true}}`。运行 `npm stop` 关闭服务。

### 网页加载耗时

用 `node tests/performance/field-load.mjs --fixture` 跑隔离列表，用 `--fixture --view card` 验证带 HTTPS 站主会话的合成阅读。各组输出五对冷访与正常二访、资源传输字节和内容可读时间。用 `node tests/performance/shadow-list.mjs` 对 SQLite 的已登录列表按相同条件采样，核实仍有会话重验、内联数据已被消费且没有重复请求首屏列表。缓存与去敏回归可单独运行 `node --test tests/performance/field-load.test.mjs`。

实站测量以读者实际入口为准。例如 `node tests/performance/field-load.mjs --url https://kb.example.com/cards --view cards --owner-login` 会打开专用浏览器让站主登录；替换为自己的站点。对未登录入口可使用 `--view login`。每对使用新上下文，二访在同一上下文新开页。JSON 写向标准输出，可保存在忽略目录 `.local/performance/`。保留失败样本；零个可读样本时无法计算页面性能。合成测量、公网登录页和已登录阅读页分别报告。

## 开通和恢复站主

本机回环服务可以直接阅读。对外部署使用 HTTPS、独立站主账户和专用认证卷。站主可在目标服务配置下运行 `node bin/auth-admin.mjs init` 开通账户，用 `reset-password` 改密，或用 `revoke-all` 撤销现有会话。首次配置和开通前，将 `CONCEPT_SERVICE_CONFIG` 指向目标 HTTPS 服务配置，并在可信的交互终端操作。恢复时使用现行交割流程核对认证卷身份、撤销旧会话及分享，再开放入口。[控制目录和认证交割](content-release.md#控制目录与认证交割)

## 站主卡片维护与冷备门禁

在本机维护当前原稿、正式包和独立的累计删除记录。每次切换前核对活动卡、归档卡、已删卡以及共享附件。先关闭入口、读回核准检查点与认证卷状态，完成交割和业务读回后再开放。[正式站流程](content-release.md)

## 配置微信转发样式

微信公众号需具备网页分享接口权限。在微信公众平台为该公众号配置网站 HTTPS 域名为「JS 接口安全域名」。若要求上传域名校验文件，将平台下发的原文件放在反向代理上的指定路径，并从公网验证其可读取。若公众号启用了接口 IP 白名单，把应用请求微信 API 时使用的公网出口 IP 加入白名单。沿用已有 AppSecret，避免影响公众号的其他集成。 [微信 JS-SDK](https://developers.weixin.qq.com/doc/offiaccount/OA_Web_Apps/JS-SDK.html) · [腾讯云域名配置文档](https://cloud.tencent.com/document/product/1301/100434)

在目标私有目录的 `service.json` 增加以下可选对象，使用真实 AppID。AppSecret 写入同目录的独立文件，权限为 0600，属主为应用容器用户。服务端只从该文件读取 AppSecret。配置后重建或重启应用容器。

```json
{
  "wechatShare": {
    "appId": "wx0123456789abcdef",
    "appSecretFile": "wechat-app-secret"
  }
}
```

在合成知识卡的隔离验收环境校验转发素材后，创建分享链接，并在微信内打开完整地址。用右上角菜单实际转发到好友会话和朋友圈，核对收件人看到的卡片与落地正文。微信朋友圈样式使用标题与封面。公众号配置缺失时仍可使用普通分享及网页预览。更新应用后，旧分享可以启用新版转发预览，再复制新链接。若临时回滚到独立预览上线前的应用，已发新版链接可通过移除 `/share/` 后的预览标识并保留 `#` 后的凭证打开旧版正文。

仓库中的转发素材位于 `server/share-materials/catalog.json` 及同目录的 `covers/`。发布时将适用素材放入该版内容包的 `share-materials/`。浏览器不会公开提供整份素材目录。封面文案更新后，在装有 Chromium 的 macOS 上运行 `node scripts/generate-share-covers.mjs` 重新生成 PNG。只创建或启用单张卡的分享时，才公开该卡的标题、摘要和封面。
