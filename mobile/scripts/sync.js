'use strict';

/* 把仓库根目录的网页文件同步到 mobile/www，再由 cap sync 拷进 Android 工程。
   与 desktop/scripts/sync.js 保持一致：只维护根目录那几份源文件。 */

const fs = require('node:fs');
const path = require('node:path');

const SRC = path.join(__dirname, '..', '..');
const DST = path.join(__dirname, '..', 'www');
const FILES = ['index.html', 'styles.css', 'app.js', 'ai.js'];

fs.rmSync(DST, { recursive: true, force: true });
fs.mkdirSync(DST, { recursive: true });

for (const f of FILES) {
  const from = path.join(SRC, f);
  if (!fs.existsSync(from)) {
    console.error('缺少源文件: ' + from);
    process.exit(1);
  }
  fs.copyFileSync(from, path.join(DST, f));
  console.log('  ' + f.padEnd(12) + (fs.statSync(from).size / 1024).toFixed(1) + ' KB');
}

console.log('已同步 ' + FILES.length + ' 个文件到 mobile/www');
