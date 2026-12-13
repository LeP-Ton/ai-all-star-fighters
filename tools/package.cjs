'use strict';

// 保留可分文件开发的入口，另外生成可以单独复制的离线文件。
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname,'..');
const read = file => fs.readFileSync(path.join(root,file),'utf8');
const url = file => {
  const type = file.endsWith('.svg') ? 'svg+xml' : 'webp';
  return 'data:image/'+type+';base64,'+fs.readFileSync(path.join(root,'assets',file)).toString('base64');
};
function bundle() {
  const embedded = {};
  for (const file of fs.readdirSync(path.join(root,'assets')).sort()) {
    if (file.endsWith('.webp')) embedded[file.slice(0,-5)] = url(file);
  }
  const scripts = [];
  const css = read('src/style.css').replace('url(../assets/sky.webp)','var(--night-sky)');
  const html = read('index.html')
    .replace(/<link rel="preload".*?>/g,'')
    .replace(/<link rel="stylesheet".*?>/,() => '<style>'+css+'</style>')
    .replaceAll('assets/star.svg',url('star.svg'))
    .replace(/ src="assets\/[^"]*\.webp"/g,'')
    .replace(/<script defer src="([^"]+)"><\/script>/g,(_,file) => {
      scripts.push(read(file.split('?')[0]));
      return '';
    });
  const code = scripts.join('\n').replace('img.src = `assets/${id}.webp`;','img.src = embedded[id];');
  if (!code.includes('img.src = embedded[id]') || !embedded.sky) throw Error('资源入口已变更，请更新打包逻辑。');
  const inline = `'use strict';\nconst embedded = ${JSON.stringify(embedded)};\n` +
    'document.documentElement.style.setProperty("--night-sky","url("+embedded.sky+")");\n' + code;
  return html.replace('</body>',() => '<script>'+inline+'</script>\n</body>');
}
if (require.main === module) {
  const output = path.join(root,'发行版','AI全明星格斗.html');
  fs.mkdirSync(path.dirname(output),{recursive:true});
  fs.writeFileSync(output,bundle());
  console.log('已生成 '+output);
}
module.exports = bundle;
