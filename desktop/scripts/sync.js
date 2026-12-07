'use strict';

/* 把上一层的网页文件同步到 desktop/app，供 Electron 打包进 asar。
   保持单一源文件：只维护 offerflow/*.html/css/js，不复制手改。 */

const fs = require('node:fs');
const path = require('node:path');

const SRC = path.join(__dirname, '..', '..');
const DST = path.join(__dirname, '..', 'app');
const FILES = ['index.html', 'styles.css', 'app.js', 'ai.js'];

fs.mkdirSync(DST, { recursive: true });

for (const f of FILES) {
  const from = path.join(SRC, f);
  const to = path.join(DST, f);
  if (!fs.existsSync(from)) {
    console.error('缺少源文件: ' + from);
    process.exit(1);
  }
  fs.copyFileSync(from, to);
  const kb = (fs.statSync(to).size / 1024).toFixed(1);
  console.log('  ' + f.padEnd(12) + kb + ' KB');
}

console.log('已同步 ' + FILES.length + ' 个文件到 desktop/app');
