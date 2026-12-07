# OfferFlow · 校招投递管理

> 面向应届生的校招投递管理应用：把散落在 Excel、备忘录和聊天记录里的投递进度，收进一个清晰的地方。
> 原生 JavaScript 前端，同一份代码跑在**网页 / Windows / macOS / Android / iOS** 五端；DeepSeek 辅助分析，**数据全程留在本机**。

![概览](docs/screenshots/overview.png)

`Vanilla JS` · `Electron 45` · `Capacitor 8` · `DeepSeek API` · `离线可用` · `MIT`

[![Live Demo](https://img.shields.io/badge/Live_Demo-necik901.github.io%2Fofferflow-2b57f0)](https://necik901.github.io/offerflow/)
[![build](https://github.com/Necik901/offerflow/actions/workflows/build.yml/badge.svg)](https://github.com/Necik901/offerflow/actions/workflows/build.yml)
[![build-macos](https://github.com/Necik901/offerflow/actions/workflows/build-macos.yml/badge.svg)](https://github.com/Necik901/offerflow/actions/workflows/build-macos.yml)
[![build-ios](https://github.com/Necik901/offerflow/actions/workflows/build-ios.yml/badge.svg)](https://github.com/Necik901/offerflow/actions/workflows/build-ios.yml)
[![release](https://img.shields.io/github/v/release/Necik901/offerflow)](https://github.com/Necik901/offerflow/releases/latest)
[![license](https://img.shields.io/github/license/Necik901/offerflow)](LICENSE)

**在线试用 → https://necik901.github.io/offerflow/**（免下载，打开即用）

---

## 为什么做这个

秋招的真实状态是：一天投 5 家，一周后完全不记得哪家笔完了、哪家在等一面、哪家薪资写的是「16–20K·14 薪」还是「20K×15」。

市面上的投递管理工具，要么是手机 App（录入麻烦、表格信息被折叠），要么是 Excel 模板（流程节点只能硬塞进一格）。真正需要的信息其实只有三层：

1. **这条投递现在到哪了**（当前进度 + 每个阶段的时间、形式、结果）
2. **哪家更值得优先投入**（薪资、地点、流程推进程度的横向对比）
3. **下一场是什么时候、线上还是线下**（不能错过，也不能白跑）

OfferFlow 就是围绕这三层做的：一屏看清全局，一张卡片看清一条投递的完整链路，一个抽屉逐节点记录面试结果，一个对比表回答「去哪家」。

---

## 功能

### 1. 概览：一屏掌握全局

- **4 张统计卡**：累计投递、进行中、面试场次、Offer 数
- **进度分布**：一条堆叠分布条 + 双列图例，下面是「简历→面试转化率 / Offer 转化率 / 户均流程节点」三项指标
- **近期安排**：自动汇总所有未完成阶段，按时间排序，一眼看到接下来几天的面试
- **最紧节点**：固定提示最近的一场，带「还有 N 天」
- **最近动态**：按更新时间倒序，整行可点直达详情

### 2. 投递记录：卡片即全貌

- 每条投递一张卡片：企业色块 + 岗位 + 城市 + 薪资 + 状态徽章
- **流程链**：把网申 → 笔试 → 一面 → 二面 … 直接画成一行，通过=绿勾、未通过=红叉、待进行=高亮环
- **倒计时胶囊**：底部自动显示「明天 / 今天 / 还有 3 天 / 已过 2 天」，3 天内转琥珀、当天转红
- 筛选（带实时计数）、城市筛选、三种排序、全文搜索（含阶段备注）
- 卡片右上「＋ 进展」一键追加下一阶段

![投递记录](docs/screenshots/records.png)

### 3. 详情抽屉：逐节点记录

每个阶段可独立设置：**阶段类型**（网申/测评、笔试、AI面试、一面、二面、三面、HR面试、终面、其他）、**线上/线下一键切换**、日期与时间、结果（待进行/通过/未通过/已放弃）、阶段备注。改动即时落库并刷新列表与统计。

「当前进度」是彩色胶囊下拉，改完立刻影响卡片、筛选计数和概览统计。

![详情抽屉](docs/screenshots/drawer.png)

### 4. 对比分析：回答「去哪家」

勾选 2–4 条投递，生成横向对比表：岗位、工作地点、薪资待遇、当前进度、流程节点数、最近安排、投递时间、备注。再让 AI 输出「薪资 / 地点 / 流程」三段式摘要与下一步建议。

![对比分析](docs/screenshots/compare.png)

### 5. 智能助手：基于你自己的数据

把全部投递记录序列化成 JSON 作为上下文，流式对话。可以直接问「我该优先推进哪一家」「我的面试节奏是否合理」。

![智能助手](docs/screenshots/assistant.png)

### 6. 设置

DeepSeek Key / 接口地址 / 模型配置、连接测试、JSON 导入导出、CSV 导出（带 BOM，Excel 直接打开不乱码）、清空数据。

![设置](docs/screenshots/settings.png)

### 快捷键

| 按键 | 作用 |
| --- | --- |
| `/` | 聚焦搜索框 |
| `n` | 新建投递 |
| `Esc` | 关闭弹窗 / 详情抽屉 |
| `Ctrl` / `⌘` + `Enter` | 提交表单 |
| `F12` | 开发者工具（桌面版） |

---

## 七种使用方式

### 方式一：在线试用（免下载）

直接打开 **https://necik901.github.io/offerflow/** ，浏览器里就能用全部功能，不需要下载 100MB+ 的安装包。

适合先看看合不合用。数据存在你自己浏览器的 `localStorage` 里（按域名隔离），清缓存会丢；长期使用建议装桌面版。

### 方式二：Windows 安装包（Windows 10/11 x64）

到 [Releases](../../releases) 下载：

- `OfferFlow-Setup-1.2.0.exe` —— 安装版，自动创建桌面与开始菜单快捷方式
- `OfferFlow-Portable-1.2.0.exe` —— 便携版，单文件双击即用

> 未购买代码签名证书，首次运行 SmartScreen 可能提示「已保护你的电脑」，点「更多信息 → 仍要运行」即可。

### 方式三：安卓版（Android 7.0+）

到 [Releases](../../releases) 下载 `OfferFlow-1.2.0.apk`，传到手机安装即可（首次需允许「安装未知来源应用」）。

界面针对手机重做过：底部五项导航、顶栏一键新增、详情与表单全屏展示、阶段编辑压缩成两行、返回键先关弹层再回概览。功能与桌面版完全一致。

<img src="docs/screenshots/mobile-records.png" width="300" alt="安卓版投递记录" />

> 未上架应用商店，因此没有商店签名背书；APK 用项目自签名证书打包。
> 数据存在应用私有的 WebView 存储里，与桌面版 / 网页版不互通，迁移用「设置 → 导出 JSON」。
> 从源码自行构建见 [docs/BUILD-ANDROID.md](docs/BUILD-ANDROID.md)。

### 方式四：iOS 版（iOS 15+）

到 [Releases](../../releases) 下载：

- `OfferFlow-1.2.0-ios-arm64-unsigned.ipa` —— 真机包，**未签名**，需用 AltStore / Sideloadly / Xcode 用自己的 Apple ID 重签后安装
- `OfferFlow-1.2.0-ios-simulator.zip` —— 模拟器包，用 Xcode 模拟器直接跑，适合先看效果

没有 Apple 开发者账号（每年 99 美元）就没法做可直装的签名，这是苹果的硬限制；自签一次有效期 7 天，重签保留数据。

> iOS 与安卓共用同一套 Capacitor 壳和网页资源，交互与安卓版一致（竖屏锁定，iPad 支持横竖屏）。
> 从源码自行构建见 [docs/BUILD-IOS.md](docs/BUILD-IOS.md)。

### 方式五：macOS 版（macOS 11+，Intel / Apple Silicon 双架构）

到 [Releases](../../releases) 下载对应芯片的包：

- `OfferFlow-1.2.0-mac-arm64.dmg` —— Apple Silicon（M1 及以后）
- `OfferFlow-1.2.0-mac-x64.dmg` —— Intel Mac
- 另有同名 `.zip`，解压后同样是 `OfferFlow.app`

首次打开会被 Gatekeeper 拦下（提示「无法验证开发者」）：在图标上**右键 → 打开**，或执行
`xattr -dr com.apple.quarantine /Applications/OfferFlow.app`。未做公证（notarization），原因同 Windows：没有付费签名。

> 从源码自行构建见 [docs/BUILD-MACOS.md](docs/BUILD-MACOS.md)。

### 方式六：直接跑网页版（零依赖）

纯静态文件，不需要 Node.js、不需要构建：

```bash
# 在项目根目录
python -m http.server 8123
# 打开 http://localhost:8123
```

> 必须通过 http 打开（不能双击 `index.html`），否则浏览器会限制 `localStorage` 与跨域请求。

### 方式七：开发模式

需要 Node.js 22+。

```bash
cd desktop
npm install
npm start        # 同步网页文件并启动 Electron
npm run dist     # 打包出 Windows 安装版 + 便携版到 desktop/release/
npm run dist:mac # 在 macOS 上打包 dmg + zip（Windows 上打不了 macOS 包）
```

---

## 数据模型

全部数据存在浏览器 / Electron 的 `localStorage`，key 为 `offerflow.db.v1`：

```json
{
  "records": [
    {
      "id": "r_xxx",
      "company": "字节跳动",
      "position": "产品经理（增长方向）",
      "applyDate": "2026-09-08",
      "status": "二面",
      "salary": "28K × 15薪",
      "location": "北京 · 海淀",
      "notes": "HR 提到团队做国际化增长，二面偏业务 case。",
      "stages": [
        {
          "id": "s_xxx",
          "type": "一面",
          "mode": "线下",
          "date": "2026-10-09",
          "time": "10:00",
          "result": "通过",
          "note": "面试官是 P6，重点问校园项目的数据指标"
        }
      ],
      "aiSummary": "…",
      "createdAt": 1789000000000,
      "updatedAt": 1789000000000
    }
  ],
  "settings": {
    "apiKey": "",
    "baseUrl": "https://api.deepseek.com",
    "model": "deepseek-chat"
  }
}
```

设计上的三个选择：

- **`stages` 用数组而不是固定字段**：不同企业流程差异极大（有的三面 + HR 面，有的两轮技术面就直接发 offer），数组可以任意增删而不改表结构。
- **`mode` 挂在每个阶段上**：同一家可能一面线上、二面线下，形式必须逐节点记录。
- **不存派生状态**：「当前进度」是独立字段，允许手动改成任意值，因为现实里流程经常跳步或倒回（比如加面）。

---

## AI 能力（DeepSeek）

| 能力 | 触发位置 | 实现 |
| --- | --- | --- |
| 招聘信息结构化解析 | 新增投递 → 粘贴 JD | `response_format: json_object`，把 JD 解析成企业/岗位/薪资/地点/流程节点并回填表单 |
| JD 要点速览 | 详情抽屉 | SSE 流式，输出「岗位与团队 / 硬性要求 / 薪资地点 / 招聘流程 / 匹配提示」 |
| 面试准备摘要 | 详情抽屉 | 流式，输出「一句话判断 / 最可能被问的 4 个问题 / 建议准备的 3 个素材 / 反问 2 个问题」 |
| 多岗对比摘要 | 对比分析 | 流式，结论先行 + 薪资/地点/流程三段对比 |
| 智能助手对话 | 智能助手 | 流式，上下文为全部投递记录的 JSON |

**关于 Key 与隐私**

- Key 只写入本机 `localStorage`，只用于直连 `api.deepseek.com`，不上传任何第三方
- 请求由客户端直接发起，可把「接口地址」改成本地代理，走自建网关
- 错误按状态码映射：`401 → Key 无效`、`402 → 余额不足`、`429 → 触发限流`
- 不填 Key 时，除 AI 相关功能外全部可用

---

## 项目结构

```
offerflow/
├── index.html              # 页面骨架（侧边导航 + 顶栏 + 内容区 + 抽屉 + 弹窗 + 底部导航）
├── styles.css              # 全部样式（设计令牌在 :root，末端是移动端适配）
├── app.js                  # 状态、渲染、交互（约 1600 行）
├── ai.js                   # DeepSeek 接入层（chat / parseJD / prep / compare）
├── docs/
│   ├── ARCHITECTURE.md     # 架构与实现细节
│   ├── BUILD.md            # 桌面版（Windows）打包与发布
│   ├── BUILD-ANDROID.md    # 安卓版构建、签名与调试
│   ├── BUILD-IOS.md        # iOS 构建、签名与安装路线
│   ├── BUILD-MACOS.md      # macOS 打包、未签名包与 Gatekeeper
│   ├── CHANGELOG.md        # 版本记录
│   └── screenshots/        # 桌面截图 + mobile-*.png 手机截图
├── desktop/                # Electron 桌面壳（Windows / macOS 共用）
│   ├── main.js             # 主进程：内置静态服务 + 窗口 + 平台菜单
│   ├── package.json        # electron-builder 配置（win nsis/portable + mac dmg/zip）
│   ├── build/              # icon.ico / icon.icns / icon-1024.png
│   └── scripts/
│       ├── sync.js         # 把网页文件同步到 desktop/app（单一源文件）
│       ├── make-icon.py    # 用 Pillow 生成 ico / png / icns
│       └── smoke.js        # 通过 CDP 驱动真实窗口做冒烟测试
├── mobile/                 # Capacitor 手机壳（安卓 + iOS 共用同一份前端）
│   ├── capacitor.config.json
│   ├── android/            # 原生工程（Gradle，compileSdk 36 / minSdk 24）
│   ├── ios/                # 原生工程（Xcode 16 / SPM，iOS 15+）
│   └── scripts/
│       ├── sync.js         # 把网页文件同步到 mobile/www
│       └── make-icons.py   # 生成安卓各密度图标、启动图，以及 iOS 的 1024 图标
└── .github/workflows/      # 三平台 CI：build.yml（win）/ build-macos / build-ios
```

---

## 从开发到实装的完整过程

项目分五个阶段推进，每个阶段都有可验证的产出，而不是「先写完再试」。

| 阶段 | 做了什么 | 怎么验证 |
| --- | --- | --- |
| 1. 需求拆解 | 把「记录投递」拆成 3 层信息：当前进度 / 横向对比 / 近期安排，反推出 5 个页面 | 页面上出现的每块信息都能对应到一条真实使用场景 |
| 2. 数据建模 | 定 `records[].stages[]` 结构，`mode` 逐节点挂载 | 用 8 条 2027 届秋招样例数据跑通所有视图 |
| 3. 界面与交互 | 侧边导航 + 卡片列表 + 抽屉式详情，避免页面跳转打断录入 | 无头 Chrome 截图逐屏检查对齐、留白、溢出 |
| 4. AI 接入 | 5 个能力，其中解析走 JSON 模式、其余走 SSE 流式 | 用无效 Key 验证 401 能被正确识别为「Key 无效」；实测接口 CORS 放行 |
| 5. 打磨与实装 | 三轮迭代 + Electron 打包 + NSIS 安装包 | 26 项交互自测 + 14 项新交互回归 + 10 项桌面端冒烟 |

### 第一轮：把功能做对

打开就能用的完整闭环——新增、编辑、查询、删除投递，阶段增删改，线上/线下切换，筛选、搜索、排序，对比表，AI 对话。

验证方式：无头 Chrome 注入测试脚本，跑 26 项断言（新增写入、抽屉自动打开、阶段结果保存、编辑同步、搜索空态、状态筛选数量、对比列数、localStorage 持久化、删除确认……），全部通过。

### 第二轮：把功能做顺手

用起来才发现的问题，都在这一轮修掉：

- **删除改成可撤销**：不再弹确认框打断节奏，删除后底部 Toast 给「撤销」，6 秒内可原位恢复
- **卡片直接记进展**：「＋ 进展」按流程顺序推断下一阶段（已到一面就加二面），日期默认今天
- **抽屉内改状态**：当前进度从只读徽章改成彩色胶囊下拉
- **筛选带计数**：每个 chip 显示数量，并跟随搜索词与城市联动
- **倒计时**：卡片底部显示「还有 N 天」，颜色随紧迫度变化
- **CSV 导出**、快捷键、焦点环、Toast 内联操作按钮

验证方式：14 项交互自测（撤销恢复原位、计数正确性、下拉联动卡片与抽屉、三个快捷键、CSV 行数）。

### 第三轮：从网页到实装

网页版能跑，但不等于「一个软件」。桌面化解决四个真实问题：

1. **入口**：桌面图标、开始菜单、任务栏固定
2. **数据来源稳定**：Electron 里用 `file://` 打开会导致 `localStorage` 来源不稳定，所以主进程起了一个 `127.0.0.1` 上的静态服务（固定端口 47831 起），让页面拿到和浏览器完全一致的同源环境，AI 请求的 CORS 行为也保持一致
3. **窗口体验**：记住上次的尺寸与位置、限制最小尺寸、单实例锁（避免两个窗口写同一份数据）
4. **安全边界**：`contextIsolation` 开启、`nodeIntegration` 关闭、外链一律交给系统浏览器、`will-navigate` 拦截站外跳转

打包用 `electron-builder`，同时产出 NSIS 安装版与单文件便携版。

验证方式：写了一个 `scripts/smoke.js`，用 Chrome DevTools Protocol 连上真实运行的窗口，断言「非白屏 / 标题 / 通过本地服务加载 / 统计卡数量 / 导航项 / localStorage 已写入 / AI 模块就绪 / 列表渲染」，并截图。

四种形态逐一验证：

| 形态 | 结果 |
| --- | --- |
| 开发态（`npm start`） | 10/10 通过 |
| 打包目录（`win-unpacked`） | 10/10 通过 |
| 静默安装后的程序 | 10/10 通过 |
| 便携版（从交付目录运行） | 10/10 通过 |

安装包也做了完整往返：`/S` 静默安装（exit 0，写入 `%LOCALAPPDATA%\Programs\OfferFlow`，桌面与开始菜单快捷方式正常）→ 启动已安装程序 → 静默卸载后目录与快捷方式全部清空、不残留。

### 第四轮：移植到安卓

桌面版的三栏布局（侧边栏 + 列表 + 右侧抽屉）在手机上没法用，所以安卓版不是「套个壳」，而是把交互形态重做了一遍：

| 桌面 | 手机 |
| --- | --- |
| 左侧竖向导航 | 底部五项固定导航（拇指可达） |
| 顶栏「新增投递」文字按钮 | 顶栏 38px 圆形加号 |
| 右侧抽屉（540px） | 全屏详情，自底部滑入 |
| 居中弹窗 | 全屏表单，底部按钮固定 |
| 阶段行：类型/形式/结果/日期/时间一行 | 拆两行：类型·形式·结果·删除 / 日期·时间 |
| 筛选标签换行 | 单行横向滚动 |
| 对比表整表显示 | 容器内横向滚动，首列「维度」吸附 |

技术上是 Capacitor 8 + 同一份前端：`mobile/scripts/sync.js` 把根目录那四个文件同步进 `www`，再由 Gradle 打进 assets。Capacitor 9 的 CLI 要求 Node 24，所以选 8.x（要求 22），与本机工具链一致。

**真机验证才能暴露的问题**（用 Android 16 模拟器，`adb` 操作 + 截图逐项核对）：

1. **`body.dataset.view` 吞掉了所有点击** —— 为了给 CSS 提供「当前页」标记，我给 `<body>` 加了 `data-view`，结果事件委托里的 `closest('[data-view]')` 把整页都当成导航按钮，点卡片、点按钮全部失效。改用 `data-page`。
2. **搜索框把顶栏撑破** —— `<input>` 的默认 `size` 让它在 flex 里不肯收缩，标题被迫挤压、加号溢出屏幕。补 `min-width: 0`。
3. **表单底部按钮跑到屏幕外** —— `modal-body` 里的内容把弹窗撑高，`取消/保存` 被推到可视区外。原因是表单在 `.modal` 里还包了一层 `<form>`，这一层没参与纵向分配。让 `<form>` 也成为纵向 flex 容器后解决；同时把移动端的 `100dvh` 换成 `100%`，因为 WebView 里 `dvh` 会把系统栏算进来。
4. **桌面回归** —— 修 (3) 时一度给 `.modal > form` 加了 `flex: 1`，桌面弹窗高度是 `auto`，直接把表单压扁成一条。最终把伸缩值只放在移动端规则里，两端各跑一遍截图确认。

安装包的信任链最短：`keytool` 自签名 → `apksigner verify` 校验证书 → `aapt2 dump badging` 核对包名/版本/权限 → 模拟器安装运行。APK 约 3 MB。

### 第五轮：补齐 iOS 与 macOS

iOS 复用安卓那套 Capacitor 壳，只有几处必须按苹果的规矩改：

| 问题 | 处理 |
| --- | --- |
| 页面来源是 `capacitor://localhost`，DeepSeek 的 CORS 只放行 `https://localhost` | `server.iosScheme = "https"`，与安卓的 `androidScheme` 对齐 |
| App Store / Xcode 拒绝含 alpha 的图标 | 图标改用 RGB、铺满 1024 画布（系统自己切圆角） |
| 干净克隆下 `xcodebuild -scheme App` 报找不到 scheme | 补共享 `App.xcscheme` |
| 没有 Apple 开发者账号拿不到可直装的签名 | CI 只出**未签名** `.ipa` + 模拟器包，README 写清三条自签路线 |

Capacitor 8 的 iOS 侧已经全量迁到 Swift Package Manager，`cap sync ios` 会重写
`CapApp-SPM/Package.swift`，所以整条链路不需要 CocoaPods，CI 上少了一个最容易坏的环节。

macOS 版仍是那个 Electron 壳，真正的差异在平台约定：

- **「编辑」菜单是必需的** —— 不加 `role: copy/paste`，`Cmd+C` / `Cmd+V` 在输入框里完全没反应，这是 Electron 应用的经典坑
- 关掉最后一个窗口不退出应用，点 Dock 图标重开（`activate` 里重建窗口，本地服务保持存活）
- 菜单第一项换成应用菜单（关于 / 隐藏 / 退出），否则「关于」在 macOS 上无处安放
- 图标版式不同：macOS 要求四周留白，用 ICNS 容器封装 8 档尺寸；Windows 用多尺寸 ICO

打包侧的经验：`electron-builder` 每次都会绕过 `node_modules` 再下一份 Electron 压缩包，
镜像不稳时这一步会 502 卡死。`--config.electronDist=node_modules/electron/dist` 直接复用已解压的发行版，
全程不联网（详见 `docs/BUILD.md`）。

---

## 技术决策

| 决策 | 备选方案 | 为什么这么选 | 代价 |
| --- | --- | --- | --- |
| `localStorage` 而不是后端 + 数据库 | Supabase / SQLite / IndexedDB | 单人单机场景，零部署、零账号、零网络依赖；导出 JSON 就是备份 | 不能多端同步；容量约 5MB（够几千条投递） |
| 原生 JS 而不是 React/Vue | React + Vite | 一个页面级应用，用 `render()` 全量重绘逻辑更直白，无构建步骤可直接双击调试 | 复杂交互要手写状态同步 |
| Electron 而不是 Tauri | Tauri / PWA | 只依赖 Node 工具链即可出包，Windows 兼容性最稳；团队无需装 Rust | 安装包 ~116MB |
| 内置本地 HTTP 服务加载页面 | `file://` / 自定义协议 | `file://` 下 `localStorage` 与 fetch 行为不稳定，自定义协议又会让 `Origin` 变成非 http，AI 接口的 CORS 校验可能失败 | 需要处理端口占用（失败自动顺延 10 个端口） |
| 全量 `render()` 重绘 | 虚拟 DOM 局部更新 | 数据量小（百级记录），全量重绘代码最少、状态最不容易错 | 上千条记录时需要改成分页 |
| 阶段用数组 | 固定状态机字段 | 真实校招流程差异大，数组可任意增删 | 「当前进度」需要独立维护 |

---

## 已知限制

- **单机数据**：不提供账号与云同步，换设备请用「导出 / 导入 JSON」
- **未签名**：安装包无代码签名证书，SmartScreen 会提示一次
- **AI 需自备 Key**：需要 DeepSeek 账号与余额；未配置时其余功能完全可用
- **无移动端**：界面按桌面 1024px 以上优化，窄屏（≥560px）可用但不为主场景
- **示例数据**：首次打开预置 8 条 2027 届秋招样例，设置页可一键清空

---

## 路线图

- [ ] 投递截止时间提醒（本地通知）
- [ ] 面经 / 题库按企业归类，面试前自动带出
- [ ] 批量导入（从牛客、Boss 直聘导出的表格）
- [ ] 数据加密（本地 SQLCipher 或简单口令加密）
- [ ] macOS / Linux 构建

---

## 许可

[MIT](LICENSE) © 2026 Necik901

界面中的企业名称与薪资数据均为示例，不代表任何真实企业的招聘信息。
