'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {runInNewContext}=require('node:vm');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {fighters,stages}=require('../src/roster');
const source=['battle','motion','main'].map(id=>readFileSync(join(__dirname,'../src/'+id+'.js'),'utf8')).join('\n').replace(/\binit\(\);\s*$/,'');

function loader(){
  const notice={hidden:true};
  const surface={
    addEventListener(){},
    querySelector(selector){return selector==='#notice'?notice:this},
    querySelectorAll(){return []}
  };
  let display;
  class Image {
    decode(){ return Promise.resolve(); }
  }
  const functions=runInNewContext(source+`
    for (const f of fighters) portraits[f.id]=art(f.id+'-art');
    ;({battleImages,prepareBattle})`,{
    Image,fighters,document:surface,window:surface,Soundtrack:class{},
    matchMedia:()=>({matches:false}),setTimeout:cb=>{display=cb},clearTimeout(){}
  });
  return {...functions,notice,slow:()=>display()};
}

test('全部双人组合只载入本局所需动作、场地和特效，镜像共用同一份素材',()=>{
  const {battleImages}=loader();
  for(const stage of stages) for(const a of fighters) for(const b of fighters) {
    const images=battleImages([a,b],stage);
    const names=Array.from(images,img=>img.src);
    assert.equal(new Set(names).size,images.length);
    assert.equal(names.includes('assets/fire.webp'),[a,b].some(f=>f.spell==='pillar'));
    assert.ok(names.includes('assets/magic2.webp'));
    for(const s of stages) assert.equal(names.includes(`assets/${s.id}.webp`),s===stage);
    for(const key of ['garden-ridge','garden-bough','sky-distance','sky-arches','city-distance','city-rig'])
      assert.equal(names.includes('assets/'+key+'.webp'),stage.id===key.split('-')[0]);
    assert.equal(names.includes('assets/spells-set.webp'),[a,b].some(f=>!['qwen','claude'].includes(f.id)));
    for(const f of fighters) {
      const active=f===a||f===b;
      assert.equal(names.includes('assets/'+f.id+'-art.webp'),active);
      for(const suffix of ['','-action']) assert.equal(names.includes('assets/'+f.id+suffix+'.webp'),false);
      for(const suffix of ['flow','strike','leap','cast','spirit'])
        assert.equal(names.includes('assets/'+f.id+'-'+suffix+'.webp'),active);
      if(active){
        assert.ok(!names.includes(`assets/${f.signature}.webp`));
        assert.ok(names.includes(`assets/magic${Math.floor(fighters.indexOf(f)/4)}.webp`));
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
