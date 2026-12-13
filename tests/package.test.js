'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Script } = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const bundle = require('../tools/package.cjs');
const { fighters, stages } = require('../src/roster');

test('单文件发行版内嵌全部图片、脚本和样式，脚本能够编译', () => {
  const html = bundle();
  assert.doesNotMatch(html, /<script[^>]* src=|rel="stylesheet"|(?:url\(|src=")(?:\.\.\/)?assets\//);
  const start = html.indexOf('<script>') + 8;
  const script = html.slice(start, html.lastIndexOf('</script>'));
  assert.doesNotThrow(() => new Script(script));
  const encoded = script.slice(script.indexOf('const embedded = ')+17, script.indexOf(';\ndocument.documentElement'));
  const images = JSON.parse(encoded);
  const required = [...fighters.flatMap(f=>[f.id,f.id+'-art',f.id+'-action',f.signature]),...stages.map(s=>s.id),'magic0','magic1','magic2','fire'];
  required.push('garden-ridge','garden-bough');
  for(const id of ['qwen','claude']) for(const part of ['flow','strike','leap','cast','spirit']) required.push(id+'-'+part);
  for (const id of required) {
    const asset = fs.readFileSync(path.join(__dirname,'..','assets',id+'.webp'));
    assert.ok(asset.equals(Buffer.from(images[id].split(',')[1],'base64')),id);
  }
});
