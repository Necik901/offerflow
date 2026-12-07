# iOS 构建

## 前置条件

- macOS + **Xcode 16+**（iOS 15 部署目标，Swift Package Manager 需要 15+ 的 Xcode；CI 用 `macos-latest`）
- Node.js 22+
- 不需要 CocoaPods：Capacitor 8 的 iOS 平台已全部迁移到 SPM，`cap sync ios` 会重新生成
  `ios/App/CapApp-SPM/Package.swift`，依赖由 Xcode 自己拉取

## 目录结构

```
mobile/
├── capacitor.config.json          # 共享配置（appId / webDir / 插件）
├── www/                           # sync.js 从仓库根目录同步过来的 4 个网页文件（已 gitignore）
└── ios/
    ├── App.xcodeproj              # 壳工程（含共享 scheme App.xcscheme）
    ├── App/
    │   ├── AppDelegate.swift      # Capacitor 桥接
    │   ├── SceneDelegate.swift
    │   ├── Info.plist             # 显示名 OfferFlow、竖屏锁定、加密豁免声明
    │   ├── Assets.xcassets/       # AppIcon（1024，无 alpha）+ 启动图
    │   ├── public/                # cap copy 写入的网页资源（已 gitignore）
    │   └── CapApp-SPM/            # 插件依赖清单（自动生成）
    └── capacitor-cordova-ios-plugins/
```

## 构建

```bash
cd mobile
npm ci
node scripts/sync.js        # 根目录网页文件 → mobile/www
npx cap sync ios            # www → ios/App/App/public，同时刷新插件清单与配置
```

### 1) 真机包（未签名，arm64）

```bash
cd ios/App
xcodebuild -project App.xcodeproj -scheme App \
  -configuration Release -sdk iphoneos -arch arm64 \
  -derivedDataPath build \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" \
  build

rm -rf out && mkdir -p out/Payload
cp -R build/Build/Products/Release-iphoneos/App.app out/Payload/
(cd out && zip -qry ../OfferFlow-1.2.0-ios-arm64-unsigned.ipa Payload)
```

### 2) 模拟器包

```bash
xcodebuild -project App.xcodeproj -scheme App \
  -configuration Release -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath build \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" \
  build

ditto -c -k --sequesterRsrc --keepParent \
  build/Build/Products/Release-iphonesimulator/App.app \
  ../OfferFlow-1.2.0-ios-simulator.zip
```

模拟器包安装：

```bash
xcrun simctl install booted path/to/OfferFlow.app
xcrun simctl launch booted com.offerflow.app
```

## 签名与安装

iOS 不像安卓可以随便装自签名包，**没有 Apple 开发者账号就拿不到可直装的签名**。三条可行路线：

| 方式 | 成本 | 有效期 | 说明 |
| --- | --- | --- | --- |
| Xcode 免费 Apple ID 自签 | 免费 | 7 天 | 连上 iPhone，Signing & Capabilities 选自己账号，Run 即可；到期重签，数据保留 |
| AltStore / Sideloadly 重签 | 免费 | 7 天 | 手机端或电脑端给 `.ipa` 重签后安装，适合不想每次连数据线 |
| Apple Developer Program | 99 美元/年 | 1 年 | 可做 TestFlight / App Store，也能签发长期有效的企业内部分发 |

重签只需要 bundle id `com.offerflow.app` 与一个 provisioning profile；`.ipa` 里的 `Payload/App.app`
结构与正常打包一致，AltStore / Sideloadly 都能直接吃。

## 关键配置

**`server.iosScheme` 必须是 `https`**

Capacitor 默认用 `capacitor://localhost` 作为页面来源，而 DeepSeek 的 CORS 只放行
`https://localhost` 与 `https://necik901.github.io`。改成 `https` 后 WKWebView 的 origin 变成
`https://localhost`，与安卓版一致，AI 请求才不会在预检阶段被拒。

```jsonc
"server": {
  "androidScheme": "https",
  "iosScheme": "https",     // ← 关键
  "hostname": "localhost"
}
```

**图标不能带 alpha**

App Store 与 Xcode 都会拒绝含透明通道的 1024 图标。`mobile/scripts/make-icons.py` 生成的是
RGB 模式、铺满画布的版本（系统自己切圆角），与安卓的自适应图标同源。

**竖屏锁定**

`Info.plist` 里 `UISupportedInterfaceOrientations` 只留 `Portrait`（iPad 的 `~ipad` 键仍保留四方向）。
手机端布局是按竖屏调的，横屏没有额外收益。

**共享 scheme**

`cap add ios` 生成的工程默认没有共享 scheme，`xcodebuild -scheme App` 在干净克隆上会报
`does not contain a scheme named "App"`。仓库里补了
`ios/App/App.xcodeproj/xcshareddata/xcschemes/App.xcscheme`，CI 与本地都能直接按 scheme 构建。

## 与安卓版的差异

| 项目 | Android | iOS |
| --- | --- | --- |
| 容器 | Capacitor WebView | WKWebView |
| 页面来源 | `https://localhost` | `https://localhost`（显式设 `iosScheme`） |
| 返回操作 | 系统返回键（逐层退出） | 无系统返回键，靠页面内导航与左滑手势 |
| 最低版本 | 7.0（API 24） | 15.0 |
| 安装方式 | 直接装 APK | 必须签名，见上表 |
| 数据目录 | 应用私有存储 | `Library/` 下的 WKWebView 存储 |

数据同样与其它端不互通，迁移走「设置 → 导出 JSON」。

## CI

`.github/workflows/build-ios.yml`：`macos-latest` → `npm ci` → `cap sync ios` → 两次 `xcodebuild`
（device / simulator）→ 打包 `.ipa` 与 `.zip` → 上传 artifact；`v*` tag 时 `gh release upload --clobber`。

## 常见问题

**`No signing certificate "iOS Development" found`**

构建时带了签名但机器没有证书。自签请用 Xcode 图形界面 Run；命令行构建加
`CODE_SIGNING_ALLOWED=NO`（上面命令已包含）。

**`Could not resolve packages` / SPM 卡住**

首次解析 `CapApp-SPM/Package.swift` 需要访问 GitHub。公司网络下可清代理后重试，或在 Xcode 里
File → Packages → Reset Package Caches。

**真机上打开白屏**

先用 Safari 的「开发 → 你的 iPhone → OfferFlow」看控制台。最常见原因是 `cap sync` 没跑，
`ios/App/App/public` 里还是空目录。
