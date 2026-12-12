'use strict';

// 对原战斗引擎做固定种子的单局抽样。所有统计只在本进程中旁路记录。
const { Battle, moves, FPS } = require('../src/battle');
const { fighters } = require('../src/roster');
const basics = new Set(Object.values(moves));

function random(seed) {
  return () => {
    let t = seed = (seed + 0x6d2b79f5) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const blank = () => ({
  n: 0, wins: 0, draws: 0, skill: 0, skillLanded: 0, skillDamage: 0,
  ult: 0, ultLanded: 0, ultDamage: 0, damage: 0, longSkill: 0, longLanded: 0,
  wallHits: 0, hits: 0, blocked: 0, counters: 0, vsNova: 0, pillars: 0, instantPillars: 0
});

class MeasuredBattle extends Battle {
  constructor({roster,level,seed,script}) {
    super({roster,mode:0,wins:1,level,rng:random(seed)});
    this.phase = 'fight';
    this.log = [blank(),blank()];
    this.firstHit = -1;
    this.firstUlt = -1;
    this.script = script;
    this.simulation = {
      bot:{...this.bot}, tick:0, level, rng:random(seed ^ 0x9e3779b9), shots:[]
    };
  }

  startMove(p, key, dx) {
    super.startMove(p,key,dx);
    if (key !== 'skill' && key !== 'ult') return;
    const tally = this.log[p.side];
    tally[key]++;
    if (key === 'ult' && this.firstUlt === -1) {
      this.firstUlt = p.side; this.ultTick = this.tick;
    } else if (key === 'ult' && this.ultTick === this.tick) this.firstUlt = -2;
    const long = key === 'skill' && Math.abs(p.x - this.p[1-p.side].x) >= 450;
    if (long) tally.longSkill++;
    p.activation = { key, long, landed:false };
  }

  shoot(p,kind,options) {
    super.shoot(p,kind,options);
    // 将飞行物归到释放它的那次技能，折返或多段命中只计一次有效施放。
    this.shots.at(-1).activation = p.activation;
  }

  projectile(s,hits) {
    super.projectile(s,hits);
    // 仅统计判定体的移除。火柱画面独立播放，需另用绘制器验证。
    if (s.kind === 'pillar' && s.age === 1) {
      this.log[s.owner].pillars++;
      if (!s.life) this.log[s.owner].instantPillars++;
    }
  }

  hit(p,target,strike) {
    const hp = target.hp;
    const before = this.events.length;
    if (target.counter && !target.immune) {
      this.log[target.side].counters++;
      if (strike.kind === 'nova') this.log[target.side].vsNova++;
    }
    super.hit(p,target,strike);
    const event = this.events[before];
    if (!event) return;
    const tally = this.log[p.side];
    tally.damage += hp - target.hp;
    if (event.type !== 'hit') { tally.blocked++; return; }
    // 原游戏只让二号电脑在强攻后退让。自对战时一号电脑执行同样的规则。
    if (!this.script && p.side === 0 && !event.superHit && (event.heavy || p.combo > 1)) {
      Object.assign(this.simulation.bot,{next:0,hold:0,recover:this.tick + [70,46,0][this.level]});
    }
    if (this.firstHit === -1) {
      this.firstHit = p.side; this.hitTick = this.tick;
    } else if (this.hitTick === this.tick && this.firstHit !== p.side) this.firstHit = -2;
    tally.hits++;
    if (target.x < 160 || target.x > 1440) tally.wallHits++;
    if (basics.has(strike)) return;
    const a = strike.activation || p.activation;
    if (!a) throw Error('技能未关联起手');
    if (!a.landed) {
      tally[a.key+'Landed']++;
      if (a.long) tally.longLanded++;
      a.landed = true;
    }
    tally[a.key+'Damage'] += hp - target.hp;
  }

  advance(frame) {
    const [left,right] = this.p;
    if (this.script) {
      this.step([this.script(left,right,this.tick,frame)]);
    } else if (this.freeze || this.cinema) {
      // 二号电脑在顿帧期间不思考，一号也不生成额外按键边沿。
      this.step([left.lastPress]);
    } else {
      this.simulation.tick = this.tick+1;
      this.simulation.shots = this.shots;
      this.step([this.think.call(this.simulation,left,right)]);
    }
  }

  play() {
    let frames = 0;
    while (this.phase === 'fight') {
      this.advance(frames);
      if (++frames > 30000) throw Error('单局超出保护上限');
    }
    for (const p of this.p) {
      const row = this.log[p.side];
      row.n = 1;
      row.wins = Number(this.winner === p.side);
      row.draws = Number(this.winner < 0);
    }
    return frames;
  }
}

// 对照组只取消危险分支的自动反击，保留普通格挡和主动施法的原始决策。
class GuardControl extends MeasuredBattle {
  think(cpu,rival) {
    return super.think(cpu,rival,false);
  }
}

function accumulate(dst,src) {
  for (const key in src) dst[key] += src[key];
}

function distribution(arr) {
  arr.sort((a,b)=>a-b);
  return [.1,.5,.9].map(q=>+(arr[Math.floor((arr.length-1)*q)]/FPS).toFixed(2));
}

function league(level, count, roster = fighters, Engine = MeasuredBattle, only = -1, seedOffset = 0) {
  const rows = roster.map(blank);
  const pairs = roster.map(()=>roster.map(()=>({n:0,wins:0,draws:0})));
  const waves = [0,1,2].map(()=>roster.map(()=>0));
  const totals = {n:0,left:0,draws:0,timedOut:0,first:0,firstWon:0,ult:0,ultWon:0,simultaneous:0};
  const times = [], ticks = [];
  for (let i=0;i<roster.length;i++) for (let j=i+1;j<roster.length;j++) {
    if (only !== -1 && i !== only && j !== only) continue;
    for (let r=0;r<count*2;r++) {
      const pair = r%2 ? [j,i] : [i,j];
      const seed = seedOffset+1729+level*10000000+(10*i+j)*10000+r;
      const b = new Engine({roster:pair.map(k=>roster[k]),level,seed});
      times.push(b.play());
      ticks.push(b.tick);
      totals.n++;
      if (b.winner === 0) totals.left++;
      if (b.winner < 0) totals.draws++;
      if (b.time === 0) totals.timedOut++;
      if (b.firstHit >= 0) { totals.first++; if(b.winner===b.firstHit) totals.firstWon++; }
      if (b.firstUlt >= 0) { totals.ult++; if(b.winner===b.firstUlt) totals.ultWon++; }
      if (b.firstUlt === -2) totals.simultaneous++;
      for (const side of [0,1]) {
        const index = pair[side], row = b.log[side];
        accumulate(rows[index],row);
        const cell = pairs[index][pair[1-side]];
        cell.n++; cell.wins += row.wins; cell.draws += row.draws;
        waves[Math.floor(3*r/(2*count))][index] += row.wins;
      }
    }
  }
  return { level, totals, times:distribution(times), ticks:distribution(ticks), waves, rows, pairs };
}

// 两组匀速输入完全忽略位置、命中和顿帧，按经过的模拟时间重复按键。
const scripts = {
  每秒五次(p,q,t,frame) { return {right:true,light:frame%12===0}; },
  每十八帧(p,q,t,frame) { return {right:true,light:frame%18===0}; },
  追身轻击(p,q,t) {
    const forward = p.x < q.x ? 'right':'left';
    return {[forward]:true,light:Math.abs(p.x-q.x)<210 && t%12===0};
  },
  追身重击(p,q,t) {
    const forward = p.x < q.x ? 'right':'left';
    return {[forward]:true,heavy:Math.abs(p.x-q.x)<292 && t%10===0};
  },
  远程拉扯(p,q,t) {
    const back = p.x < q.x ? 'left':'right';
    return {[back]:true,skill:!p.cooldown && t%10===0,ult:p.energy===100 && t%10===0};
  }
};

function probes(level, count) {
  const result = {};
  for (const [name,script] of Object.entries(scripts)) {
    const byFighter = fighters.map(blank);
    for (let i=0;i<fighters.length;i++) for(let j=0;j<fighters.length;j++) {
      if (i===j) continue;
      for (let r=0;r<count;r++) {
        const seed = 60000000 + (10*i+j)*10000+r;
        const b = new MeasuredBattle({roster:[fighters[i],fighters[j]],level,seed,script});
        b.play();
        accumulate(byFighter[i],b.log[0]);
      }
    }
    result[name] = byFighter;
  }
  return result;
}

// 单独检查对称性。保持随机流跟随角色，交换位置后比较胜者和最终状态。
// 这组配对重放复用了部分种子，不计入用于估算胜率的样本。
function mirrorCheck(level, count) {
  const result = { pairs:0, sameWinner:0, sameFinish:0, differences:[] };
  for (let i=0;i<fighters.length;i++) for (let j=i+1;j<fighters.length;j++) {
    for (let r=0;r<count;r++) {
      const seed = 1729+level*10000000+(10*i+j)*10000+r;
      const a = new MeasuredBattle({ roster:[fighters[i],fighters[j]], level, seed });
      const b = new MeasuredBattle({ roster:[fighters[j],fighters[i]], level, seed:seed ^ 0x9e3779b9 });
      const framesA = a.play(), framesB = b.play();
      result.pairs++;
      const winner = a.winner < 0 ? -1 : 1-a.winner;
      if (winner === b.winner) result.sameWinner++;
      if (framesA === framesB && a.p.every((p,k)=>p.hp===b.p[1-k].hp)) {
        result.sameFinish++;
      } else {
        result.differences.push({ i, j, seed, framesA, framesB, changedWinner:winner!==b.winner });
      }
    }
  }
  return result;
}

// 保持九名对手的原始数值，分别测试小幅调整。与普通档使用相同的初始随机流。
function powerTrials(count) {
  return Object.entries({ seed:.93, gemini:.94, claude:1.09 }).map(([id,power])=>{
    const i = fighters.findIndex(f=>f.id===id);
    if (i < 0) throw Error('试调对象不在当前阵容中');
    const roster = fighters.map(f=>f.id===id ? {...f,power} : f);
    const {rows,waves,pairs} = league(1,count,roster,MeasuredBattle,i);
    return { id, power, row:rows[i], wins:waves.map(w=>w[i]), pairs:pairs[i] };
  });
}

function run(level, count, probeCount) {
  const index = fighters.findIndex(f=>f.spell==='counter');
  const out = {
    fighters:fighters.map(f=>f.name),
    league:league(level,count),
    probes:probes(level,probeCount),
    guardControl:league(level,count,fighters,GuardControl,index).rows[index],
    mirror:mirrorCheck(level,probeCount)
  };
  // 保持同一随机种子，仅在内存中消去伤害倍率差，检验排名对倍率的敏感性。
  if (level===1) {
    out.equalPower = league(level,count,fighters.map(f=>({...f,power:1})));
    out.powerTrials = powerTrials(count);
  }
  return out;
}

if (require.main === module) {
  const level = Number(process.argv[2]);
  if (![0,1,2].includes(level)) throw Error('请传入难度编号 0、1 或 2');
  const quick = process.argv.includes('--quick');
  // 调整数值后，用没有参与试调的随机流复核排名，独立于历史对照。
  const result = process.argv.includes('--holdout')
    ? league(level,quick?3:120,fighters,MeasuredBattle,-1,90000000)
    : run(level,quick?3:120,quick?1:12);
  process.stdout.write(JSON.stringify(result)+'\n');
}
module.exports = { MeasuredBattle, random, scripts, league, probes, mirrorCheck, powerTrials };
