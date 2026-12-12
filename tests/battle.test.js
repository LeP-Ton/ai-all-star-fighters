'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { Battle, MAX_HP } = require('../src/battle');
const { fighters, stages } = require('../src/roster');
const atlas = require('../src/atlas');

function game(options = {}, distance = 162) {
  const b = new Battle({ roster: fighters.slice(0,2), mode: 1, ...options });
  b.phase = 'fight';
  b.p[1].x = b.p[0].x + distance;
  return b;
}
function spin(b, frames, input = () => [{},{}]) {
  for (let t=0;t<frames;t++) b.step(input(t));
}
function random(seed) {
  return () => ((seed = (Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
}

test('十套图集、立绘和三个场地均在项目内，每人三组共二十二个动作没有越界',() => {
  const file = id => readFileSync(join(__dirname,'..','assets',id+'.webp'));
  assert.equal(fighters.length,10);
  assert.equal(stages.length,3);
  for (const s of stages) assert.equal(file(s.id).toString('ascii',8,12),'WEBP');
  for (const f of fighters) {
    assert.equal(file(f.id+'-art').toString('ascii',8,12),'WEBP');
    assert.equal(atlas[f.id].length,22);
    for (const offset of [0,9,18]) {
      const b=file(offset===18 ? f.signature : f.id+(offset?'-action':''));
      assert.equal(b.toString('ascii',12,16),'VP8X');
      const w=b.readUIntLE(24,3)+1, h=b.readUIntLE(27,3)+1;
      for (const [x,y,dx,dy] of atlas[f.id].slice(offset,offset+9)) {
        assert.ok(x>=0 && y>=0 && x+dx<=w && y+dy<=h && dx>0 && dy>0,f.id);
      }
    }
  }
});

test('十种专属技在合适距离均能造成伤害，并有独立冷却',() => {
  const kinds = new Set();
  for(const f of fighters) {
    const b = game({roster:[f,f]},215);
    kinds.add(f.spell);
    spin(b,85,t => [{skill:t===0 || t===50},{}]);
    assert.ok(b.p[1].hp < MAX_HP,f.name);
    assert.equal(b.p[0].cooldown,b.p[0].maxCooldown-(b.tick-1),f.name);
    assert.ok(b.p[0].cooldown>0,f.name);
    if (['twin','fan'].includes(f.spell)) assert.equal(b.p[0].hits,2);
    if (f.spell==='burst') assert.equal(b.p[0].best,3);
  }
  assert.equal(kinds.size,10);
});

test('轻击三连只按下三次，连续按住不会自动出招',() => {
  const b = game();
  spin(b,65,t => [{light:[0,12,24].includes(t)},{}]);
  assert.equal(b.p[0].best,3);
  assert.equal(b.p[1].hp,MAX_HP-175);
  const held = game();
  spin(held,65,()=>[{light:true},{}]);
  assert.equal(held.p[0].hits,1);
});

test('命中停顿保留按键，出招时序不受渲染影响',() => {
  const b = game();
  spin(b,5,t=>[{light:!t},{}]);
  assert.ok(b.freeze>0);
  const tick = b.tick;
  b.step([{heavy:true},{}]);
  assert.equal(b.tick,tick);
  spin(b,35);
  assert.equal(b.p[0].hits,2);
});

test('短时格挡完全免伤，持续格挡减伤并保留最后一点体力',() => {
  const perfect = game();
  spin(perfect,25,t=>[{light:t===0},{guard:true}]);
  assert.equal(perfect.p[1].hp,MAX_HP);
  const block = game();
  spin(block,35,t=>[{heavy:t===0},{guard:true}]);
  assert.ok(block.p[1].hp < MAX_HP && block.p[1].hp > MAX_HP-30);
  block.p[1].hp=1;
  spin(block,50,t=>[{heavy:t===10},{guard:true}]);
  assert.equal(block.p[1].hp,1);
});

test('反击结界拦截近战，反击方不扣血',() => {
  const b=game({roster:[fighters[0],fighters[5]]});
  spin(b,50,t=>[{light:!t},{skill:!t}]);
  assert.equal(b.p[1].hp,MAX_HP);
  assert.equal(b.p[0].hp,MAX_HP-Math.round(140*fighters[5].power));
});

test('同帧两人都能击中，双倒平局不加分',() => {
  const b = game();
  for (const p of b.p) p.hp=20;
  spin(b,10,t=>[{light:!t},{light:!t}]);
  assert.equal(b.phase,'over');
  assert.equal(b.winner,-1);
  assert.deepEqual(b.score,[0,0]);
  spin(b,125);
  assert.equal(b.round,2);
  assert.equal(b.p[0].hp,MAX_HP);
});

test('越过对方后交换朝向，不能二段跳或走出场地',() => {
  const b = game({},128);
  spin(b,46,t=>[{jump:t===0 || t===16,right:true},{}]);
  assert.equal(b.p[0].y,0);
  assert.ok(b.p[0].x>b.p[1].x);
  assert.equal(b.p[0].dir,-1);
  spin(b,300,()=>[{right:true},{left:true}]);
  assert.equal(b.p[0].x,1504);
  assert.equal(b.p[1].x,96);
});

test('必杀要求满能量，五次攻击后不能直接再放',() => {
  const b=game({},750);
  b.step([{ult:true},{}]);
  assert.equal(b.cinema,0);
  b.step();
  b.p[0].energy=100;
  b.step([{ult:true},{}]);
  assert.ok(b.cinema>0);
  assert.equal(b.p[0].energy,0);
  spin(b,160);
  assert.equal(b.p[0].best,5);
  assert.equal(b.p[0].energy,0);
  assert.equal(b.p[1].hp,660);
});

test('计时结束按剩余体力计分，先胜两局结束比赛',() => {
  const b = game({wins:2});
  for(const winner of [1,0,1]){
    b.p[1-winner].hp=744;
    b.time=1;
    b.step();
    assert.equal(b.winner,winner);
    spin(b,220);
  }
  assert.deepEqual(b.score,[1,2]);
  assert.equal(b.phase,'done');
});

test('训练不计时且自动恢复，切换陪练格挡和重置站位有效',() => {
  const b = game({mode:2});
  const initial=b.time;
  spin(b,220,t=>[{heavy:!t},{}]);
  assert.equal(b.time,initial);
  assert.equal(b.p[1].hp,MAX_HP);
  assert.equal(b.p[0].energy,100);
  b.guard=true;
  b.reset();
  b.step();
  assert.equal(b.p[1].guarding,true);
  assert.equal(b.p[1].x,1170);
  assert.equal(b.p[0].hits,0);
});

test('三档电脑难度和十名对手都能自主完成对战',() => {
  for (let level=0;level<3;level++) for(const [i,f] of fighters.entries()){
    const b=game({mode:0,level,wins:1,roster:[fighters[0],f],rng:random(i+100*level)},740);
    spin(b,5400);
    assert.equal(b.phase,'done',f.name);
    assert.equal(b.winner,1);
    assert.ok(b.stats[1].hits>0);
  }
});
