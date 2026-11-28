// 使用项目构建所需的 Node 自带 Acorn，逐个解析发行脚本。
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('internal/deps/acorn/acorn/dist/acorn');
const root = process.argv[2];
let files = 0;
function audit(dir) {
  for (const file of fs.readdirSync(dir, {withFileTypes:true})) {
    const name = path.join(dir, file.name);
    if (file.isDirectory()) { audit(name); continue; }
    if (!file.name.endsWith('.js')) continue;
    const source = fs.readFileSync(name, 'utf8');
    try {
      parse(source, { ecmaVersion:2017, sourceType:'script' });
      if (/\b(?:Worker|SharedWorker|WebAssembly|OffscreenCanvas)\b|\(\?<[=!]/.test(source))
        throw Error('包含禁用的 API 或 lookbehind 表达式');
    } catch (error) {
      throw Error(name + ' — ' + error.message);
    }
    files++;
  }
}
audit(root);
console.log(files + ' 个普通脚本通过 ES2017 解析与 API 扫描');
