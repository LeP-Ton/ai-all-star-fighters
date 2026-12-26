'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {runInNewContext}=require('node:vm');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {fighters,stages}=require('../src/roster');
const source=['battle','motion','main'].map(id=>readFileSync(join(__dirname,'../src/'+id+'.js'),'utf8')).join('\n').replace(/\binit\(\);\s*$/,'');

function loader(connection={}){
  const notice={hidden:true};
  const surface={
    baseURI:connection.baseURI||'https://example.org/game/index.html?duel=glm',
    addEventListener(){},
    querySelector(selector){return selector==='#notice'?notice:this},
    querySelectorAll(){return []}
  };
  let display;
  class Image {
    decode(){ return Promise.resolve(); }
  }
  const functions=runInNewContext(source+`
    ;({battleImages,prepareBattle,warmSelection,sprites,selected,faceSheet})`,{
    URL,Image,fighters,stages,location:{protocol:connection.file?'file:':'https:'},navigator:{connection},document:surface,window:surface,Soundtrack:class{},
    matchMedia:()=>({matches:false}),setTimeout:cb=>{display=cb},clearTimeout(){}
  });
  return {...functions,notice,slow:()=>display?.()};
}

test('全部双人组合只载入本局所需动作、场地和特效，镜像共用同一份素材',()=>{
  const {battleImages}=loader();
  for(const stage of stages) for(const a of fighters) for(const b of fighters) {
    const images=battleImages([a,b],stage);
    const names=Array.from(images,img=>img.src.split('?')[0]);
    assert.equal(new Set(names).size,images.length);
    assert.equal(names.includes('assets/fire.webp'),[a,b].some(f=>f.spell==='pillar'));
    assert.ok(names.includes('assets/impacts.webp'));
    for(const s of stages) assert.equal(names.includes(`assets/${s.id}.webp`),s===stage);
    for(const key of ['garden-ridge','garden-bough','sky-distance','sky-arches','city-distance','city-rig'])
      assert.equal(names.includes('assets/'+key+'.webp'),stage.id===key.split('-')[0]);
    assert.equal(names.includes('assets/spells-set.webp'),[a,b].some(f=>!['qwen','claude'].includes(f.id)));
    for(const f of fighters) {
      const active=f===a||f===b;
      assert.equal(names.includes('assets/'+f.id+'-art.webp'),active);
      for(const suffix of ['','-action']) assert.equal(names.includes('assets/'+f.id+suffix+'.webp'),false);
      for(const suffix of ['flow','strike','leap','cast','link','spirit'])
        assert.equal(names.includes('assets/'+f.id+'-'+suffix+'.webp'),active);
      if(active){
        assert.ok(!names.includes(`assets/${f.signature}.webp`));
        assert.ok(!names.some(name=>name.includes('/magic')));
      }
    }
  }
});

test('慢速网络在最后一张图抵达前保持进度，失败后能再次载入',async()=>{
  const {battleImages,prepareBattle,notice,slow}=loader();
  const roster=fighters.slice(0,2),stage=stages[0],images=battleImages(roster,stage);
  let finish;
  images[0].decode=()=>new Promise(ok=>{finish=ok});
  const pending=prepareBattle(roster,stage);
  // 让隔离环境内其余图片的解码回调全部执行完毕。
  await new Promise(resolve=>setImmediate(resolve));
  slow();
  assert.equal(notice.hidden,false);
  assert.ok(notice.textContent.endsWith(`${images.length-1} / ${images.length}`));
  finish();
  await pending;
  assert.equal(notice.hidden,true);
  images[0].decode=async()=>{throw Error('连接中断')};
  await assert.rejects(prepareBattle(roster,stage),/连接中断/);
  assert.equal(notice.hidden,true);
  images[0].decode=async()=>{};
  await prepareBattle(roster,stage);
  assert.equal(notice.hidden,true);
});

test('省流量、慢连接和本地文件不会后台预取，网页预载在开局时复用',async()=>{
  for(const params of [{saveData:true},{effectiveType:'3g'},{effectiveType:'slow-2g'},{file:true}]){
    const {warmSelection,slow}=loader(params);
    warmSelection();
    assert.equal(slow(),undefined);
  }
  const {warmSelection,slow,battleImages,sprites}=loader();
  warmSelection();
  slow();
  const pending=Object.values(sprites);
  assert.equal(pending.length,2);
  assert.ok(pending.every(img=>img.fetchPriority==='low'));
  await new Promise(resolve=>setImmediate(resolve));
  const loaded=Object.values(sprites);
  const active=battleImages(fighters.slice(0,2),stages[0]);
  assert.ok(loaded.length>2);
  assert.ok(loaded.every(img=>active.includes(img)&&img.fetchPriority==='auto'));
});

test('换人后尚未发出的旧请求失效，队列不再下载旧选手图集',async()=>{
  const {warmSelection,slow,selected,sprites}=loader();
  warmSelection();
  slow();
  selected[0]=6;
  warmSelection();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(Object.keys(sprites).length,2);
  slow();
  await new Promise(resolve=>setImmediate(resolve));
  assert.ok(sprites['qwen-link']);
  assert.ok(!sprites['gpt-link']);
});

test('卡片图集按入口页目录定位，兼容站点子目录和本地双击路径',()=>{
  assert.equal(loader().faceSheet(),'https://example.org/game/assets/faces.webp?v=7');
  const baseURI='file:///D:/AI%20Fighters/index.html';
  assert.equal(loader({baseURI}).faceSheet(),'file:///D:/AI%20Fighters/assets/faces.webp?v=7');
});
