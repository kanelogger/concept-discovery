# 0078 批量补全 Munger Models 网页原文

Status: ready-for-human

## 目标

对照 [Munger Models 公开索引](https://mungermodels.com/all)检查 `raw/` 下的知识卡。把可确认对应的网页补到原稿，同一作品只保留一个当前入口。保留卡片内容、不同作品及全部既有快照。

## 方案与验收

- 按实际原稿清单逐卡给出处置。结合站点标识、标题、别名及已有原文逐篇核对。列明没有可靠对应、页面无法读取和已完整的卡片。
- 对照网页核验正文、导语、问答、图片、链接及检查项。对已有原文核对内容后才替换当前入口，旧快照沿用原身份并保留可读文件。
- 在应用差异前编译候选原稿，核对所有历史快照、每卡链接和原稿字节，再验证实际工作树。独立审阅方案及最终差异。

## 索引与来源

正式索引有 232 条记录、231 个不同地址。「认知谦逊」和「知识谦逊」两条记录共用一个地址，实际打开的是《知识谦逊》。本次补全这篇，保留卡内另一篇《认知谦逊》。其余 46 张非验收卡没有标识、标题或别名对应，按卡片标识直达页面也没有得到模型正文。

211 篇均以页面的实际导语、正文、引文、章节、原文链接、问答和检查项核对。会计学机会成本原文恢复标题里的链接；《半衰期》逐格核验原页用管道符写出的表格；《先例原则》对照时忽略一个零宽分隔符。

## 隔离候选验证

- 259 张卡身份一致，209 张更新且 2 张严格复用已收录的网页原文。214 份既有快照的元数据和正文逐字节一致，离线资料编译得到 423 份快照。渲染后的卡片验证 212 条资料链接，其中一条为保留的独立作品。
- 所有 209 个旧快照的 Markdown 和同名旁注原样迁入独立资料目录。检查仓库文档，未找到迁出文件的外部入链。初始导出绑定未变。
- 冻结差异覆盖 1672 个路径，隔离副本原稿检查通过，补丁可正向预检和反向预检。在冲突演练中，模拟并发修改的一张卡阻止补丁应用，其余 1671 个路径保持原样。
- 冻结原稿补丁的 SHA-256 为 `bc4c3c789b9e0a4881d4f71a43f08a9f92ed40bd4f4f56de66f9fdf90b60c704`。

## 实际写入与独立审阅

两次独立审阅分别核对了方案和候选。基线来自 `b49192a` 的 Git 对象。复核确认全部历史快照、附件、补读及渲染后出处链接，并逐路径核对 Git 补丁与前后摘要。46 次直访只有浏览器级 HTTP 响应失败记录，未取得具体状态码。

已应用冻结补丁。实际原稿与隔离候选逐文件一致，暂存中的原稿补丁与冻结补丁相同。仓库链接检查与原稿检查通过，431 项 Node 回归全部通过。收集全量日志的外层 shell 使用了只读变量，测试跑完后外层返回非零。测试结束统计为 431 通过、0 失败、0 取消、0 跳过。此次修改范围为本地原稿。

## 逐卡结果

### 已补全 · 209

| 卡片 | 标识 | 当前快照 | 原快照 |
| --- | --- | --- | --- |
| 会计作为商业语言及其局限 | `accounting-as-language-its-limits` | `src_0a1c4197ca038c2b8de951c939d9e77b` | `src_3dd5944da7b9d375a42e34b7379522dc` |
| 审计与独立验证 | `audit-independent-verification` | `src_6c6d4a2c3471f7de5b25f50fd7c28cf1` | `src_b4171005d01d0e04df5d5a373b952a76` |
| 现金流量vs利润 | `cash-flow-vs-earnings` | `src_2ab2653fa7747476e868590bfc16c461` | `src_3bf0b2d61dc08b542721aca707181f0e` |
| 递延收入与收入确认 | `deferred-revenue-revenue-recognition` | `src_7269cc30d1b2d3130f35f2580df3b0a8` | `src_0f2ae5d79b1dd8337a4d476fa59f50c7` |
| 折旧与摊销 | `depreciation-amortization` | `src_5bdacc510cd2cde5480c1251c13705ed` | `src_97d2d3c4371568979b3d1e838f3b3439` |
| 复式记账法 | `double-entry-bookkeeping` | `src_5d87f9578102311f5e74db22dc143577` | `src_3c7cc566af7fe482c2e67ade41cc9354` |
| 商誉及其减值 | `goodwill-impairment` | `src_adbfb4987d65caeb0aaa6554efc2bc0b` | `src_cb82fef41ff562bf7fe0735c4a43f53a` |
| 存货计价方法 | `inventory-valuation-methods` | `src_27bb7170aff4291d73fa91c86ced4fe4` | `src_b3bbdc28172a424c82dd0f1867c0a4bc` |
| 表外负债与或有负债 | `off-balance-sheet-contingent-liabilities` | `src_07807e753b041f808aeb3c69584f7c91` | `src_f276f9a0b4c031f3acafb1586e3fc544` |
| 机会成本会计视角 | `opportunity-cost-in-accounting` | `src_7115e4a42d7ba75c2c3ab0e4a2691de1` | `src_7d7c0731a6dba684e48ba544831522ef` |
| 沉没成本vs边际成本 | `sunk-cost-vs-marginal-cost` | `src_3741f8028ab7abf33630a60e2bda4da7` | `src_d64e223cdb384505b36ffb2f2350343f` |
| 避免意识形态偏见 | `avoiding-ideology` | `src_5c5326a7415801d3b1ae4d664c8335dd` | `src_bb206fa84dcea4ccf0a6be10221a3312` |
| 避蠢优于求智 | `avoiding-stupidity-over-seeking-brilliance` | `src_38de8ed43e0bf364c623dc48a57bbcc4` | `src_8901f4e72e20c7abf615d166cd879193` |
| 能力圈（元认知层面） | `circle-of-competence-metacognitive-level` | `src_ac944cd8f9b0ed8bf4b08c92ff9fb2d9` | `src_e089978d5054e34fdea1ad806dde7e12` |
| 置信度校准 | `confidence-calibration` | `src_c1bb7bfea2b363bef1a57499dfb5d07d` | `src_edeaf442f1185a8c1392ad1915971afd` |
| 达尔文式客观态度 | `darwinian-objectivity` | `src_26400334cba6f1812dbb117d7f61025d` | `src_30016c9b62e378e13f09c7f7a1561121` |
| 可证伪性 | `falsifiability-criterion` | `src_7c347abba02bd541182e53d73e267dd0` | `src_c7c857ed20958f1e13733da3abea2912` |
| 否证思维 | `falsification` | `src_2dc7de280a6b5dc4a9f25d229c6477c2` | `src_56a7b649198519ca261f6f0803e7a0a6` |
| 费曼技巧 | `feynman-technique` | `src_97441b4d205f478e7771407f15ca9f19` | `src_666a7cfa9fcb34d5cf94b6cab23d0805` |
| 第一性原理 | `first-principles-thinking` | `src_d5b0daaf1db6f30606c1c86f7aac24bd` | `src_6447157187d4c56a3d3c28a8946477cd` |
| 五何原则 | `five-ws-principle` | `src_92e3340a56fb42ac6061fa44cbbb77b5` | `src_d3732a7ecc7b7771e7faf6f7e77c94b2` |
| 汉隆剃刀 | `hanlons-razor` | `src_0567ff1786a561a85093dd00ca3df91f` | `src_501367dfdd0132794309c1b7aae6c125` |
| 多元思维模型框架 | `latticework-of-mental-models` | `src_b71edee5bd0efcb848da855b449870cc` | `src_3b06cf68d12eb10e7faf64e144cd5c2e` |
| 铁锤人倾向 | `man-with-a-hammer-syndrome` | `src_26fa77c317b6b7a64c199c327caa210a` | `src_b35c2935e5b08ff5ea930df953091529` |
| 地图不是疆域 | `map-is-not-the-territory` | `src_e20778c97b7d060907669dc443d36b8e` | `src_679fb866cf2cba3909f4136450a9b0f3` |
| 跨学科思维 | `multidisciplinary-approach` | `src_7f6e99cdbefbe692e11b862a6e8f6292` | `src_352443dfba66a9cf20943c9f4c3bc954` |
| 奥卡姆剃刀 | `occams-razor` | `src_60b22fd9a5bad91391fef30d5754dbf3` | `src_e0f14819bc1cea3ab215386c6458cc18` |
| 物理学妒忌 | `physics-envy` | `src_75c9ef358973be58538044bbd4601ead` | `src_6c5c596eecc23f49817f5293b9cf8c1a` |
| 多数无知与从众谬误 | `pluralistic-ignorance` | `src_abf9c46d839b69964a79d7ae5ad9ab21` | `src_1bf39231d077b8e368d27221ba1e14f9` |
| 极端情景模拟 | `premortems` | `src_5a13d951a1b3935562dd1b64963e90b3` | `src_7db6f89433bf89bd960c5070d854677f` |
| 重复有效的行为 | `repeat-what-works` | `src_1996a2740236a35404ca8d837f69f1f9` | `src_2af03cdde872097b7eab2de5d02a1184` |
| 二阶思维 | `second-order-thinking` | `src_3a1e7236472c512a7321fe9ddfea5b20` | `src_6d70811311bcb399ea5429d38336ff66` |
| 思想实验 | `thought-experiments` | `src_b6785b9112a07cfb343680e7d006892e` | `src_762f6d6250ff8054d9ffffe6ea79abd4` |
| 双轨分析 | `two-track-analysis` | `src_842dae284f190db49aa3347f4a4df937` | `src_b1e5f91a61233675ab17fca5ef607380` |
| 后果主义vs义务论 | `consequentialism-vs-deontology` | `src_fb5821f234cb753fdd7fb3818867e809` | `src_eb4eba7982d328d1db386c7449a3b00a` |
| 经验主义 | `empiricism` | `src_e189ef528934642261b5b5b79e62cd7f` | `src_fc17645e1ea7f9170e54a89f1518aa22` |
| 启蒙运动的理性传统 | `enlightenment-rationalism` | `src_47222d387cb7c8fe9611c33881671780` | `src_9a52979ffe9d34617147360608955d41` |
| 进化认识论 | `evolutionary-epistemology` | `src_2af11d32ef2cbf78ab3d6e0e70834538` | `src_a8f790b796a03aa385c1a5631b3330b0` |
| 富兰克林的自我修炼 | `franklins-self-improvement-system` | `src_376421be2023332567b17c0bb893b969` | `src_f8d71aab6615f31efd7f8d59af1753d3` |
| 历史偶然性与路径依赖 | `historical-contingency-path-dependence` | `src_d4879012622759b4ebec0f80f3010e78` | `src_f061736e8e4ecd4c7532c87df808f2d0` |
| 认知谦逊 | `intellectual-humility` | `src_76a6fd8d4a8ba0c0c0fbaf91629e8408` | `src_58cce7993373607ef52adfb5994ad7f7` |
| 以史为鉴 | `lessons-of-history` | `src_e832087b022d9b89234796a91561d15a` | `src_693ec4a16d676a2d922baf8ce852937c` |
| 实用主义 | `pragmatism` | `src_aa6840305f21c3e328e0aca64977928d` | `src_58f00ad523b20130161e9bbbcef211b4` |
| 帝国兴衰周期 | `rise-and-fall-of-empires` | `src_f16a67aa217abad113d13211146ef7a0` | `src_9053240455ae3c3f0f2ff4bd4aa49a2a` |
| 苏格拉底式追问 | `socratic-method` | `src_25fd21a83d5054ae2af08b06d7193b47` | `src_9ac29fea1d91a2a95bd80d3a29cb0bbd` |
| 斯多葛主义 | `stoicism` | `src_ea3533316a738af254be0c211d38ac9d` | `src_26032f386cf428e30077334712aee596` |
| 生存者偏差（历史视角） | `survivorship-bias-historical-perspective` | `src_22936ecdddca05dc4311abf6bda35d32` | `src_799b98a85fe3098bae46891441f834d4` |
| 适应性与路径依赖 | `adaptation-path-dependence` | `src_50c6af40f0bc4dd35ebbe912e0e4efd6` | `src_dc0bf3c6d66c2bd3da18419cea54063c` |
| 贝叶斯更新 | `bayesian-updating` | `src_6b2329da98f107a846a93afe8a3cfe0d` | `src_b5336740f329593a150d7136ed9e6831` |
| 复杂系统 | `complex-systems` | `src_8798de318caccf25ac73522f88601110` | `src_cfb700c4ef9979a64be08affd9765b60` |
| 临界质量与相变 | `critical-mass-phase-transitions-in-systems` | `src_18080a430b7334cba59cb25a145faecc` | `src_25a36b2f4ca89b2105c033d982b4dafa` |
| 延迟效应 | `delay-effects` | `src_a158d05fb97e208b23fa6a210b75f8a4` | `src_a5ba55c6c51e6ded40d24e881b3be488` |
| 涌现性 | `emergence` | `src_daa1f8a5aea976b30cd8ada08c56eb22` | `src_abf997597caa6b58131e5454a12cb95f` |
| 脆弱性与反脆弱性 | `fragility-antifragility` | `src_fedd0924454786c720b88d1d30101e97` | `src_d8f7684edab6fae345c23f16536a6edf` |
| 自组织临界性 | `self-organized-criticality` | `src_4c139eb1545febbe354a937a9f4c29a1` | `src_8210e110cf7524b8423a748affd93f92` |
| 反脆弱设计 | `antifragile-design` | `src_3fc7e897c2702dde9aa73cc98ebedc72` | `src_6fb2dcfefead0e34bfb92cf1e1d2d27d` |
| 自动化与检查清单 | `automation-checklists` | `src_c4b483846c529cadca32fc21ccdc7360` | `src_64a554602f6002f0b59133bd1233dd59` |
| 断裂点 | `breakpoints` | `src_f22a7605eb9727329c2ac5feee3dfabb` | `src_d0dfae68bb77b50bb9b3755ac9f82538` |
| 可维护性设计 | `design-for-maintainability` | `src_d74d06f411515921f51d4e2f4491c137` | `src_8c4f64011fcb48b7e75a246112bde5ee` |
| 安全边际（工程源头） | `engineering-margin-of-safety` | `src_1dbee3a04e6c2d5ccbe63ccbfd582cbd` | `src_80b16c8b9230c565cce8c34913fb35f5` |
| 故障模式分析 | `failure-mode-analysis` | `src_771f0b188eaf9ffacb0cb790eaec54d4` | `src_c241c758052a0237735abe83a098cadb` |
| 容错设计与优雅降级 | `fault-tolerance` | `src_096f7aca9fefbabedd9e45e8c4c79a21` | `src_bfc3b0b0aa9da1bb563a066315440038` |
| 迭代与原型 | `iteration-prototyping` | `src_e2e7ab63c68c9872db59c5745e21ca6b` | `src_a59540105303890f45188a3e059c2ead` |
| 正常事故 | `normal-accidents` | `src_6d0767158afb4a31af7c5579d7b3174a` | `src_9db8621e4bb23a78e94b02b6465d54d8` |
| 路径依赖与锁定 | `path-dependence-lock-in` | `src_a5817d2aeede83be771c0a63fecafd99` | `src_58877cfc815157824ba0675e52471dee` |
| 质量控制 | `quality-control` | `src_6f21432d8e9a3c0008fc6ac9f7091bb5` | `src_fdace52213230a8785dc8d3c4a7510b6` |
| 冗余与备份 | `redundancy` | `src_0ca74820c17bf51b145002505ffcef8a` | `src_d77da37ed7aa6219f552f73217c2519d` |
| 规模效应与反效应 | `scaling-effects-diseconomies-in-engineering` | `src_c98a3afa986b5c2795fa33ad439e8073` | `src_20290865add3ecae3a42d49f163c1fc7` |
| 单点故障 | `single-point-of-failure` | `src_3b04b5608668e787dc78f7ac937ec1bb` | `src_19fd36a04d542fb452c42afb76de5ca5` |
| 系统思维 | `systems-thinking` | `src_0d813d811fe3f6aef25e432793ca1b55` | `src_c74a6762ba195672e2c9d4b3eef3d5e3` |
| 紧耦合与松耦合 | `tight-coupling-loose-coupling` | `src_71de539a9fb2af12ff38019540718b45` | `src_576dd646ed7cd0e8daf7de3090fdaa87` |
| 权衡分析 | `trade-off-analysis` | `src_a948321bfe63be74e253999a60a46b47` | `src_41dcb4f888bb119d52904dedd9d43330` |
| 逆向选择 | `adverse-selection` | `src_0ee46b5370db85e97efeb192710001ee` | `src_3488a732413eebe0e1ae9b64b2fb0dd6` |
| 代理成本 | `agency-costs` | `src_30af6b66fcfdc44d9ca6601f5d053c61` | `src_333955fe7a1b6d71b62896bd34c71d07` |
| 信息不对称 | `asymmetric-information` | `src_3d84e74e52bc2389fe5f79939462a4fd` | `src_d69537eb66a966c44490e2ed72b73dba` |
| 比较优势 | `comparative-advantage` | `src_a150b4370b529125c7fb436a4a2de5b2` | `src_2a8629b559445afd47a3b72acd587a89` |
| 竞争性毁灭 | `competitive-destruction` | `src_ed7c4abd4e3fe0fc764bd90c3f706c4b` | `src_371ff66e5b91b7c782a5ea0eaa70c864` |
| 规模优势 | `economies-of-scale` | `src_3bf6d7e4547761ba90351f64fb502eb6` | `src_6cfb88a00257c74dff9c91e499a3696f` |
| 外部性 | `externalities` | `src_b740b7cd3ce506b2b2101e0149bbc92f` | `src_f7ba5bfe224dfd2cd729d1cc1fcb2ce6` |
| 激励机制 | `incentives-economic-view` | `src_ff40d8a24eff43cdf416eae0db9c99b5` | `src_40a7ef9750f63309010834d98ff9745e` |
| 边际成本与边际收益 | `marginal-cost-marginal-revenue` | `src_36cb9f99d74f9e7eb1a803804a1910b9` | `src_6ea58d068af81a4bc30382603aa8dbde` |
| 边际效用 | `marginal-utility` | `src_f57f290e337df5b676c39f35e06b02e5` | `src_31a5fafa014cb1f725c93e43b7d1df9d` |
| 垄断与寡头 | `monopoly-oligopoly` | `src_ac74c70c925071c0df8b8d02c3d3c9e6` | `src_96221bd821ac80146b9b3b46744700fd` |
| 道德风险 | `moral-hazard` | `src_f649962cd2c29faccba0661d414deb14` | `src_06e90e72eb8181d46040eb80ae11d1fa` |
| 机会成本 | `opportunity-cost` | `src_c14792aac2bb15c89c9e183353913041` | `src_cdeb4545a9d57d7951beba8f3612154e` |
| 专利权、商标权与特许经营权 | `patents-trademarks-franchises` | `src_b63e16c24588b13c1897d3c388046b4c` | `src_868040aedc9b69038acdd927b19a6d81` |
| 价格歧视 | `price-discrimination` | `src_2542be00cb18554cef998d29a7b11659` | `src_01f8c792d92377b0c8dc44c2a75146a4` |
| 价格弹性与定价权 | `price-elasticity` | `src_48433b531506ecae3edbf794cf832711` | `src_d6ce345f6c6cf0e4d14666fc21f2ae9d` |
| 囚徒困境 | `prisoners-dilemma` | `src_50366864bcaa8aec5cdcaf38f5bbabd8` | `src_02138ce9645ad07b4525804d739887e9` |
| 寻租行为 | `rent-seeking` | `src_0e8cacca6d273bf6d74d76d41a2cf33a` | `src_4bd931e4971aeb4724df8ec0667f3c4b` |
| 搜寻成本 | `search-costs` | `src_143ab977dbffedd3131b4c7b0c1524f9` | `src_5ea7efa702ee329bc336886ddc1aab0c` |
| 沉没成本 | `sunk-cost-economic-perspective` | `src_2a2961e9ecca14b1a544599cfea3d687` | `src_f2444715acf7569cf787ce7bfeafa139` |
| 供给与需求 | `supply-and-demand` | `src_9be6dd7cc6284376468c220b31858306` | `src_32def20adfda1882ce7be69cc7cc6bec` |
| 冲浪模型 | `surfing-model` | `src_20cf80d63a98004f1efd15c6b0ae0298` | `src_553091a722e1fa599fb972c6687bbe02` |
| 交易成本 | `transaction-costs` | `src_939c956e840e2d1591a5906157b06a53` | `src_56d838e9676c956ef5fd9d23a4cd5d33` |
| 锚定偏差 | `anchoring-bias` | `src_3f1a5b16eca191fdfa01b51ca36bc34a` | `src_66a3ca3198f0aeb3aed58247af65a6d6` |
| 权威错误影响倾向 | `authority-misinfluence-tendency` | `src_2162a3561efa7e1eb01284db56400db4` | `src_cd5614f5d5d9d1d5546ddc103dd71101` |
| 易得性偏差 | `availability-misweighing-tendency` | `src_c6133245e4eed86c78aeda8c6502ea9b` | `src_aa99475ef215a670f504b6b2a3a51db0` |
| 对比错误反应倾向 | `contrast-misreaction-tendency` | `src_19b4206250354eee625a460d183b125f` | `src_04f4ccc40b1cba8d5a361674e017fc37` |
| 好奇心倾向 | `curiosity-tendency` | `src_0bd9170e5c2aa6cdeff0f945b8edc529` | `src_672257b6f11b3f010ebde33549b57c9d` |
| 被剥夺超级反应倾向 | `deprival-superreaction-tendency` | `src_d65bdaf72a8f633ad552847e1ecdee39` | `src_6e3a51eb3624898228dd741bb31c771f` |
| 讨厌与憎恨倾向 | `disliking-hating-tendency` | `src_1e0a6db36b79cc3436bbc7895ef5dd79` | `src_4b68bc6849076b630d1092ef8e3841cf` |
| 避免怀疑倾向 | `doubt-avoidance-tendency` | `src_d5a584b8e0943242b379787e3529b729` | `src_83c3e8745a772f412b482b3c3b3899c4` |
| 化学物质错误影响倾向 | `drug-misinfluence-tendency` | `src_4cd14d31c060593e2954874a94e4745c` | `src_978d3df33623efbd0600b921f10b054a` |
| 艳羡与妒忌倾向 | `envy-jealousy-tendency` | `src_c1e93b440fc1eef79aa9602e801005df` | `src_e41500d94856bda1ac4579f8686b9512` |
| 自视过高的倾向 | `excessive-self-regard-tendency` | `src_b3988e3ef5b5f3cd779af0f227a1815d` | `src_a9eb656c624cdeac3167a62933adc8c3` |
| 羊群行为 | `herding-behavior` | `src_a521d4b4d9c55b4c797282263eca2a00` | `src_b265a041495edf4f34564f8ff1704586` |
| 避免不一致性倾向 | `inconsistency-avoidance-tendency` | `src_88634431d3e0776e5d4c6caf6ced74ae` | `src_1ef16dc6533a278c8e1aacf57491c757` |
| 受简单联想影响的倾向 | `influence-from-mere-association-tendency` | `src_e4a8fd2ab9cff5b26528b94f37811595` | `src_b15a1c287316a450c29adc2eb1209914` |
| 康德式公平倾向 | `kantian-fairness-tendency` | `src_520ef202f2e7622b3ced1b80aa53e87d` | `src_2bc416c4a31e519febc9934d6b69db59` |
| 喜欢与热爱倾向 | `liking-loving-tendency` | `src_99de7365e52df791462b7e968c5c7bf6` | `src_a95f6a19864b2766ae03a528553fc65a` |
| Lollapalooza倾向 | `lollapalooza-tendency` | `src_05adff9f6e0a1ea84b2f962efceb0286` | `src_285996e79829e91bbf946edd4e2fc83c` |
| 心理账户 | `mental-accounting` | `src_82a9faeb339c9cee5fd985490650ffb0` | `src_2d0eb6679c051e4edd4616b7ed46db73` |
| 叙事谬误 | `narrative-fallacy` | `src_4696a7ebb1b92b82b35e43888fe02b66` | `src_36c5ab09da4e72c35f4b9422adef36b3` |
| 过度乐观倾向 | `overoptimism-tendency` | `src_0a3d45f1b53086e599f0b716a43df9f0` | `src_3a595cc8aa6d16b66bc76c0c0c2b5618` |
| 重视理由倾向 | `reason-respecting-tendency` | `src_82b99d21974f1a97fd05655e2626661f` | `src_03a4edb044eb44c8501338cdfd18918c` |
| 回馈倾向 | `reciprocation-tendency` | `src_ab78f3471434bf03e309f0d464a7c737` | `src_0632ef93e1818ffafecafffcc0ea4f3a` |
| 奖励和惩罚超级反应倾向 | `reward-and-punishment-superresponse-tendency` | `src_5276c7272fa879719ac4994e077b28c1` | `src_56fe5364daac6e43de127d187079c0c5` |
| 衰老错误影响倾向 | `senescence-misinfluence-tendency` | `src_e1464f588a169634df27bbfbc28f9e39` | `src_93158e65b28be28c33aed9fa2f3aa430` |
| 避免痛苦的心理否认 | `simple-pain-avoiding-psychological-denial` | `src_b520ec7b1d56208bf75569b9fa538b30` | `src_3abe1983cea8b9cb0e3f04af44d844e2` |
| 社会认同倾向 | `social-proof-tendency` | `src_718a5e88c1857abc80ddc3f54b38ad2d` | `src_d7da58fb161649a7addb98c0b45f1160` |
| 压力影响倾向 | `stress-influence-tendency` | `src_1591e2b1bd09e273d657ed1f751bc186` | `src_0c36d27a1587466618578aaffd122a0c` |
| 沉没成本谬误 | `sunk-cost-fallacy` | `src_a4054b5f3f78fc916ceb896e0ae397ef` | `src_fcbe807481447759a5648c9f726fad53` |
| 幸存者偏差 | `survivorship-bias` | `src_3820489ab059730c9f4fa5be4805db92` | `src_905e5a4fa01acb8fa936edf6e64567c5` |
| 废话倾向 | `twaddle-tendency` | `src_384e2a85a867da905f8ab6c1b666cc49` | `src_9acb01668be46291771573c07aeadab9` |
| 不用就忘倾向 | `use-it-or-lose-it-tendency` | `src_0a049da584614473c17e1ef540c5ded3` | `src_76b822bc6883b268699759f18f9a4e4e` |
| 独立思考 | `independence` | `src_3fdd4ad1a104705c81ede96fc4f27d11` | `src_2a8f65b3df3acae62b01e8e444ba08a8` |
| 终身学习 | `lifelong-learning` | `src_8fabad09f6e66ca68577fbd71b20c9a2` | `src_1b8a0db09b9e123d8c5612182fe1db30` |
| 耐心与纪律 | `patience-discipline` | `src_8813bad79ee8a7ab50782cdc98ad75c7` | `src_5d7445c94447c3b753c39955d49cab8b` |
| 风险优先 | `risk-first` | `src_841e502ac65aac353ba42509d26412ac` | `src_2d1091af1545b7607961008dd19d1928` |
| 少下注下大注 | `bet-seldom-bet-big` | `src_4b38a39421d47f37b3e689f62bbf66b7` | `src_321f32172124aa1267341691c9d1387d` |
| 能力圈 | `circle-of-competence` | `src_cceee4ece818908f6f92f9498e0772a9` | `src_a1e59c90a6dd2128b82e423af4c306a2` |
| 现金流贴现法 | `discounted-cash-flow` | `src_ea912c2bd64b51913968b112faf61a30` | `src_9056195ff7adc818f5e06a6f724de298` |
| 内在价值 | `intrinsic-value` | `src_e5139aeacd0b1330d05a9cc2f9b7a0e8` | `src_4a74c1239a6d24a1e2bed148c09c8d64` |
| 安全边际 | `margin-of-safety` | `src_8f291cf363e3cfb0f1fa6a8280e1dc11` | `src_2a05bc49c5ad351c591020d81d11c906` |
| 市场先生 | `mr-market` | `src_30aa633d913873ff4071f1592261c0e6` | `src_01fd2cc26250177ffe50e20405b6fe32` |
| 彩池投注系统 | `pari-mutuel-system` | `src_80e6ce6b100595e3abb44cbd586e19b1` | `src_96115c220c5ce843a5e67fe0f3559e96` |
| 坐等投资法 | `sit-on-your-ass-investing` | `src_3f4295b4175c60a7c7bd9c57f1446b40` | `src_56f660509520d6bca908eb147c69cf19` |
| 太难堆 | `too-hard-pile` | `src_93927b817757e219add2abf8ac9a457e` | `src_bc1d23d3945bcbb356d394dd17df1fde` |
| 算术期望值 | `arithmetic-expected-value` | `src_c96d992b14d7e373bf57b6baf26b8ec5` | `src_e80352717c730abe93a262d843421be4` |
| 不对称性与凸性 | `asymmetry-convexity` | `src_b3618ffa77bf7b63032bd3a0a30f3f5b` | `src_7ea9f7dc299ca205a0b693410042920f` |
| 基本算术与数量级估算 | `basic-arithmetic-order-of-magnitude-estimation` | `src_0eef84eb8433b04843a66957d13da6c3` | `src_258af5b9347148a2430def08d6607630` |
| 博弈论基础 | `basic-game-theory` | `src_c8ce96c3737e358fdea69ab887453c2d` | `src_c098f45954e0eaa336b92a8320b05df5` |
| 贝叶斯定理 | `bayes-theorem` | `src_25069d11b04515c7f43d59b169c751ac` | `src_5ee9587cd6cf162d75187b54d1e1f70b` |
| 复利效应 | `compound-interest` | `src_eee21b265f6f91cf782e213637409bc4` | `src_097a727cef25ea5b06f8614e6acf4fb7` |
| 条件概率与基础比率 | `conditional-probability-base-rates` | `src_437eaab9dd8d0661147bad8dc3c93f11` | `src_dd93fc7468451db0265e354214970d4e` |
| 相关不等于因果 | `correlation-is-not-causation` | `src_4c40125e419a504b8b078e8b86020ea3` | `src_8056606d6ee3e5e62a6d85f105353d3b` |
| 决策树 | `decision-tree-theory` | `src_3edcf77a854a19e399b3d38e37efa371` | `src_df51a76ee8bd60965750a996441f0b28` |
| 大数定律 | `law-of-large-numbers` | `src_48b8f7d82e0a272dd85ac805677e4fce` | `src_420c26f864f7026f429bcb38fd807ca4` |
| 趋势外推的局限 | `limits-of-extrapolation-nonlinearity` | `src_c525cabe7f3ae0ec3da98510c91cbfc3` | `src_c865a2a98d954f5fde21f91ffeea498d` |
| 边际分析 | `marginal-analysis` | `src_39009b296d4b528d4cc93892982d1985` | `src_4c489d9b13f2fedee1f0486cbb2c500c` |
| 乘法系统思维 | `multiplicative-systems` | `src_a1ae0db6193730a606f972dfd51534b9` | `src_334b770962bfebff24442adbdceeb362` |
| 网络理论 | `network-theory` | `src_ddf58cfeb15f3d4b2649b03ce9fc89d6` | `src_9b8e7b8c1bcbc3d86e0b68b83ea8b24c` |
| 正态与非正态分布 | `normal-non-normal-distributions` | `src_a742bfb1a27e55f7c2ae27980ed8d7e1` | `src_25993cc6de9b58afa36247a34456a621` |
| 排列组合原理 | `permutations-and-combinations` | `src_80a6ca6a031fbcf8b7978b0978863c70` | `src_685c2ad7915ada5f89a109c292e25d5b` |
| 幂律分布 | `power-laws` | `src_2b9127a8bbbc4ecb1243d824ff5bb589` | `src_c88ce90f754003097afac0b5dc2fc9d8` |
| 概率思维与期望值 | `probabilistic-thinking-expected-value` | `src_5f962318ff313b1a2e0627a3b8315de6` | `src_fd60ef458b42e0ddcda8eb04c505d85b` |
| 回归均值 | `regression-to-the-mean` | `src_437cf74d6066273f9e376b0d3da40d7e` | `src_f59b352bf249bbda9d3913d976ece1a7` |
| 样本量与统计显著性 | `sample-size-statistical-significance` | `src_c776582b1a542e3dd7b53232b8a2c307` | `src_76bbdd99565e7b69c690e1e90fd75018` |
| 对抗制与辩证过程 | `adversarial-system` | `src_d23c3676b01670aa9565d26bc6fff70f` | `src_cbf7274acc5f189c072c794d38eb2f33` |
| 合同法基本原则 | `basics-of-contract-law` | `src_5bdeb21bc3808def06e471fa91dd621b` | `src_5d11c100d3ccd2d18d282f5533cbb6a7` |
| 举证责任与证据标准 | `burden-of-proof` | `src_e63df02161ccbb5ebddc098c19eef279` | `src_451bb897fca73cbb5e43572f7fd22be8` |
| 信托责任 | `fiduciary-duty` | `src_d4f1d03c707686f0e579d25e8617f6d9` | `src_af0ee32679abfd3c92b8629fe8b4f361` |
| 激励结构与代理问题 | `incentive-structure-agency-problem` | `src_9756fddca95312147982e1fa168aae8c` | `src_6c3ef1452dece6ebab880b6bc0df0e07` |
| 知识产权法 | `intellectual-property-law` | `src_576a48cb5216c672fce0b79ac791205a` | `src_90d031ce93006bd32678e5fb310d2b8a` |
| 道德风险法学视角 | `moral-hazard-legal-view` | `src_8a1e3ab872a0fec55b4f01b6805f66da` | `src_f9969b5870133d885cef9c8a4e6ace18` |
| 过失与严格责任 | `negligence-vs-strict-liability` | `src_ca7eb5f2793074d3c908bf60a43d2c84` | `src_8f9c4e8683d9e85727051d368a8ba7c6` |
| 先例原则 | `precedent` | `src_7dc06f58278691fa75ac9905b3fbf209` | `src_fac9af1754ca3e8873eccbb6e3c2b212` |
| 监管俘获 | `regulatory-capture` | `src_ac3ba53bb667f8770ea331d789293f2a` | `src_fed77c6214d412dea57c35f94b039144` |
| 寻租行为法学视角 | `rent-seeking-legal-view` | `src_3f82004e670df2000760221d5f0760ee` | `src_c8cb7f6ef85397916c58cd8a7770eb92` |
| 权力分立与制衡 | `separation-of-powers` | `src_f23160f0d1391ff6249d17f5ca60274d` | `src_eeaa83dfe521c73aad8d7d1d81437bb1` |
| 公地悲剧 | `tragedy-of-the-commons` | `src_e07afdaedce70f8776a92cfd4fa9f70e` | `src_5ea5db41996b0ae6d2ece6141c0b64f0` |
| 作用力与反作用力 | `action-reaction` | `src_70ae1a0f0c4954beae3b511836ff6e21` | `src_aaa12ade5c7db009487b66a5232e5353` |
| 自我催化模型 | `autocatalysis` | `src_caa4a3a859e621bb7c9d83b1300d586a` | `src_b5d4ad91ce31fecdbd49ab241042935e` |
| 催化剂 | `catalysts` | `src_d58500b486d61c1d75d6aa4b700c30cd` | `src_da8230da50cfa10dd1b92a673049c21d` |
| 能量守恒 | `conservation-of-energy` | `src_f2c36d40e766334645248e22ede6019c` | `src_cfdc26631fc48c6ae41ca28f3e932721` |
| 临界质量 | `critical-mass` | `src_a9cb8b92cb1966520f48d5c6b01b3989` | `src_8fff090889c564c6387a54d8994879f4` |
| 熵 | `entropy` | `src_30f74684b13ca62746f6366b950d333f` | `src_4e078e2fbdff81ae72ae15501f9531f7` |
| 均衡与远离均衡态 | `equilibrium-and-far-from-equilibrium` | `src_056f25f72ab5abb13445f6d9a7801af3` | `src_0246d3b9a69862974173a8966132e929` |
| 反馈环 | `feedback-loops` | `src_3d20d4cffa0b2137467a2f4de61f2bb3` | `src_7e0865430ce6b1fa903879ce1124112a` |
| 半衰期 | `half-life` | `src_e23e171fc9319e6664480057f1bbc8ef` | `src_19757bc6af6259309d507e4e6a3ebe0a` |
| 动量与惯性 | `momentum` | `src_164a09b6a0e7f8b6edbc9b55ef9cf1e5` | `src_0a8fecadd8fda19174c9a53f3aed5f3a` |
| 非线性后果 | `nonlinear-consequences` | `src_814bb10b619fcbcea8b0f00121b5f20a` | `src_6f9e32aff4d97f3bcf518e1544a2cbb5` |
| 相变与临界现象 | `phase-transitions` | `src_571cd085935862b49c92c29109d98ac1` | `src_c6a9120585ff42bb7edd883051f6fcf2` |
| 最小能量原理 | `principle-of-least-energy` | `src_2f7339132379bb6e581a502693736f17` | `src_6bba58a383861e1a90bf34f2db50320f` |
| 共振 | `resonance` | `src_353e511cb3cb3b72c9ccb8a5d84b16f1` | `src_7fe816c4699f8e484f027e25b3dfe3ad` |
| 可逆性与不可逆性 | `reversibility-irreversibility` | `src_793ccca427fe78de858d2c25e0515c6f` | `src_6b92aa1f7a722de98dd9484a133528b3` |
| 叠加原理与涌现 | `superposition-and-emergence` | `src_67a975d8372ebd0ebecc4386f9a113f3` | `src_dfdd950acc9ad944e5f10c0b552fcda2` |
| 倾覆力矩 | `tipping-moment` | `src_47ab72370686465bda50fa50a1492c2d` | `src_b8b3a127fc0de042087567aa49fe8573` |
| 粘滞性与摩擦力 | `viscosity-friction` | `src_5cd88b11abd13c6d30ad80b8d07df8b9` | `src_9ec637942c75d7c16b431a69874fef23` |
| 适应性 | `adaptation` | `src_582cce22903674e48f41c107ebbf0169` | `src_0e08cc55e5d94940221878338ca93e84` |
| 适应性辐射 | `adaptive-radiation` | `src_a50f68278dbb7811944d96311de163bb` | `src_33d53cf757ae25bfebd217ae58aa25b1` |
| 生物冗余设计 | `biological-redundancy` | `src_6e854253ccec6d9e938aa31ff427710d` | `src_564ebdcf0d2228d9b01229d5797f5549` |
| 瓶颈效应与创始人效应 | `bottleneck-effect-founder-effect` | `src_e4e169714c816296242b95be03fdf99d` | `src_247dd74fa968545e73f6eb28e74c3738` |
| 协同进化 | `co-evolution` | `src_67cd0071768c5d394c8e2a010a06435b` | `src_6b5e4262a68864f8975fcab560a76053` |
| 复杂适应系统 | `complex-adaptive-systems` | `src_84b53a6fbe02a2e391a4549f30810717` | `src_b40d2f8af90fcd8c07a54f4f5321dadc` |
| 趋同进化 | `convergent-evolution` | `src_7f3a40a70fbbc8d97c63c0da1964ee35` | `src_6c303a94ca019775e7e2470296b15e15` |
| 生态系统思维 | `ecosystem-thinking` | `src_adc84f020998526e47c03cfa87e27b19` | `src_ac177a29a304bbda4191e01f044488c7` |
| 表观遗传学 | `epigenetics` | `src_3294f92cacae62614c082a90b8c1589a` | `src_db6b300b7d5f8f0a8a8fdd8ad0a8e81a` |
| 进化军备竞赛 | `evolutionary-arms-race` | `src_01c6ed7dff72813c9bb1e84c0d51feff` | `src_765751750a1a5555b4e35f777eee6068` |
| 指数增长与种群动力学 | `exponential-growth` | `src_4b5d121f208a4149f311802f899a0cca` | `src_12bcbdae18bee4957d6e0a74b66a1d39` |
| 灭绝与不可逆性 | `extinction-irreversibility` | `src_f816706c6595225f9488d44615490ee5` | `src_54d92ca99ac6c310f565a8fd583aea64` |
| 免疫系统与抗脆弱性 | `immune-system-antifragility` | `src_88220b2cc122915726e68fedc85e13bf` | `src_d41a940ac57bc963687819b5221ff22d` |
| 利基分化 | `niche-differentiation` | `src_83636ac542c5eedd3d332d4ac3eaa4ed` | `src_2bd9f28d93b20e7c03dacc0ba34b3376` |
| 寄生与共生 | `parasitism-mutualism` | `src_f89d1d1a7009391354a5bacd83f52c5b` | `src_7f77eb333a4547fd8e7cf23de2ff8650` |
| 间断均衡 | `punctuated-equilibrium` | `src_c15656075c2a7fc1bff343b3417c68f8` | `src_094297a0a9c0e1cd79a7222dfa515a04` |
| 红皇后效应 | `red-queen-effect` | `src_7f7ed86b96d84c88b051404b4d57eb68` | `src_3658a08495037066205fe7ce34804734` |
| 信号理论 | `signaling-theory` | `src_eab1d28ad224c62155c88f05e2e8b285` | `src_ef3f5750af0154f66f647d173febc9f5` |
| 林迪效应 | `lindy-effect` | `src_9dd82e3e4b1fb57db22f8914cd799219` | `src_219e710ff11a3e743e50db05ebe4c450` |

### 已有完整版本 · 2

| 卡片 | 标识 | 当前快照 | 原快照 |
| --- | --- | --- | --- |
| 检查清单方法 | `checklist-method` | `src_0071abbfd4e1879b1428f02569903529` | 沿用 |
| 逆向思考 | `inversion` | `src_4aafd0533ebdba021ee5bada52166fef` | 沿用 |

### 未找到对应网页 · 46

| 卡片 | 标识 |
| --- | --- |
| 抽象阶梯法 | `abstraction-laddering` |
| 笛卡尔方法 | `cartesian-thinking` |
| 概念图 | `concept-map` |
| 循证实践 | `evidence-based-practice` |
| 合成谬误 | `fallacy-of-composition` |
| 分解谬误 | `fallacy-of-division` |
| 希钦斯剃刀 | `hitchens-razor` |
| 问题树 | `issue-trees` |
| 推论阶梯 | `ladder-of-inference` |
| 明托金字塔原理 | `minto-pyramid` |
| 高效思维模型 | `productive-thinking-model` |
| 萨根标准 | `sagans-standard` |
| 六顶思考帽 | `six-thinking-hats` |
| 茨维基盒 | `zwicky-box` |
| 冲突解决图 | `conflict-resolution-diagram` |
| 连接圆圈 | `connection-circles` |
| Cynefin 情境框架 | `cynefin-framework` |
| 决策矩阵 | `decision-matrix` |
| 艰难选择模型 | `hard-choice-model` |
| 冰山模型 | `iceberg-model` |
| 影响—投入矩阵 | `impact-effort-matrix` |
| OODA 循环 | `ooda-loop` |
| 布鲁克斯定律 | `brooks-law` |
| 康威定律 | `conways-law` |
| 霍夫斯塔特定律 | `hofstadters-law` |
| 海勒姆定律 | `hyrums-law` |
| 石川图 | `ishikawa-diagram` |
| 分析瘫痪 | `analysis-paralysis` |
| 巴纳姆效应 | `barnum-effect` |
| 确认偏误 | `confirmation-bias` |
| 知识诅咒 | `curse-of-knowledge` |
| 回音室效应 | `echo-chamber` |
| 禀赋效应 | `endowment-effect` |
| 错误共识效应 | `false-consensus-effect` |
| 频率错觉 | `frequency-illusion` |
| 基本归因错误 | `fundamental-attribution-error` |
| 虚假真相效应 | `illusion-of-truth` |
| 规划谬误 | `planning-fallacy` |
| 社会期许偏差 | `social-desirability-bias` |
| 零风险偏差 | `zero-risk-bias` |
| 取样偏差 | `sampling-bias` |
| 平衡反馈回路 | `balancing-feedback-loop` |
| 强化反馈回路 | `reinforcing-feedback-loop` |
| 艾森豪威尔矩阵 | `eisenhower-matrix` |
| 古德哈特定律 | `goodharts-law` |
| 帕金森定律 | `parkinsons-law` |

### 项目验收用卡片 · 2

| 卡片 | 标识 |
| --- | --- |
| 合成卡 0064 保留验证 | `cd0064-acceptance-keeper` |
| 合成卡 0064 待删除 | `cd0064-acceptance-target` |
