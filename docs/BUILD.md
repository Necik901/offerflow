# 打包与发布

## 前置条件

- Windows 10 / 11 x64
- Node.js 22+（`scripts/smoke.js` 依赖内置的 `WebSocket`；开发时使用 22.23）
- Python 3 + Pillow（仅重新生成图标时需要）

## 首次准备

```bash
cd desktop
npm install
```

`npm install` 会下载 Electron 二进制（约 250MB）。国内网络较慢时可指定镜像：

```bash
export ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"
npm install --registry=https://registry.npmmirror.com
```

## 开发调试

```bash
npm start
```

等价于 `node scripts/sync.js && electron .`：先把网页文件同步到 `desktop/app/`，
再启动桌面窗口。改了根目录的 `index.html / styles.css / app.js / ai.js` 后，
重新执行 `npm start`（或窗口内 `Ctrl+R`）即可生效。

## 生成图标

```bash
python scripts/make-icon.py
```

输出 `build/icon.ico`（16/24/32/48/64/128/256 多尺寸）、`build/icon.png`，
以及 `preview-*.png` 供核对小尺寸可读性。

## 出安装包

```bash
npm run dist
```

产物在 `desktop/release/`：

| 文件 | 类型 | 说明 |
| --- | --- | --- |
| `OfferFlow-Setup-1.1.0.exe` | NSIS 安装版 | per-user 安装到 `%LOCALAPPDATA%\Programs\OfferFlow`，不需要管理员权限，可自选目录，创建桌面与开始菜单快捷方式 |
| `OfferFlow-Portable-1.1.0.exe` | 便携版 | 单文件，双击自解压到临时目录运行 |
| `win-unpacked/` | 免打包目录 | 调试用，可直接运行其中的 `OfferFlow.exe` |

只想要目录、不想出安装包：`npm run dist:dir`。

## 验证

```bash
# 开发态
node scripts/smoke.js

# 打包目录
SMOKE_EXE="$PWD/release/win-unpacked/OfferFlow.exe" \
SMOKE_CWD="$PWD/release/win-unpacked" node scripts/smoke.js

# 便携版
SMOKE_EXE="$PWD/release/OfferFlow-Portable-1.1.0.exe" node scripts/smoke.js
```

脚本会打印 10 项断言结果并输出截图，退出码非 0 表示有失败。

安装包往返测试（PowerShell）：

```powershell
Start-Process .\release\OfferFlow-Setup-1.1.0.exe -ArgumentList "/S" -Wait
Get-Item "$env:LOCALAPPDATA\Programs\OfferFlow\OfferFlow.exe"
& "$env:LOCALAPPDATA\Programs\OfferFlow\Uninstall OfferFlow.exe" /S
```

## 环境变量

| 变量 | 作用 |
| --- | --- |
| `ELECTRON_MIRROR` | Electron 二进制镜像 |
| `ELECTRON_BUILDER_BINARIES_MIRROR` | electron-builder 依赖（nsis、7zip 等）镜像，国内建议 `https://npmmirror.com/mirrors/electron-builder-binaries/` |
| `CSC_IDENTITY_AUTO_DISCOVERY=false` | 跳过代码签名探测（没有证书时避免报错） |

## 常见问题

**`TypeError: Cannot read properties of undefined (reading 'requestSingleInstanceLock')`**

`electron` 被当成了普通 npm 包。原因是环境里存在 `ELECTRON_RUN_AS_NODE=1`
（常见于在 IDE / 其他 Electron 应用的终端里启动），此时 `electron.exe` 会退化成纯 Node。
清掉再启动：

```bash
env -u ELECTRON_RUN_AS_NODE -u NODE_OPTIONS ./node_modules/.bin/electron .
```

**打包时 `Response code 502 (Bad Gateway)` / 卡在下载 Electron**

`electron-builder` 会绕过 `node_modules` 再下一份 Electron 压缩包（`electron-v<ver>-win32-x64.zip`），
镜像抽风时这一步就会 502。既然 `npm install` 已经把 Electron 解压好了，直接让它用现成的：

```bash
env -u ELECTRON_RUN_AS_NODE -u NODE_OPTIONS CSC_IDENTITY_AUTO_DISCOVERY=false \
  ./node_modules/.bin/electron-builder --win --config.electronDist=node_modules/electron/dist
```

日志里出现 `using custom unpacked Electron distribution` 就说明生效，全程不再联网。

**SmartScreen 提示「Windows 已保护你的电脑」**

安装包没有代码签名证书。自用点「更多信息 → 仍要运行」；
对外分发需要购买 OV/EV 证书，并在 `package.json` 的 `build.win` 中配置
`certificateFile` / `certificatePassword`（或用 CI 的密钥签名）。

**打包后页面空白**

先确认 `desktop/app/` 里有 4 个文件（`npm run sync` 是否成功），
再确认内置端口没被占用。可以直接 `npm start` 看主进程控制台报错。

**端口 47831 被占用**

服务会顺延到 47832…47840。注意：换了端口等于换了来源，
之前那批 `localStorage` 数据在新端口下看不到（数据没丢，换回原端口即可见）。
