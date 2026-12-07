# 架构与实现

## 1. 总体结构

```
┌─────────────────────────────────────────────┐
│  Electron 主进程 (desktop/main.js)           │
│  ├─ 127.0.0.1:47831 静态服务 → ../app/*.js   │
│  ├─ BrowserWindow（同源 http://127.0.0.1）    │
│  └─ 窗口状态记忆 / 单实例锁 / 外链拦截         │
└───────────────────┬─────────────────────────┘
                    │ 加载
┌───────────────────▼─────────────────────────┐
│  渲染进程（就是网页版）                        │
│  index.html  → styles.css                    │
│  app.js      → 状态 + 渲染 + 交互              │
│  ai.js       → DeepSeek 请求层                │
│  localStorage: offerflow.db.v1               │
└─────────────────────────────────────────────┘
```

网页版与桌面版是**同一套文件**。桌面壳通过 `desktop/scripts/sync.js` 把根目录的
`index.html / styles.css / app.js / ai.js` 复制进 `desktop/app/`，再由 electron-builder
打进 asar。只维护一份源码，不做两套。

## 2. 状态与渲染

`app.js` 是单文件状态容器：

```js
const state = {
  records: [],       // 投递记录
  settings: {},      // 接口配置
  view: 'overview',  // 当前页
  q: '',             // 搜索词
  filter: 'all',     // 状态筛选
  city: 'all',       // 城市筛选
  sort: 'updated',   // 排序方式
  drawerId: null,    // 打开的详情
  chat: [],          // 对话消息
  compareIds: [],    // 对比选中的记录
};
```

渲染是**全量重绘**：

```
用户操作 → mutate(state) → save() → render()
                                    ├─ renderOverview()
                                    ├─ renderRecords()
                                    ├─ renderCompare()
                                    ├─ renderAssistant()
                                    └─ renderSettings()
```

数据量在百级，全量 `innerHTML` 重绘的代码量和出错率都远低于手写 DOM diff。
超过千条时应改为按视图分页 + 局部更新。

**局部更新**：抽屉的 AI 输出、Toast、弹窗不参与全量重绘，单独维护 DOM，
避免重绘打断流式输出。

## 3. 事件模型

统一用事件委托，避免重绘后重新绑定：

```html
<button data-act="del" data-id="r_xxx">删除</button>
```

```js
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  handleAct(el.dataset.act, el);
});
```

`handleAct` 是一个大 `switch`，每个分支只管一件事：取参数 → 改 state →
`save()` → `render()` → `toast()`。输入类事件（`input` / `change`）同样走委托，
按 `data-field` 落到 `state.drawerId` 对应的记录上。

## 4. 关键派生逻辑

| 函数 | 作用 | 说明 |
| --- | --- | --- |
| `sortedStages(rec)` | 阶段按日期时间排序 | 无日期的排在最后 |
| `activeStage(rec)` | 当前待进行的阶段 | `result === '待进行'` 的第一条 |
| `latestStage(rec)` | 最近一次已完成的阶段 | 用于卡片「最近：一面 12/10 线上·通过」 |
| `countdown(dateStr)` | 距今天数 → 文案与配色 | `明天 / 今天 / 还有 N 天 / 已过 N 天` |
| `stats()` | 概览统计 | 投递数、进行中、面试场次、Offer、转化率 |
| `upcomingStages()` | 未来安排 | 汇总所有未完成阶段并按时间升序 |
| `filteredRecords()` | 列表数据源 | 依次应用状态、城市、搜索词、排序 |

## 5. 视觉体系

所有颜色、圆角、阴影都是 `:root` 里的 CSS 变量（设计令牌）：

```css
:root {
  --accent: #2b57f0;      /* 主色 */
  --ink: #101828;         /* 主文字 */
  --ink-2: #475467;       /* 次级文字 */
  --muted: #667085;       /* 说明文字 */
  --line: #eaecf0;        /* 描边 */
  --surface: #ffffff;
  --radius: 14px;
}
```

状态配色集中在 `STATUS_COLORS`，进度徽章、堆叠分布条、图例共用同一份映射，
保证「同一个状态在任何位置颜色一致」。

布局约束：

- 侧边栏 220px 固定；内容区最大宽度铺满，最小 1024px
- ≤ 560px 时侧边栏折叠为顶部图标栏（媒体查询）
- 卡片统一 1px 描边 + 极弱阴影，hover 才上浮 1px，避免静态页面显得噪

## 6. AI 层（ai.js）

```js
AI.chat(messages, { stream, json, temperature, onDelta, maxTokens })
```

统一入口做四件事：拼 body、带 `Authorization`、错误按状态码映射、流式解析 SSE。

| 导出 | 模式 | 用途 |
| --- | --- | --- |
| `parseJD(text)` | JSON 模式 | JD → 结构化字段（企业/岗位/薪资/地点/流程节点） |
| `analyzeJob(text, rec, onDelta)` | 流式 | 抽屉内 JD 要点速览 |
| `prep(rec, jd, onDelta)` | 流式 | 面试准备摘要 |
| `compare(records, onDelta)` | 流式 | 多岗对比摘要 |
| `chat(msgs, {stream})` | 流式 | 智能助手对话 |
| `dataContext()` | — | 把全部记录序列化成 JSON 上下文 |

错误码：`NO_KEY` / `NETWORK` / `AUTH`(401) / `BALANCE`(402) / `RATE`(429) /
`HTTP` / `PARSE`（JSON 解析失败）。UI 按 code 给出中文提示，而不是抛原始报文。

`safeJson()` 会剥掉 ```` ```json ```` 包裹、截取首个 `{` 到最后一个 `}`，
用于兼容模型偶尔多吐解释文字的情况。

## 7. 桌面壳（desktop/main.js）

**为什么要起本地服务**：`file://` 下 Chromium 的 `localStorage` 与 `fetch` 行为不稳定，
自定义协议的 `Origin` 又会让 DeepSeek 的 CORS 校验走不通。起一个监听 `127.0.0.1`
的静态服务后，页面拿到的就是标准 http 同源环境，浏览器里验证过的行为可以原样复用。

```js
const BASE_PORT = 47831;   // 固定端口，保证 localStorage 来源稳定
const PORT_TRIES = 10;     // 被占用则顺延，最坏情况换来源（只影响已有数据可见性）
```

**安全设置**：

```js
webPreferences: {
  contextIsolation: true,
  nodeIntegration: false,
  spellcheck: false,
}
```

- 渲染进程没有任何 Node 能力，页面脚本无法碰文件系统
- `setWindowOpenHandler` 与 `will-navigate`：所有站外链接交给系统浏览器
- 静态服务做了路径穿越校验（`file.startsWith(WEB_DIR)`）

**窗口状态**：`userData/window-state.json` 存 `{x, y, width, height, maximized}`，
`close` 时写入，启动时读取；`requestSingleInstanceLock()` 保证只有一个实例，
第二次启动会把已有窗口拉到前台。

## 8. 测试策略

没有引入测试框架，全部用「真实浏览器 + 断言脚本」完成，理由是这个项目 90% 的
风险在渲染与交互，而不是纯函数。

| 层次 | 手段 | 覆盖 |
| --- | --- | --- |
| 交互回归 | 无头 Chrome 注入脚本，`document.querySelector` 点击 + 断言 | 新增/编辑/删除、阶段增删改、筛选、对比、持久化、快捷键 |
| 视觉 | 无头 Chrome 定宽截图 + 人工核查 | 四套视图在 1440px 与 560px 下的对齐、留白、溢出 |
| 桌面端 | `scripts/smoke.js` 用 CDP 连真实窗口 | 加载来源、渲染结果、localStorage 写入、AI 模块就绪 |
| 安装包 | `/S` 静默安装 → 启动 → 卸载 | 文件落位、快捷方式、卸载残留 |

`scripts/smoke.js` 值得单独说：它用 Node 内置的 `WebSocket` 直连
`--remote-debugging-port`，发 `Runtime.evaluate` 与 `Page.captureScreenshot`，
因此开发态 exe、打包目录 exe、已安装 exe、便携版 exe 都能用同一个脚本验证。
