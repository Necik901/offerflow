# macOS 打包

## 前置条件

- macOS 11+（Apple Silicon 或 Intel 均可）
- Node.js 22+
- **必须在 macOS 上打包**：`dmg` 依赖 `hdiutil`，`.app` 的签名/公证依赖 `codesign` 与 `notarytool`，
  Windows / Linux 上无法产出可用的 macOS 包。仓库里 `.github/workflows/build-macos.yml`
  就是用 GitHub 的 `macos-latest` 跑这一套。

不需要安装 Xcode，只有命令行工具即可（`xcode-select --install`）。

## 出安装包

```bash
cd desktop
npm install
CSC_IDENTITY_AUTO_DISCOVERY=false npm run dist:mac
```

产物在 `desktop/release/`：

| 文件 | 架构 | 说明 |
| --- | --- | --- |
| `OfferFlow-1.2.0-mac-arm64.dmg` | Apple Silicon | M1 / M2 / M3 / M4 |
| `OfferFlow-1.2.0-mac-x64.dmg` | Intel | 老款 Mac |
| `OfferFlow-1.2.0-mac-arm64.zip` | Apple Silicon | 解压即得 `OfferFlow.app`，不走 dmg 挂载 |
| `OfferFlow-1.2.0-mac-x64.zip` | Intel | 同上 |

两个架构分开出、没有做 universal 包：体积小一半（各自约 100 MB），用户也不需要自己判断该拖哪个。

只要目录、不要安装包：`npx electron-builder --mac --dir`。

## 为什么是未签名包

`package.json` 里 `mac.identity` 设为 `null`，配合 `CSC_IDENTITY_AUTO_DISCOVERY=false`
跳过签名探测。真实分发需要 Apple Developer Program（99 美元/年）：

```jsonc
"mac": {
  "identity": "Developer ID Application: Your Name (TEAMID)",
  "hardenedRuntime": true,
  "entitlements": "build/entitlements.mac.plist"
}
```

再做公证 `xcrun notarytool submit ... --wait` 并 `xcrun stapler staple`，才能双击无提示打开。

### 用户侧的绕过办法

未签名 + 未公证的包，第一次打开会被 Gatekeeper 拦住，提示「无法打开，因为无法验证开发者」或
「已损坏，无法打开」。两种解法：

1. 在 `OfferFlow.app` 上**右键 → 打开 → 仍要打开**（一次即可，之后正常双击）
2. 命令行去掉隔离标记：

```bash
xattr -dr com.apple.quarantine /Applications/OfferFlow.app
```

> 提示「已损坏」时几乎都是隔离标记导致的，不是文件真损坏，上面的命令能解决。

## 图标

```bash
cd desktop
python scripts/make-icon.py      # 需要 Pillow
```

一次生成：

- `build/icon.ico` — Windows（多尺寸 16–256）
- `build/icon.png` — 512，网页/favicon 用
- `build/icon-1024.png` — 1024，macOS 版式
- `build/icon.icns` — macOS 图标集（ic11/ic12/ic07/ic13/ic08/ic14/ic09/ic10）

macOS 图标与 Windows 的版式不同：Apple 要求四周留白（内容区约 80%），Finder 与 Dock 自己会切圆角加阴影。
脚本里把 1024 画布的每边留 100px，再用 ICNS 容器封装 32/64/128/256/512/1024 六档 PNG。

## 与 Windows 版的差异

主进程同一份 `main.js`，只按平台分支了几处：

| 行为 | Windows | macOS |
| --- | --- | --- |
| 菜单栏 | 文件 / 编辑 / 视图 / 帮助 | 应用菜单（关于、隐藏、退出）+ 文件 / 编辑 / 视图 |
| 「编辑」菜单 | 有（角色项） | **必需**，否则 `Cmd+C` / `Cmd+V` 在输入框里完全没反应 |
| 关闭最后一个窗口 | 退出应用 | 保留在 Dock，点图标重新开窗 |
| 退出方式 | 菜单「退出」/ 关窗 | `Cmd+Q` / 应用菜单「退出」 |
| 开发者工具 | `F12`、`Ctrl+Shift+I` | `Cmd+Opt+I`（另外两个也仍然受理） |
| 窗口图标 | `.ico` | `.icns`（Dock 图标实际来自 app bundle） |

数据目录随平台走 `app.getPath('userData')`：macOS 是
`~/Library/Application Support/OfferFlow`，与 Windows 的 `%APPDATA%\OfferFlow` 互不相通，
迁移用「设置 → 导出 JSON」。

## CI

`.github/workflows/build-macos.yml`：`macos-latest` 上 `npm ci` → `npm run dist:mac` →
上传 artifact；`v*` tag 时用 `gh release upload --clobber` 把 dmg/zip 塞进同名 Release。
Windows 与 iOS 各有独立 workflow，三个平台并行跑、互不阻塞。

## 常见问题

**`hdiutil: create failed - Resource busy`**

上一次 dmg 没卸载干净：`hdiutil detach /Volumes/OfferFlow*` 后重试。

**`npm run dist:mac` 报 `Cannot find module 'electron'`**

`npm install` 被跳过或 `node_modules` 是 Windows 上同步过来的（含 `electron.exe`）。
删掉重装：`rm -rf node_modules package-lock.json && npm install`。

**打出来的 app 打开是空白页**

主进程内置了一个 `127.0.0.1:47831` 的静态服务，端口被占用时会顺延到 47832…47840。
换了端口等于换了来源，旧 `localStorage` 数据在新端口看不到（数据没丢）。用活动监视器杀掉占用端口的进程即可回到原端口。
