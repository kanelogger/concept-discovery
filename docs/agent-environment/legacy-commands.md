# 历史实例的维护和迁移

本页用于识别历史版本、核对旧回执和显式运行兼容测试。当前启动、原稿构建与正式发布见[现行命令](commands.md)。旧实例须使用与其数据匹配的程序和私有配置。显式维护入口是 `npm run raw:legacy` 与 `npm run deploy:legacy-init`，容器配置在 [compose.legacy.yaml](../../deploy/compose.legacy.yaml)。旧实例端到端和浏览器回归分别用 `npm run test:legacy-integration` 与 `npm run test:legacy-browser`。

存储布局、内核或恢复格式改变时，另执行 `node tests/service/wiki-backup-restore.mjs` 冷备恢复检查；普通集成不运行它。失败隔离栈可用 `node tests/service/runtime.mjs cleanup <run-id>` 精确回收。

Docker 不可用时，可为 `npm run test:lifecycle` 显式设置 `CONCEPT_SIYUAN_KERNEL`，指向校验过的 macOS 版思源 3.8.9 内核。此模式使用独立临时用户目录、知识库和回环端口，验证合成卡及恢复业务链路。Compose 挂载与 Linux 进程锁仍用容器模式验收。[思源 3.8.9 官方发布](https://github.com/siyuan-note/siyuan/releases/tag/v3.8.9)

## 本地知识原稿

在仓库根运行下列命令。原稿默认位于 `raw/`，目标实例的私有配置默认位于 `.local/knowledge/`。检查文件只需项目 Node 依赖。查询实例、预览、写入和导出还需要正在运行的目标 Compose 栈，以及访问本机 Docker 的权限。

| 命令 | 用途 |
| --- | --- |
| `npm run raw:legacy -- check` | 离线检查 YAML、标识、卡间引用、来源、补充阅读和附件。 |
| `npm run raw:legacy -- sync --dry-run` | 列出目标库中待更新的对象、缺失原稿和修订冲突。 |
| `npm run raw:legacy -- sync` | 冻结输入，执行变更，读回并保存当前实例的基线。中断后重新执行同一命令，继续已冻结的操作。 |
| `npm run raw:legacy -- retire-sources <清单> --sha256 <摘要> --dry-run` | 核对同库的退役清单、来源快照、导入收据、绑定和活动文档引用。移除 `--dry-run` 执行。中断后用同一清单和摘要续跑。 |
| `npm run raw:legacy -- archive <英文标识>` | 按绑定的文档 ID 和修订号显式软归档。命令返回恢复用的操作 ID。 |
| `npm run raw:legacy -- archives` | 核对 Git 原稿、目标实例的归档绑定、回执和写后文档。用 `--git-only` 离线列出原稿已标记的归档卡。 |
| `npm run raw:legacy -- status <操作ID>` | 在所选实例核对一份已有回执的状态及可用修订信息。 |
| `npm run raw:legacy -- recover <操作ID> --revision <写后修订或哈希>` | 按原回执和完整的 64 位十六进制修订或哈希，受保护地恢复一次有备份的操作。 |
| `npm run raw:legacy -- export <新目录>` | 从所选库导出独立副本。目标必须是全新目录。 |

用 `--raw-root <目录>` 选择另一份原稿，用 `--private-root <目录>` 选择另一套私有配置，加 `--json` 取得单行 JSON 输出。写入之前会核实 Compose project、应用和内核的真实挂载与网络。两个从同一冷备恢复的数据库会拥有相同的库标识，使用时需选对私有目录。

正文里写 `[[英文标识|显示文字]]` 或指向另一篇 `article.md` 的相对链接。同时新增的卡可以互相引用。修改原文会创建独立快照，旧出处仍可读。修改附件会按文件内容写入新版本。所选库中的已绑定文档发生独立修改时，同步会报告冲突。

将原附件移动或重命名后，若文件哈希在旧绑定和现有附件中各唯一，且目标库仍有同一份内容，预览会在 `assetMoves` 中列出新旧原稿路径。同步会更新本机绑定，沿用库中的附件地址。

归档前先核对引用该卡的其他原稿。希望保留归档稿时，在 YAML 写入 `status: archived`；从活动目录移除也可以。普通同步只报告缺失项。形成新冷备时一并保存私有根内的 `raw-sync/`，其中包含当前实例的绑定、操作状态和未完成批次。恢复原实例的历史书签与操作回执使用完整冷备。将 Git 原稿同步到全新实例可重建原稿中收录的卡片、原文快照、附件与内部引用。旧实例专有的书签、历史提案、知识事件及回执随冷备恢复。

遇到冲突时，先按报告里的文档 ID 打开当前数据库版本，与原稿比较。若希望保留对方的修改，先合并到原稿。确定下次应采用原稿后，用 `npm run raw:legacy -- rebase <英文标识> --revision <actualRevision>` 明确认领刚查过的完整修订号，再预览和同步。补充阅读使用其原稿相对路径。

中断后优先重跑 `sync`。如果此时另一项编辑让原计划无法完成，运行 `npm run raw:legacy -- sync --settle`，依据原操作回执核对已开始的写入。已核实的绑定会保留，未开始的项在下一次预览中重新计算。如果报告仍有部分完成项，先用 `npm run raw:legacy -- status <操作ID>` 核对原回执，再将报告中的恢复修订用于 `recover`，最后重新运行 `sync --settle`。

恢复单张已归档卡时，使用 `archive` 返回的 `op_id` 和 `revision`。恢复会核对同一目标库和当前修订，并更新已有的本地归档绑定。相同回执和修订可以重跑。如果原稿仍标记为 `status: archived`，需要继续维护时一并调整原稿。

普通整篇保存、旧卡格式转换和整篇恢复在写入时一并记录文档修订和原生块签名。中断后，状态查询和结算用这两项证据确认结果。恢复前还会核对当前文档。即使标题、可见正文和文档修订都相同，子块属性变化也会阻止覆盖。

历史回执若缺少写入时的签名，仅凭修订、正文哈希或事后确认的签名不能自动恢复。这也可能影响实际成功的旧保存。历史完成记录的证据不足或自相矛盾时，查询显示 `unknown` 和 `unproven_document_write`，旧卡转换沿用 `unproven_conversion`。原回执文件保留。未能提供安全恢复版本时，可在独立目录还原冷备，与当前文档及原稿对照，再合并需要的内容。已经完成的旧整篇恢复若保留了完整的原生恢复目标，可在撤销时同时核对原记录的完成修订、块身份、层级及属性。

如果冻结批次里的恢复也发生中断，错误消息会给出这次恢复的操作 ID。用 `status` 核对它，再以**原批次操作 ID 和原写后修订**重跑之前的 `recover` 命令。这样会继续同一份恢复请求。成功后重新结算批次。

初次导出有既有芒格模型映射时，`export` 可一起传 `--ledger <旧账本目录> --models <离线模型目录>`，通过既有文档及快照 ID 确定归属。导出遇到失效的内部引用会报告位置；已核实的单个附件拼写错误可通过 `--asset-corrections <JSON 文件>` 显式提供映射。

退役来源前，备份完整私有根，先使需要保留的内容能在卡片内读回。清单与摘要随该次迁移的私有证据保管。清单声明 `version: 1`、目标库 `identity` 和批准退出的快照 `ids`。其中 `local.before` 是迁移前来源、提案与事件的 ID 到记录摘要映射，`local.records` 保存本机目标来源的来源族、版本和摘要，`local.receipts` 与 `local.bindings` 分别固定目标导入收据和同步绑定。资料库的退役记录随 `raw-sync/` 冷备。恢复较早的库时，先核对其配套原稿和退役记录再开放写入。

## 离线构建只读内容包

在站主本机的 Node 24 环境准备三个输入：选定版本的原稿目录、版本化元数据、按库身份封存的历史记录。构建写入全新的私有目录，不启动服务或更改现行站点。

```sh
npm run build:content -- --raw-root raw --metadata /path/to/metadata.json --baseline /path/to/history.json --out /path/to/new-release
```

只包含一张新卡 `example` 的最小元数据示例：

```json
{
  "version": 1,
  "libraryId": "example-library",
  "cards": {"example": {"id": "example", "updated": "20261126090000"}},
  "readings": {},
  "history": {"sources": {}, "proposals": {}, "events": {}}
}
```

对应的历史输入是 `{"version":1,"libraryId":"example-library","sources":[],"proposals":[],"events":[]}`。两个文件与原稿已有的 `.sync.json` 使用同一个库身份。实际迁移时从隔离的冻结副本分别核实公开卡片 ID、北京时间 14 位 `updated`、修订、块与补读。主卡元数据可用公开 ID 为键，`readings` 使用补读在 raw 下的路径。块记录包含 `id`、`markdown` 和可选的旧字段名 `key`。固定字段旧卡需保存 `legacyFixedFields: true` 和原有 `content` 对象。若原文含指向旧站的绝对链接，在元数据中指定旧站的规范 `origin`。

`metadata.history` 是独立核实的已发历史库存。每类是“记录 ID → 完整记录规范 JSON 的 SHA-256”。从受信的旧库读回完整来源、提案、事件数组后，可由 [historyInventory](../../scripts/build-content.mjs) 计算。已有记录应能同时在库存和发布输入中核实；对普通更新，将 `--previous /path/to/previous-release` 指向上次核实的内容包，可用 `metadata.previousManifest` 固定其 manifest 文件 SHA-256。构建会核对已发历史和保留身份。新来源从同名 JSON 旁注读取快照元数据，也可在 `history.json` 的 `sourceFiles` 中按 raw 路径提供；原文内容取自受管文件。

生成的 `manifest.json` 列出输入摘要、对象数、不可变历史库存、保留身份，以及 `knowledge.sqlite` 和哈希附件的摘要。私有元数据与生成目录均不应作为公开静态目录。可从 [只读内容库](../../lib/content-store.mjs) 的 `openContentStore(path)` 打开 SQLite，调用 `list`、`search`、`document`、`view`、`record` 或 `asset` 读回。使用完毕调用 `close()`。真实思源对照运行 `npm run test:content-integration`，只使用该次隔离栈的合成资料。

### 修改从思源迁入的卡

保留首次冻结的 `frozenDocument` 和主卡的 `frozenGet`。在变化的主卡或补读元数据中追加 `rawEdit`，把 `--previous` 指向上次核准的版本，将该版本清单的文件摘要填入 `metadata.previousManifest`。构建器会核对两代的公开 ID、保留身份和历史库存。下例的摘要需替换为该原稿文件当前字节的 SHA-256。

```json
{
  "rawEdit": {
    "version": 1,
    "updated": "20261126143000",
    "rawSha256": "<原稿文件 SHA-256>",
    "retiredBlockIds": []
  }
}
```

实质改动使用较上版递增的北京时间。补读改正文或标题时，同时声明父卡的更新；移除补读时核对其旧归属，移除当前补读元数据，历史 ID 继续保留。仍能唯一定位的原生块沿用旧锚点，删除或无法定位的块需在 `retiredBlockIds` 逐一确认，旧书签会打开原卡并提示位置发生变化。

修改 schema 1 主卡正文时，在 `rawEdit.fixedFields.content` 填全原有字段，保留各字段类型。在 `rawEdit.fixedFields.sections` 逐项提供受影响字段仍活动的旧章节，每项含 `id`、`key` 和与新正文一致的 `markdown`。构建器按章节核对字段值。`get` 保留 schema 1、关系及章节，对新正文返回 `hashSource: "raw-markdown"`。只改补读时保留主卡原生哈希。仅调整 YAML 引号、键顺序或文件时间时沿用原更新时间。

早期版本 2 内容包缺少原稿语义摘要。第一次改卡前，准备旧版的完整原稿、原始元数据文件和历史文件，连同 `--previous <旧包目录> --reseal <旧版清单 SHA-256>` 构建到新目录。此步通过命令行指定摘要，以便旧元数据文件逐字保留。构建器核对三项输入的原始摘要，以及旧块归属和公开投影。后续以新基线为 `--previous`，将其清单摘要写入新元数据的 `previousManifest`，再构建改动。

### 对照旧库与影子服务

准备已停止维护写入的独立思源副本，使用它自己的 Compose 项目、回环应用端口和私有根。先导出新目录，并从该副本核实库身份。下例的路径均为占位符；输出位置须为新目录，其父目录须已存在。

```sh
npm run freeze:content -- --raw-root /path/to/export --bindings /path/to/export/.sync.json --frozen-root /path/to/isolated-state --library-id VERIFIED_ID --out /path/to/frozen-inputs
npm run build:content -- --raw-root /path/to/export --metadata /path/to/frozen-inputs/metadata.json --baseline /path/to/frozen-inputs/history.json --out /path/to/shadow-release
```

冻结前先检查本机 Docker 端点及副本实际挂载。临时读取进程使用已核实应用容器的网络命名空间、该容器自己的回环端口、指定内核 IP 和只读状态目录。工具在冻结前后复核公开详情与补读，再从所选副本的公开只读命令、原生库存和历史文件核对活动卡、补读、块归属、版本以及提案与事件。私有输出含 `metadata.json`、`history.json`、`coverage.json`。正文、原生哈希及字段投影需要来自同一版本；活动接口无法核实的归档、待删除与分享撤销状态须另行对账。这些输入含私人内容，应和冷备一样保管。

在独立影子目录内准备该服务专用的令牌文件、配置与编译好的前端。纯回环验收可用下列配置（文件名 `shadow.json`）。将 `libraryId` 换成已核对的实际值，可附 `manifestSha256` 固定本次内容包清单文件的 SHA-256。

```json
{
  "backend": "content-shadow",
  "publicUrl": "http://127.0.0.1:6817",
  "host": "127.0.0.1",
  "port": 6817,
  "auth": {"mode": "local"},
  "libraryId": "example-library",
  "agentTokenFile": "shadow-agent-token",
  "contentRelease": "../shadow-release"
}
```

```sh
npm run build:web
npm run start:shadow -- /path/to/shadow-state/shadow.json
```

打开配置对应的回环地址，或让 CLI 的独立 `client.json` 指向该地址和影子令牌。需要核对旧登录和分享时，用该次隔离 HTTPS 代理的回环源作为 `publicUrl`，配置 `auth.mode=required`、`auth.databaseFile=shadow-auth.sqlite`。把来自同一库、处于一致状态的认证备份复制到影子配置旁，文件权限为 0600。影子环境中的创建、撤销和注销只写这份独立副本。

`shareMaterialsDirectory` 可指向已核实的分享素材目录；无配套素材的卡使用原标题与站点封面。私有图谱、图鉴和有活动引用的哈希图片在允许读之后支持 ETag。旧名附件、分享正文、预览、专属封面及命令响应沿用 `no-store`。影子入口仅绑定回环，启动前校验内容包及资源；生产 Compose 和思源维护就绪检查继续按原配置工作。[影子启动入口](../../scripts/start-content-shadow.mjs)

单容器发布、认证卷交割与冷备恢复见[内容服务运行说明](content-release.md)。

## 站主卡片维护与冷备门禁

部署前核实托管账本、Git 规则及生产副本的位置。当前实现提供 Git 账本入口。只在实际演练证明账本分支有追加验证、签名校验、写入身份限制及强推和删除限制后启用。原稿服务副本应使用独立 Git 工作目录。维护任务库和账本检查点放在知识库冷备范围之外，运行时分享目录与知识库及工作副本分开。初始化检查点需要独立核实的账本头，不能从旧冷备回填。

GitHub 模式配置 `ledger.githubChecks`，记录仓库、`ledger-candidates/` 下的专用候选前缀、验证应用 ID（`verifier`）和检查名称（`context`）。部署中的独立工作流用验证应用发布同一候选 SHA 的检查。维护服务只接受绑定该应用的成功结果，再按权威父提交做快进发布。用 `scripts/audit-deletion-ledger-rules.mjs` 只读比对正式与演练分支的有效规则及旁路。另实测未授权身份、回退与违规追加均被拒绝。实际 GitHub 应用和候选事件触发仍须在生产验收中核对。

如使用 GitHub Actions 运行独立校验，候选前缀使用 `ledger-candidates/production` 和 `ledger-candidates/drill`。两条账本分别从不同的可信 SSH 签名空根提交开始。工作流先验证已知父提交，确认签名配置和工具可用后才判定候选签名。将[验证工作流](../../.github/workflows/deletion-ledger-verify.yml)发布到默认分支，设置其中引用的变量。验证源码变量须为已审阅的完整提交 SHA。将 `concept-ledger-verifier` 环境限制为仅默认分支部署。验证 App 私钥只写入该环境的 GitHub Secret，安装范围限定本仓库，权限为 Contents 读和 Checks 写。

写入 App 安装范围也限定本仓库，权限为 Contents 写和 Checks 读。其宿主私有配置包含 `appId`、`installationId`、`privateKeyFile` 和 `repository`。为专用 Git 工作副本启用 `credential.useHttpPath=true`，清空继承的 helper，再配置 `scripts/github-app-installation.mjs <私有配置>` 作为 HTTPS 凭据 helper，用绝对 Node 路径启动。将同一写入配置放入 `ledger.githubChecks.writerInstallation`，供宿主发送独立校验事件和读取检查。签署账本提交的 SSH 公钥还须作为 GitHub 签名密钥登记，并核实演练提交在 GitHub 显示为已验证。

```sh
git -C /path/to/dedicated-git-clone config --local credential.useHttpPath true
git -C /path/to/dedicated-git-clone config --local --replace-all credential.helper ''
git -C /path/to/dedicated-git-clone config --local --add credential.helper \
  '!/path/to/node /trusted/release/scripts/github-app-installation.mjs /private/writer-app.json'
```

正式和演练账本的规则分两组。只有写入 App 可绕过限制创建与更新的规则。签名、线性历史、禁止强推、禁止删除和指定验证 App 的必需检查没有旁路。候选引用仅用于传递待核对的提交。验证器核对实际 SHA、可信签名及所属账本上的父提交。启用前读回两个 App 的实际安装权限、验证环境的分支限制及默认分支工作流提交。先在演练分支核对实际快进和拒绝用例，并模拟验证排队或暂时失败，记录代理就绪的持续时间与恢复结果。

在当前部署 Compose 叠加 `deploy/compose.lifecycle.yaml`，设置 `CONCEPT_LIFECYCLE_SOCKET_DIR` 为属主私有的套接字目录，`CONCEPT_SHARE_MATERIALS_DIR` 为实际运行时素材目录。覆盖文件从冷备之外设置维护启用位。应用核对本地 `/api/readiness`，维护进程核对应用实际挂载、内核实例及控制账本。代理在本地 readiness 通过前保持入口关闭。健康探针 `/api/status` 只检测进程，不能用于开放代理或验证恢复。

在 HTTPS `server` 块引入 [Nginx 独立门禁](../../deploy/nginx-lifecycle-gate.conf)，确认现有业务 `location` 继承该检查。应用绑定端口与示例不同时，同步修改门禁探针上游。用 `nginx -t` 验证配置，再逐项核对代理上的旧镜像、维护守护进程离线、冷备仍待清理及正常就绪。授权子请求只发送一次内部 GET，并排除用户 Cookie 和请求体。非 2xx 的就绪状态会关闭业务请求。进程的 loopback `/api/status` 仍用于诊断。

Linux 宿主用 `flock --exclusive --nonblock --no-fork /path/to/controlRoot/host.lock node scripts/start-card-lifecycle.mjs /path/to/private-lifecycle-config.json` 启动服务。私有配置文件设为 0600，记录 `privateRoot`、`controlRoot`、`repository`、`remote`、`materialsRoot`、`socket` 和签名 `ledger` 配置。套接字固定名为 `worker.sock`。宿主与受管内核各自验证所持独占锁，进程退出后由 Linux 释放。进入受管模式前须确认旧直接维护入口已退出，核对遗留的旧式 `operations/write.lock`。受管实例只通过维护服务写入。

站主确认待删后，在受管网站右上角打开「原稿待删」。弹窗按卡列出原稿路径和完整命令。将命令复制到本地项目仓库执行。它按已核实的文件内容与引用范围暂存该卡变更，按需更新导读、原稿绑定、专属分享素材和共享附件引用。检查 `git diff --cached` 后，由站主自行提交并推送到 `main`。目标文件已被独立修改或归属不清时，先核对当前内容再刷新提醒。网站读回主分支后移除对应提醒，线上清理结果在归档页查看。

签入权威删除决定之前，站主可在归档列表预览「撤销待删」并复核密码。原稿尚未由站主移除时，撤销沿原文档 ID 恢复之前的归档状态，旧分享保持失效。站主已手工提交的原稿由站主处理。已签决的线上删除继续按原操作 ID 结算。旧维护版本遗留的待办须先核实其原稿发布及签决状态。

网页确认后将任务写入持久队列。维护线程每 15 秒检查队列，空闲时每 30 秒核实权威账本。代理接入线程独立应答就绪探针，最近一次核实超过 45 秒即关闭门禁。冷启动、冷备回放、处理彻底删除或权威核对失败时保持门禁关闭。

配置 `ledger.githubChecks.writerInstallation` 后，就绪检查和首次初始化用同一安装身份申请限本仓库的 Contents 只读令牌，通过 GitHub 精确引用接口读取账本分支和核验所需的 `main`。令牌在进程中最多复用四分钟，每次核验都重新请求分支头。本地缺少对应提交时，维护进程从指定 Git 远端拉取同一分支，并比对提交 ID。开闸仍须验证账本签名、追加历史、已信任检查点及待办状态。接口失败、两个渠道的提交不一致或主分支历史回退都会阻止开闸。导出、签决、冷备清理及写后读回继续通过 Git 核实。

维护进程在执行需要 Git 读回的操作前，将待复核状态写入冷备之外的控制库。即使队列任务已完成，重启或冷备恢复仍须通过完整 Git 核验才能清除此状态并开闸。

配置 `dataFlow: "database-first"` 的实例先处理知识库写入。原稿导出批次按北京时间 00:00、04:00、08:00、12:00、16:00、20:00 的边界执行。待删卡在确认后隐藏并暂停分享，线上彻底清理仍需等待批次和权威账本读回。启用前须先结算现有 Git 优先任务，启用后不能执行 Git 到数据库的覆盖同步。

批次在创建候选前保存预定文件的字节摘要、文件类型与执行位。已登记的本地 Git 候选引用丢失时，宿主从可信主分支核实原提交及精确父提交。能证明已经发布时恢复原引用并继续读回。无法查证时，批次保留待核对，已发生的权威删除决定仍按原操作处理。

手动验收时，在保有同一宿主锁的维护进程中运行 `scripts/start-card-lifecycle.mjs <私有配置> --run-export-batch <合成卡 rawId>...`。操作前先停常驻维护服务，结束后再启动并核对就绪。此命令与生产定时任务调用同一个批次执行器，只提前认领明确指定、已由数据库创建的合成卡。常规导出仅涉及指定合成卡。待删原稿由站主通过提醒中的命令处理；验收批次须在远端读回后才能结算该卡的线上清理。任一指定卡片仍有未结算操作时返回失败。生产定时边界保持不变。 已在限定批次开始清理的卡遇到中断时，常驻维护会核对同一冻结计划并继续结算。切换或排查时，用实际维护服务身份核对本库私有绑定目录及状态文件的读写权限。

切换数据库优先模式时，先让代理保持关闸，再核对网页应用与维护程序使用同一提交。接收数据库优先写入后，按同一模式恢复应用和维护程序，并保留独立控制库和任务队列。旧版本无法读取数据库优先的任务队列，旧版回退仅可在接受第一笔数据库优先写入前使用。

首次启用时，在同一宿主锁下用 `--initialize-ledger` 初始化检查点，`ledger.initialHead` 取独立核实的账本头。普通更新仍提交到原稿分支。停止维护进程后，可用同一宿主锁和 `--sync-current-main` 将已核对的 `main` 同步到受管实例。命令在同步前后核对删除账本，并拒绝与未完成的维护任务并发。完成后重新启动维护服务并核对就绪状态。

恢复时先关闭代理，在恢复工作区与原控制存储核对后，以同一互斥锁运行启动命令并追加 `--reconcile-recovered`。该入口撤销恢复的旧会话和分享，并按已核实的不可逆决定清理恢复工作区。最后重新核对 `/api/readiness`、删除目标的旧读卡和分享地址，以及保留卡。发现归属不明、副本仍可读或账本版本异常时，保持入口关闭并记录待核对项。生产启用前，在隔离环境运行 `npm run test:lifecycle` 和 `npm run test:lifecycle-proxy` 验证冷备重放与代理门禁。
