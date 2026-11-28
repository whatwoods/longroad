// 把 docs/music-src/<名>.mp3 打成 public/music/<名>.js（容器不收音频文件，用 base64 脚本装载）
import fs from 'node:fs';
import path from 'node:path';
const name = process.argv[2] || 'coast';
const src = path.resolve('docs/music-src', `${name}.mp3`);
const out = path.resolve('public/music', `${name}.js`);
fs.writeFileSync(out, `window.__gtMusic=${JSON.stringify(fs.readFileSync(src).toString('base64'))};\n`);
console.log(out, fs.statSync(out).size);
