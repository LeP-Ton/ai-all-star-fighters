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
  const encoded = script.slice(script.indexOf('const embedded = ')+17, script.indexOf(';\n',script.indexOf('const embedded = ')));
  const images = JSON.parse(encoded);
  const required=[...fighters.map(f=>f.id+'-art'),...stages.map(s=>s.id),'faces','impacts','fire','spells-set',
    'garden-ridge','garden-bough','sky-distance','sky-arches','city-distance','city-rig'];
  for(const {id} of fighters) for(const part of ['flow','strike','leap','cast','link','spirit']) required.push(id+'-'+part);
  assert.deepEqual(Object.keys(images).sort(),required.sort());
  for (const id of required) {
    const asset = fs.readFileSync(path.join(__dirname,'..','assets',id+'.webp'));
    assert.ok(asset.equals(Buffer.from(images[id].split(',')[1],'base64')),id);
  }
});
