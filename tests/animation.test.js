'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');
// 用浏览器脚本的加载顺序验证真实事件到动作的映射，无需引入第三方画布依赖。
const code = ['roster','battle','motion','lighting','effects','render'].map(id=>readFileSync(join(__dirname,'../src/'+id+'.js'),'utf8'));
const {Battle,BattleView,fighters,pose} = runInNewContext(code.join('\n')+'\n;({Battle,BattleView,fighters,pose})');
function start(a,b,distance=420) {
  const game=new Battle({roster:[fighters[a],fighters[b]],mode:1});
  game.phase='fight';
  game.p[1].x=game.p[0].x+distance;
  const view=new BattleView({getContext(){}});
  return {game,view,step(l={},r={}){game.step([l,r]);view.advance(game)}};
}

test('火柱独立播放，命中、格挡、反击和走出预警范围均只触发一次',()=>{
  for (const mode of ['hit','block','parry','miss']) {
    const {game,view,step}=start(1,mode==='parry'?5:9);
    let contacts=0, visuals=0;
    for (let t=0;t<90;t++) {
      step({skill:t===0},{right:mode==='miss'&&t>12,guard:mode==='block',skill:mode==='parry'&&t===26});
      for (const e of game.events) if (e.type===mode) contacts++;
      visuals+=view.fx.filter(e=>e.type==='flame').length;
      if (t===35) {
        assert.equal(view.fx.filter(e=>e.type==='flame').length,1);
        assert.equal(game.shots.some(s=>s.kind==='pillar'),mode==='miss');
      }
    }
    assert.equal(visuals,20);
    assert.equal(contacts,mode==='miss'?0:1);
    assert.equal(game.p[1].hp,{hit:870,block:980,parry:1000,miss:1000}[mode]);
  }
});

test('双人同帧必杀各保留一条演出记录，重放更短，重开后复原',()=>{
  const {game,step}=start(1,6);
  for(const p of game.p) p.energy=100;
  step({ult:true},{ult:true});
  assert.deepEqual(Array.from(game.casters),[0,1]);
  assert.equal(game.cinema,49);
  for(const p of game.p) assert.equal(p.energy,0);
  for(let i=0;i<170;i++) step();
  game.p[0].energy=100;
  step({ult:true});
  assert.equal(game.cinema,23);
  assert.deepEqual(Array.from(game.casters),[0]);
  game.reset();
  assert.equal(game.p[0].casts,0);
  assert.equal(game.casters.length,0);
});

test('十个必杀在远近两档距离按各自节奏命中，一次施放只出现一个召唤物',()=>{
  for (const [i,f] of fighters.entries()) for(const d of [150,740]) {
    const {game,view,step}=start(i,0,d);
    game.p[0].energy=100;
    let summons=0;
    const poses=new Set();
    for(let t=0;t<180;t++){
      step({ult:t===0});
      if(game.p[0].move==='ult') poses.add(pose(game.p[0],game));
      summons+=view.fx.filter(e=>e.type==='summon'&&e.t===0).length;
    }
    assert.deepEqual([...poses],[56,57,58,59,79],f.name);
    assert.equal(summons,1);
    assert.equal(game.p[0].hits,f.nova.hits.length,f.name);
    const total=f.nova.hits.reduce((sum,damage)=>sum+Math.round(damage*f.power),0);
    assert.equal(game.p[1].hp,1000-total,f.name);
    assert.equal(game.p[1].energy,57);
  }
});

test('蓄力与格挡使用不同原画，落地、飞踢、收招、倒地各有独立姿势',()=>{
  const {game,step}=start(0,2);
  const [a,b]=game.p;
  const keys=[];
  for(let i=0;i<40;i++) {
    step({heavy:i===0},{guard:true});
    keys.push(pose(a,game));
    assert.equal(pose(b,game),b.guardAge<3?44:b.guardAge<7?45:46);
  }
  assert.deepEqual([keys[6],keys[11],keys[13],keys[22],keys[23],keys[26],keys[32],keys[39]],[25,27,28,78,29,30,31,1]);
  const air=new Set();
  for(let i=0;i<50;i++){
    step({jump:!i,light:i===10});
    air.add(pose(a,game));
  }
  assert.ok([37,40,41,42,43,39].every(x=>air.has(x)));
  b.hp=0;
  assert.equal(pose(b,game),63);
});

test('复测旧版弹体浮点边界的三组换边分歧',()=>{
  const {MeasuredBattle}=require('../tools/simulate.cjs');
  const roster=require('../src/roster').fighters;
  for (const [level,j,seed] of [[0,4,41729],[2,2,20021737],[2,4,20041732]]) {
    const a=new MeasuredBattle({roster:[roster[0],roster[j]],level,seed});
    const b=new MeasuredBattle({roster:[roster[j],roster[0]],level,seed:seed^0x9e3779b9});
    assert.equal(a.play(),b.play());
    for (let k=0;k<2;k++) assert.equal(a.p[k].hp,b.p[1-k].hp);
  }
});

test('横屏转竖屏时同时刷新双方状态，切回横屏后停止写入',()=>{
  const media={matches:false};
  const stats=[0,1].map(()=>({firstElementChild:{},lastElementChild:{}}));
  const surface={
    addEventListener(){},
    querySelector(selector){return selector==='#compactStats div'?stats[0]:this},
    querySelectorAll(selector){return selector==='#compactStats div'?stats:[]}
  };
  // 跳过菜单、图片与音频初始化，执行原有选择器和状态栏更新逻辑。
  const main=readFileSync(join(__dirname,'../src/main.js'),'utf8').replace(/\binit\(\);\s*$/,'');
  const update=runInNewContext(main+'\n;game=>{match=game;updateCompactStats()}',{
    window:surface,document:surface,matchMedia:()=>media,Soundtrack:class{},FPS:60
  });
  const {game,step}=start(1,9);
  update(game);
  assert.equal(stats[0].firstElementChild.textContent,undefined);
  media.matches=true;
  for(let i=0;i<36;i++)step({skill:!i});
  update(game);
  assert.match(stats[0].firstElementChild.textContent,/Claude.*1000/);
  assert.match(stats[0].lastElementChild.textContent,/技能 \d\.\d 秒/);
  assert.match(stats[1].firstElementChild.textContent,/SEED.*870/);
  assert.match(stats[1].lastElementChild.textContent,/技能 就绪/);
  media.matches=false;
  game.reset();
  update(game);
  assert.match(stats[1].firstElementChild.textContent,/870/);
  media.matches=true;
  update(game);
  assert.match(stats[1].firstElementChild.textContent,/1000/);
});
