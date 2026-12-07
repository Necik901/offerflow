# 更新记录

## 1.2.0 (2026-12-07)

**macOS 版（新）**

- Electron 同一份主进程代码，按平台分支：应用菜单（关于 / 隐藏 / 退出）、关最后一个窗口不退出、
  `Cmd+Q` 退出、`Cmd+Opt+I` 开调试
- 新增「编辑」菜单——macOS 上没有它，输入框里的 `Cmd+C` / `Cmd+V` 会完全失效
- 图标改为 macOS 版式：1024 画布四周留白（内容区 80%），输出 `.icns`
  （ic11/ic12/ic07/ic13/ic08/ic14/ic09/ic10 八档）
- 打包配置 `mac`：dmg + zip，x64 与 arm64 分开出，`identity: null` 跳过签名
- 新增 `.github/workflows/build-macos.yml`（`macos-latest` 构建并发布）

**iOS 版（新）**

- Capacitor 8 iOS 工程（SPM，无需 CocoaPods），与安卓共用 `www` 与 `capacitor.config.json`
- `server.iosScheme` 设为 `https`：默认的 `capacitor://localhost` 会被 DeepSeek 的 CORS 拒绝，
  改后 origin 为 `https://localhost`，与安卓一致
- iOS 图标 1024 无 alpha（RGB、满画布），启动图 2732×2732 三档
- `Info.plist`：显示名 OfferFlow、iPhone 竖屏锁定、`ITSAppUsesNonExemptEncryption=false`
- 补共享 scheme `App.xcscheme`，干净克隆下 `xcodebuild -scheme App` 可直接用
- 产物两种：未签名真机包 `*-ios-arm64-unsigned.ipa`（需自行重签）与
  `*-ios-simulator.zip`（Xcode 模拟器直接跑）
- 新增 `.github/workflows/build-ios.yml`

**构建与文档**

- 新增 `docs/BUILD-MACOS.md`、`docs/BUILD-IOS.md`：前置条件、命令、签名与 Gatekeeper 绕过、
  平台差异表、常见问题
- `docs/BUILD.md` 增加「打包时 502 / 卡在下载 Electron」的解法：
  `--config.electronDist=node_modules/electron/dist` 复用本地发行版
- `desktop/scripts/make-icon.py` 增加 `icon.icns` 与 `icon-1024.png` 输出
- README 使用方式扩到七种（在线 / Windows / 安卓 / iOS / macOS / 自建网页 / 开发模式）
- 版本号统一 1.2.0：desktop 1.2.0、Android `versionCode 3` / `versionName 1.2.0`、
  iOS `MARKETING_VERSION 1.2.0` / `CURRENT_PROJECT_VERSION 3`

**修复**

- `desktop/main.js` 的「关于」对话框抽成 `showAbout()`，macOS 应用菜单与 Windows 帮助菜单共用，
  避免两处重复代码

## 1.1.0 (2026-12-07)

**安卓版（新）**

- Capacitor 8 壳 + 同一份前端代码：网页 / Windows / Android 三端共用 `index.html`、`styles.css`、`app.js`、`ai.js`
- 移动端交互重做：底部五项固定导航、顶栏圆形加号、详情全屏自底部滑入、表单全屏且底部按钮固定
- 阶段编辑压缩为两行（类型·线上线下·结果·删除 / 日期·时间），390px 宽下不再挤成三行
- 筛选标签单行横向滚动；对比表在容器内横向滚动并吸附首列
- Android 返回键：先关弹窗/抽屉 → 回概览 → 退出应用
- 深色状态栏适配、隐藏滚动条、触控目标不小于 40px、输入框 16px 防聚焦缩放
- 应用图标与启动图按桌面版比例生成（方形 / 圆形 / 自适应前景 + 各密度启动图）
- `minSdkVersion 24`（Android 7.0+），`targetSdkVersion 36`，APK 约 3 MB
- 签名：`keytool` 自签名 + `keystore.properties` 配置；缺失时退回 debug 签名仍可安装

**网页版托管**

- 通过 GitHub Pages 发布在线试用版本：<https://necik901.github.io/offerflow/>
- 新增 `.nojekyll`，确保静态文件原样发布、不被 Jekyll 处理
- 数据按域名隔离存在浏览器 `localStorage`，清缓存即丢失
- README 增加在线演示入口与 build / release / license 徽章

**修复（三端共用）**

- 弹窗内容较多时底部「取消 / 保存」被挤出可视区：表单在 `.modal` 内还包了一层 `<form>`，该层未参与纵向分配
- 移动端把弹窗高度从 `100dvh` 改为 `100%`：WebView 中 `dvh` 会把系统栏计入，导致底部按钮落在屏幕外
- 窄屏搜索框不收缩撑破顶栏：`<input>` 默认 `size` 使其在 flex 中拒绝收缩，补 `min-width: 0`
- `<body>` 上的 `data-view` 与导航选择器冲突，导致移动端所有点击被当成切页；改用 `data-page`

**文档**

- 新增 `docs/BUILD-ANDROID.md`（环境、构建、签名、调试、国内网络）
- README 使用方式扩为五种，增加手机截图与「第四轮：移植到安卓」过程记录

## 1.0.0 (2026-12-07)

首个可安装版本。

**投递管理**

- 新增 / 编辑 / 删除 / 查询投递记录：企业、岗位、投递时间、当前进度、薪资待遇、工作地点、备注
- 招聘流程逐节点记录：阶段类型（网申/测评、笔试、AI面试、一面、二面、三面、HR面试、终面、其他）、线上/线下、日期、时间、结果（待进行/通过/未通过/已放弃）、阶段备注
- 卡片流程链：通过=绿勾、未通过=红叉、待进行=高亮环
- 面试倒计时：明天 / 今天 / 还有 N 天 / 已过 N 天，按紧迫度变色
- 筛选（全部 / 进行中 / 面试阶段 / Offer / 已结束，带实时计数）、城市筛选、三种排序、全文搜索

**概览**

- 4 张统计卡：累计投递、进行中、面试场次、Offer
- 进度分布堆叠条 + 双列图例 + 简历→面试 / Offer 转化 / 户均节点三项指标
- 近期安排、最紧节点提醒、最近动态

**AI（DeepSeek）**

- 招聘信息结构化解析（JSON 模式，回填表单）
- JD 要点速览、面试准备摘要、多岗对比摘要（SSE 流式）
- 智能助手对话，上下文为全部投递记录

**对比分析**

- 2–4 条投递横向对比：岗位、地点、薪资、进度、流程节点数、最近安排、投递时间、备注

**体验**

- 删除可撤销（Toast 内 6 秒内原位恢复）
- 卡片「＋ 进展」一键追加下一阶段
- 抽屉内彩色胶囊下拉直接改进度
- 快捷键：`/` 搜索、`n` 新建、`Esc` 关闭、`Ctrl+Enter` 提交
- JSON 导入导出、CSV 导出（带 BOM，Excel 不乱码）

**桌面端**

- Electron 45.6.1 + electron-builder 26.18.0
- NSIS 安装版（per-user，无需管理员）+ 单文件便携版
- 窗口尺寸与位置记忆、单实例锁、外链交给系统浏览器
- 内置本地静态服务（固定端口 47831 起），保证 `localStorage` 与 CORS 行为与浏览器一致
- 自定义应用图标（多尺寸 ico）

**未包含**

- 账号体系与云同步（数据仅存本机）
- 代码签名（首次运行有 SmartScreen 提示）
- macOS / Linux 构建
