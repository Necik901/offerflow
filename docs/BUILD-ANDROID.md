# 构建 Android 版

安卓版与网页版**共用同一份前端代码**：`mobile/scripts/sync.js` 把仓库根目录的
`index.html` / `styles.css` / `app.js` / `ai.js` 同步到 `mobile/www`，
再由 Capacitor 拷进 Android 工程的 assets，最后由 WebView 加载。

```
仓库根目录                          mobile/
├── index.html   ─┐                ├── capacitor.config.json
├── styles.css    ├─ sync.js ────► ├── www/            （同步产物，已忽略）
├── app.js        │                └── android/        （原生工程，提交）
└── ai.js        ─┘                     └── app/src/main/assets/public/
```

所以改界面只需要改根目录那几个文件，然后重新 `npm run build`。

---

## 1. 环境

| 组件 | 版本 | 说明 |
| --- | --- | --- |
| Node.js | 22+ | Capacitor 8 的 CLI 要求 22；24 亦可 |
| JDK | 21 | Android Gradle Plugin 需要 17 以上，实测 21 通过 |
| Android SDK | Platform 36 + Build-Tools 36.0.0 | `compileSdk = 36`，见 `android/variables.gradle` |
| Gradle | 8.14.3 | 由 `gradlew` 自动下载 |

装 Android Studio 会一次带齐 SDK 与 JDK；也可以只装命令行工具：

```bash
# 便携安装示例（Windows，无需管理员权限）
# 1) JDK 21
curl -L -o jdk21.zip "https://api.adoptium.net/v3/binary/latest/21/ga/windows/x64/jdk/hotspot/normal/eclipse"
unzip jdk21.zip

# 2) Android cmdline-tools
curl -L -o cmdline-tools.zip "https://dl.google.com/android/repository/commandlinetools-win-13114758_latest.zip"
unzip cmdline-tools.zip     # 目录需整理为 sdk/cmdline-tools/latest/

# 3) 接受许可并安装组件
export JAVA_HOME=/path/to/jdk
export ANDROID_HOME=/path/to/sdk
yes | $ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager --licenses
$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager \
  "platform-tools" "platforms;android-36" "build-tools;36.0.0"
```

`android/local.properties` 写 SDK 位置（该文件已忽略）：

```properties
sdk.dir=C:\\path\\to\\sdk
```

---

## 2. 构建

```bash
cd mobile
npm install
npm run build          # 同步网页文件 + cap sync android
cd android
./gradlew assembleRelease      # Windows: gradlew.bat assembleRelease
```

产物：`mobile/android/app/build/outputs/apk/release/app-release.apk`

直接安装到手机：

```bash
adb install -r app/build/outputs/apk/release/app-release.apk
```

也可以 `npm run apk` 一条命令跑完（内部做的事完全一样）。

---

## 3. 签名

`app/build.gradle` 会读取 `mobile/keystore.properties`：

- **文件存在** → 用其中的密钥签名（正式包，可覆盖安装升级）
- **文件不存在** → 退回 debug 签名，仍可安装，但不适合分发

自己生成一套密钥：

```bash
cd mobile
mkdir -p keystore
keytool -genkeypair -v -keystore keystore/offerflow.jks -alias offerflow \
  -keyalg RSA -keysize 2048 -validity 10950 \
  -dname "CN=OfferFlow, O=OfferFlow, C=CN"

cp keystore.properties.example keystore.properties
# 编辑 keystore.properties 填入密码
```

`mobile/keystore/` 与 `keystore.properties` 都在 `.gitignore` 里，不会误提交。

> 升级已安装的 App 必须用**同一份密钥**签名；换密钥需要先卸载旧版本。

---

## 4. 图标与启动图

`mobile/scripts/make-icons.py` 依据 `desktop/build/icon.png` 生成所有密度的
launcher 图标（方形 / 圆形 / 自适应前景）与启动图，比例与桌面版图标一致：

```bash
cd mobile
python scripts/make-icons.py    # 需要 Pillow
```

改完图标重新 `assembleRelease` 即可。

---

## 5. 调试

**看内嵌网页的控制台**：USB 连接手机、开启 USB 调试，电脑 Chrome 打开
`chrome://inspect`，找到 `WebView in com.offerflow.app` 直接调试。

**临时打开 WebView 调试开关**：`capacitor.config.json` 里把
`android.webContentsDebuggingEnabled` 设为 `true`（release 包里默认关闭）。

**看原生日志**：

```bash
adb logcat | grep -i "capacitor\|chromium\|offerflow"
```

**验证签名与包信息**：

```bash
$ANDROID_HOME/build-tools/36.0.0/apksigner verify --print-certs app-release.apk
$ANDROID_HOME/build-tools/36.0.0/aapt2 dump badging app-release.apk | head -5
```

---

## 6. 国内网络常见问题

### Gradle 发行包下载失败

现象：`Could not connect to server` / `Connection reset`，卡在
`gradle-8.14.3-all.zip`。

`gradlew` 会从 `services.gradle.org` 下载，国内常被墙。可以从镜像手动预置到缓存目录：

```bash
# 找出缓存哈希目录
ls ~/.gradle/wrapper/dists/gradle-8.14.3-all/

cd ~/.gradle/wrapper/dists/gradle-8.14.3-all/<hash>
curl -L -o gradle-8.14.3-all.zip \
  https://mirrors.cloud.tencent.com/gradle/gradle-8.14.3-all.zip
unzip -o gradle-8.14.3-all.zip
rm -f gradle-8.14.3-all.zip.part
touch gradle-8.14.3-all.zip.ok      # 标记完成，wrapper 不再下载
```

### 依赖下载慢

`google()` / `mavenCentral()` 偶尔慢，可以在 `~/.gradle/init.gradle` 里加阿里云镜像
（只影响本机，不改仓库）：

```groovy
allprojects {
    repositories {
        maven { url 'https://maven.aliyun.com/repository/google' }
        maven { url 'https://maven.aliyun.com/repository/public' }
        google()
        mavenCentral()
    }
}
```

---

## 7. 与网页版 / 桌面版的关系

| | 网页版（GitHub Pages） | 桌面版（Electron） | 安卓版（Capacitor） |
| --- | --- | --- | --- |
| 前端代码 | 仓库根目录 | 同步到 `desktop/app` | 同步到 `mobile/www` |
| 数据存储 | 浏览器 localStorage | `%APPDATA%\OfferFlow` | 应用私有 WebView 存储 |
| AI 请求 | 浏览器直连 | 主进程内置服务直连 | WebView 直连（CORS 已放行） |
| 返回键 | 浏览器后退 | — | 拦截：先关弹窗/抽屉，再回概览，最后退出 |

三端数据互不自动同步，跨端迁移用「设置 → 导出 JSON / 导入备份」。
