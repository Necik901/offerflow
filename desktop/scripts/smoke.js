'use strict';

/* 桌面壳冒烟测试：
   启动 Electron（带远程调试端口）→ 连 CDP → 检查页面真正加载成功
   → 截图 → 退出。用于验证安装包里的页面不是白屏。

   用法: node scripts/smoke.js [输出截图路径]
*/

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const ELECTRON = process.env.SMOKE_EXE || path.join(ROOT, 'node_modules', 'electron', 'dist', 'electron.exe');
const RUN_APP_DIR = !process.env.SMOKE_EXE;
const PORT = 9333;
const SHOT = process.argv[2] || path.join(ROOT, 'release', 'smoke.png');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (typeof WebSocket === 'undefined') {
  console.error('需要 Node.js 22 及以上：本脚本用内置 WebSocket 连接 DevTools 协议');
  process.exit(1);
}


async function getTarget() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch('http://127.0.0.1:' + PORT + '/json/list');
      const list = await res.json();
      const page = list.find((t) => t.type === 'page' && /127\.0\.0\.1/.test(t.url));
      if (page && page.webSocketDebuggerUrl) return page;
    } catch (_) {
      /* 还未启动 */
    }
    await sleep(300);
  }
  throw new Error('未能连接到 Electron 页面');
}

async function waitFor(cdp, expression, timeout) {
  const deadline = Date.now() + (timeout || 15000);
  while (Date.now() < deadline) {
    const r = await cdp.send('Runtime.evaluate', { expression, returnByValue: true });
    if (r.result && r.result.value) return true;
    await sleep(250);
  }
  return false;
}

function connect(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const pending = new Map();
    let id = 0;

    ws.addEventListener('open', () => resolve({ send, close: () => ws.close() }));
    ws.addEventListener('error', (e) => reject(new Error('WebSocket 连接失败')));
    ws.addEventListener('message', (ev) => {
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch (_) {
        return;
      }
      if (msg.id && pending.has(msg.id)) {
        const { resolve: r, reject: j } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) j(new Error(msg.error.message));
        else r(msg.result);
      }
    });

    function send(method, params) {
      id += 1;
      ws.send(JSON.stringify({ id, method, params: params || {} }));
      return new Promise((r, j) => pending.set(id, { resolve: r, reject: j }));
    }
  });
}

(async () => {
  if (!fs.existsSync(ELECTRON)) {
    console.error('找不到 electron.exe，请先安装依赖');
    process.exit(1);
  }

  // 注意：某些宿主环境会注入 ELECTRON_RUN_AS_NODE / NODE_OPTIONS，
  // 会让 electron.exe 退化成纯 Node 进程，必须清掉再启动。
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  delete env.NODE_OPTIONS;

  const args = RUN_APP_DIR
    ? ['.', '--remote-debugging-port=' + PORT, '--disable-gpu']
    : ['--remote-debugging-port=' + PORT, '--disable-gpu'];

  const child = spawn(ELECTRON, args, {
    cwd: process.env.SMOKE_CWD || ROOT,
    stdio: 'ignore',
    env,
  });

  const report = [];
  const ok = (name, pass, extra) => report.push({ name, pass: !!pass, extra: extra || '' });
  let cdp = null;

  try {
    const target = await getTarget();
    cdp = await connect(target.webSocketDebuggerUrl);
    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');

    // 页面与脚本都加载完成、首屏渲染出统计卡后再断言，避免慢机器上的时序抖动
    const ready = await waitFor(
      cdp,
      "document.readyState === 'complete' && typeof AI === 'object' && document.querySelectorAll('.stat').length > 0",
      20000
    );
    ok('页面就绪（脚本与首屏渲染完成）', ready);

    const probe = `(() => {
      const out = {};
      out.title = document.title;
      out.url = location.href;
      out.stats = document.querySelectorAll('.stat').length;
      out.hasSidebar = !!document.querySelector('.sidebar .brand-mark');
      out.brandText = document.querySelector('.brand-mark') ? document.querySelector('.brand-mark').textContent : '';
      out.storageKeys = Object.keys(localStorage);
      out.records = (function(){ try { return JSON.parse(localStorage.getItem('offerflow.db.v1')).records.length; } catch(e){ return -1; } })();
      out.hasAI = typeof AI === 'object' && typeof AI.chat === 'function';
      out.navItems = document.querySelectorAll('.nav-item').length;
      out.bodyText = document.body.innerText.slice(0, 60).replace(/\\s+/g, ' ');
      return JSON.stringify(out);
    })()`;

    const res = await cdp.send('Runtime.evaluate', { expression: probe, returnByValue: true });
    const data = JSON.parse(res.result.value);

    ok('页面已加载（非白屏）', data.bodyText.length > 0, data.bodyText);
    ok('标题正确', data.title.indexOf('OfferFlow') >= 0, data.title);
    ok('通过本地服务加载', /^http:\/\/127\.0\.0\.1:47\d{3}\//.test(data.url), data.url);
    ok('品牌标记渲染', data.hasSidebar, data.brandText);
    ok('统计卡片 = 4', data.stats === 4, 'stats=' + data.stats);
    ok('导航项 = 5', data.navItems === 5, 'nav=' + data.navItems);
    ok('数据写入 localStorage', data.records > 0, 'records=' + data.records);
    ok('AI 模块就绪', data.hasAI);

    // 切到记录页，确认列表渲染
    await cdp.send('Runtime.evaluate', {
      expression: 'document.querySelector(\'.nav-item[data-view="records"]\').click()',
    });
    await sleep(500);
    const res2 = await cdp.send('Runtime.evaluate', {
      expression: 'document.querySelectorAll("#view-records .rec").length',
      returnByValue: true,
    });
    ok('投递列表渲染', res2.result.value > 0, 'cards=' + res2.result.value);

    // 截图
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.mkdirSync(path.dirname(SHOT), { recursive: true });
    fs.writeFileSync(SHOT, Buffer.from(shot.data, 'base64'));
    ok('截图已保存', fs.existsSync(SHOT), SHOT);
  } catch (e) {
    ok('执行异常', false, e.message);
  } finally {
    if (cdp) cdp.close();
    child.kill();
    await sleep(400);
  }

  const fails = report.filter((r) => !r.pass);
  for (const r of report) {
    console.log((r.pass ? 'PASS  ' : 'FAIL  ') + r.name + (r.extra ? '  [' + r.extra + ']' : ''));
  }
  console.log('----');
  console.log(report.length + ' 项检查，失败 ' + fails.length + ' 项');
  process.exit(fails.length ? 1 : 0);
})();
