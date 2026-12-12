'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Battle } = require('../src/battle');
const { fighters } = require('../src/roster');
const { MeasuredBattle, random, scripts, league, powerTrials } = require('../tools/simulate.cjs');

test('固定输入下，统计器与原生人机对战的事件和结果一致',()=>{
  for (const [level,opponent] of [1,5,8].entries()) {
    const roster = [fighters[9],fighters[opponent]];
    const seed = 1871+level;
    const script = scripts.远程拉扯;
    const measured = new MeasuredBattle({roster,level,seed,script});
    const original = new Battle({roster,mode:0,wins:1,level,rng:random(seed)});
    original.phase = 'fight';
    for (let frame=0;frame<30000 && original.phase==='fight';frame++) {
      measured.advance(frame);
      original.step([script(...original.p,original.tick,frame)]);
      assert.deepEqual(measured.events,original.events);
      assert.equal(measured.tick,original.tick);
    }
    assert.equal(original.phase,'over');
    assert.equal(measured.winner,original.winner);
    for (const [i,p] of original.p.entries()) {
      assert.equal(measured.p[i].hp,p.hp);
      assert.equal(measured.log[1-i].damage,1000-p.hp);
    }
  }
});

test('换边统计不重计样本，平局不算胜场，每组有三轮可复现记录',()=>{
  const roster = [fighters[0],fighters[5],fighters[9]];
  const result = league(1,3,roster);
  assert.deepEqual(result,league(1,3,roster));
  const {rows,waves,pairs,totals} = result;
  assert.equal(totals.n,18);
  assert.equal(rows.reduce((sum,r)=>sum+r.wins,0)+totals.draws,totals.n);
  for (const [i,row] of rows.entries()) {
    assert.equal(row.n,12);
    assert.equal(waves.reduce((sum,w)=>sum+w[i],0),row.wins);
    assert.equal(pairs[i][i].n,0);
    for (let j=i+1;j<rows.length;j++) {
      assert.equal(pairs[i][j].n,6);
      assert.equal(pairs[i][j].wins+pairs[j][i].wins+pairs[j][i].draws,6);
    }
  }
});

test('技能命中按施放次数去重，格挡与反击单独记账',()=>{
  function run(i,defense) {
    const b = new MeasuredBattle({roster:[fighters[i],fighters[5]],level:1,seed:59});
    b.mode = 1;
    b.p[1].x = b.p[0].x+175;
    for (let t=0;t<80;t++) b.step([{skill:t===0},defense]);
    return b.log;
  }
  const [burst] = run(9,{});
  assert.equal(burst.hits,3);
  assert.equal(burst.skillLanded,1);
  assert.equal(burst.skillDamage,burst.damage);
  const [pillar] = run(1,{guard:true});
  assert.equal(pillar.pillars,1);
  assert.equal(pillar.instantPillars,1);
  assert.equal(pillar.skillLanded,0);
  assert.ok(pillar.damage>0);
  assert.equal(pillar.skillDamage,0);
  const [orb,defender] = run(0,{skill:true});
  assert.equal(orb.skillLanded,0);
  assert.equal(defender.counters,1);
  assert.equal(defender.skillLanded,1);
});

test('逐人试调只统计涉及该角色的场次，原版阵容数据不变',()=>{
  const before = JSON.stringify(fighters);
  const experiments = powerTrials(3);
  assert.equal(experiments.length,3);
  for (const trial of experiments) {
    const i = fighters.findIndex(f=>f.id===trial.id);
    assert.equal(trial.pairs[i].n,0);
    assert.equal(trial.row.n,(fighters.length-1)*6);
    assert.equal(trial.wins.reduce((n,x)=>n+x,0),trial.row.wins);
  }
  assert.equal(JSON.stringify(fighters),before);
});
