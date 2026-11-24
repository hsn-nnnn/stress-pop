// 把 audio/slime/*.wav 转成 base64 内联进 js/slime-samples.js
// 为什么要内联：双击 index.html（file://）打开时，fetch 读本地文件会被浏览器按 CORS 拦掉，
// 外链 wav 永远加载不到，起泡胶只能退回合成音，听起来就跟气球一样。
// 换过样本后重跑：node tools/build-slime-b64.js
const fs = require('fs'), path = require('path');

const dir = path.join(__dirname, '..', 'audio', 'slime');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.wav')).sort();
const list = files.map(f => fs.readFileSync(path.join(dir, f)).toString('base64'));

const out =
  '// 起泡胶实录样本（audio/slime/*.wav 的 base64 内联，由 tools/build-slime-b64.js 生成，别手改）\n' +
  '// 内联的原因：file:// 打开时 fetch 本地文件会被 CORS 拦，外链 wav 加载不到就只能退合成音\n' +
  'window.SLIME_SAMPLES = [\n' + list.map(s => '  "' + s + '"').join(',\n') + '\n];\n';

fs.writeFileSync(path.join(__dirname, '..', 'js', 'slime-samples.js'), out);
console.log(files.length + ' 段, ' + Math.round(out.length / 1024) + ' KB');
