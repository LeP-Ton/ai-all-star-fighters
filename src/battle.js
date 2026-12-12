'use strict';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const FLOOR = 777;
const FPS = 60;
const MAX_HP = 1000;
const actions = ['ult', 'dash', 'skill', 'heavy', 'light', 'jump'];
// 所有时间都按逻辑帧记录，命中停顿期间不消耗招式的有效帧。
const moves = {
  light: { start: 4, end: 8, length: 17, reach: 197, damage: 46, push: 6, stun: 16, step: 6 },
  follow: { start: 5, end: 10, length: 20, reach: 213, damage: 54, push: 7, stun: 18, step: 8 },
  finish: { start: 7, end: 13, length: 29, reach: 236, damage: 75, push: 18, stun: 24, step: 9, lift: 8 },
  heavy: { start: 13, end: 19, length: 39, reach: 250, damage: 112, push: 18, stun: 26, step: 5, lift: 12 },
  air: { start: 4, end: 16, length: 24, reach: 215, damage: 72, push: 7, stun: 18, step: 3 },
  dash: { length: 15 },
  skill: { start: 12, length: 36 },
  ult: { start: 9, length: 52 }
};

// 在双方翻转后仍用同一精度比较边界，避免浮点尾差改变首个命中帧。
const within = (distance, limit) => Math.abs(distance) < limit - 1e-7;

function createFighter(info, side, training) {
  return {
    info, side, x: side ? 1170 : 430, y: 0, vx: 0, vy: 0, dir: side ? -1 : 1,
    hp: MAX_HP, trail: MAX_HP, energy: training ? 100 : 25, cooldown: 0, dashCd: 0,
    maxCooldown: info.spell==='counter'?123:info.spell==='dash'?112:106,
    move: '', age: 0, landed: false, idle: 0, walk: 0, guarding: false, guardAge: 0,
    guardStun: 0, stun: 0, immune: 0, flash: 0, counter: false, airUsed: false,
    buffer: '', bufferTime: 0, combo: 0, comboDamage: 0, comboTime: 0, recent: 0,
    hits: 0, best: 0, landing: 0, casts: 0, stride: 0, lastPress: {}, drift: 0
  };
}

class Battle {
  constructor({ roster, mode = 0, level = 1, wins = 2, seconds = 60, guard = false, rng = Math.random }) {
    Object.assign(this, { roster, mode, level, wins, seconds, guard, rng });
    this.score = [0, 0];
    this.stats = [{ hits: 0, best: 0 }, { hits: 0, best: 0 }];
    this.round = 1;
    this.events = [];
    this.reset();
  }

  reset() {
    this.p = this.roster.map((info, index) => createFighter(info, index, this.mode === 2));
    this.phase = this.mode === 2 ? 'fight' : 'intro';
    this.time = this.seconds * FPS;
    this.tick = this.freeze = this.cinema = this.age = 0;
    this.casters = [];
    this.cinemaLength = 0;
    this.winner = -1;
    this.shots = [];
    this.bot = { next: 0, intent: {}, hold: 0, recover: 0 };
    this.events = [];
  }

  event(type, p, data = {}) {
    this.events.push({ type, side: p.side, x: p.x, y: p.y, dir: p.dir, ...data });
  }

  // 电脑定时作决策，只读取已经开始的动作及在途法术，难度影响反应间隔与防守概率。
  think(cpu, rival, allowCounter = true) {
    const b = this.bot;
    // 三连结束后才尝试在空隙防守，避免电脑在受击硬直时提前浪费决策。
    if (cpu.stun === 1 && rival.combo > 1 && this.level && rival.move !== 'ult' &&
        Math.abs(rival.x-cpu.x) < 310 && this.rng() < [0,.65,.62][this.level]) {
      // 硬直解除后仍有短暂脱离时间，防住下一次压制再找空隙反打。
      b.next = b.hold = 6;
      b.intent = { guard:true };
      b.recover = 0;
      return b.intent;
    }
    // 电脑识别已经露出的重复起手。只对已经看过的套路尝试拆招。
    if (rival.repetitions>=2 && rival.age===2 &&
        rival.move==='light' && !cpu.stun && !cpu.move && Math.abs(cpu.x-rival.x)<238 && this.rng()<[.23,.45,.49][this.level]) {
      b.recover = 0;
      b.next = b.hold = 8;
      b.intent = {guard:true};
      return b.intent;
    }
    if (b.next-- > 0) return b.hold-- > 0 ? b.intent : {};
    const level = this.level, rand = this.rng;
    const dx = rival.x - cpu.x, d = Math.abs(dx);
    const forward = dx < 0 ? 'left' : 'right';
    const back = dx < 0 ? 'right' : 'left';
    // 给普通和入门玩家留出脱离墙角的机会。困难级别仍允许连续压制。
    if (this.tick < b.recover) return d < 270 ? { [back]: true } : {};
    const nearShot = this.shots.some(s => s.owner !== cpu.side && !s.used && s.delay < 12 &&
      within(s.x - cpu.x, s.kind === 'pillar' ? 152 : 255));
    const danger = nearShot || (d < 275 && rival.move && rival.move !== 'dash');
    const decide = (intent, hold = 1) => {
      b.intent = intent;
      b.hold = hold - 1;
      b.next = Math.floor([19, 11, 6][level] + rand() * [23, 13, 8][level]);
      return intent;
    };
    if (level>0 && !cpu.move && !cpu.guardStun && !cpu.stun && rival.repetitions>=2 &&
        d < 217 && (rival.move==='finish' && rival.age>=14 || rival.move==='light' && rival.age>=9) && rand() < [.05,.38,.55][level]) {
      return decide({light:true});
    }
    const repeat = rival.repetitions >= 2 && d < 270;
    const reaction = [.31, .53, .68][level] + (repeat ? [.08,.18,.10][level] : 0);
    if (danger && rand() < reaction) {
      if (nearShot && rand() < .29) return decide({ jump: true, [forward]: true }, 20);
      if (allowCounter && cpu.info.spell === 'counter' && !cpu.cooldown && rand() < [.38,.15,.07][level]) return decide({ skill: true });
      return decide({ guard: true }, 19);
    }
    if (cpu.energy >= 100 && rand() < .68 && d < 800) return decide({ ult: true });
    if (rand() < [.21, .09, .04][level]) return decide({});
    if (cpu.y && d < 240) return decide({ light: true });
    if (d > 205) {
      if (cpu.info.spell==='trap' && d < 440 && !cpu.cooldown && rand()<[.58,.35,0][level]) return decide({skill:true});
      if (!cpu.cooldown && (d < 720 || !['dash','trap','moon','counter'].includes(cpu.info.spell)) && rand() < .37)
        return decide({ skill: true });
      if (!cpu.dashCd && d > 395 && rand() < .29) return decide({ dash: true, [forward]: true }, 9);
      if (!cpu.y && rand() < .15) return decide({ jump: true, [forward]: true }, 34);
      return decide({ [forward]: true }, 45);
    }
    if (rand() < .12 && !cpu.dashCd) return decide({ dash: true, [back]: true });
    if (rand() < .23 && !cpu.cooldown) return decide({ skill: true });
    return decide(rand() < .66 ? { light: true } : { heavy: true });
  }

  step(inputs = [{}, {}]) {
    this.events = [];
    if (this.phase === 'done') return;
    if (this.cinema) { this.cinema--; return; }
    if (this.casters.length) this.casters = [];
    if (this.freeze) {
      // 顿帧时也接收连招输入，避免吞掉玩家在命中瞬间按下的键。
      for (const p of this.p) if (!p.side || this.mode === 1) this.buffer(p, inputs[p.side] || {});
      this.freeze--;
      return;
    }
    this.age++;
    if (this.phase === 'intro') {
      if (this.age === 1) this.event('round', this.p[0]);
      if (this.age === 72) this.event('fight', this.p[0]);
      if (this.age >= 104) { this.phase = 'fight'; this.age = 0; }
      return;
    }
    if (this.phase === 'over') {
      for (const p of this.p) this.physics(p);
      if (this.age >= 116) {
        if (Math.max(...this.score) >= this.wins) this.phase = 'done';
        else { this.round++; this.reset(); }
      }
      return;
    }
    this.tick++;
    if (this.mode !== 2) this.time--;
    const [a, b] = this.p;
    const right = this.mode === 0 ? this.think(b, a) : this.mode === 2 ? { guard: this.guard } : inputs[1] || {};
    this.control(a, b, inputs[0] || {});
    this.control(b, a, right);
    for (const p of this.p) this.physics(p);
    this.separate(a, b);

    // 先收集双方有效攻击，再结算伤害。交换站位或同帧出招时不偏袒一方。
    const hits = [];
    for (const p of this.p) this.attack(p, this.p[1 - p.side], hits);
    for (const s of this.shots) this.projectile(s, hits);
    for (const hit of hits) this.hit(...hit);
    this.shots = this.shots.filter(s => s.life > 0);
    for (const p of this.p) {
      if (p.recent < 36) p.trail = Math.max(p.hp, p.trail - 13);
      if (this.mode === 2) {
        p.energy = 100;
        if (!p.recent || p.hp <= 0) p.hp = p.trail = MAX_HP;
      }
    }
    if (this.mode !== 2 && (a.hp <= 0 || b.hp <= 0 || !this.time)) this.endRound(a, b);
  }

  endRound(a, b) {
    this.phase = 'over';
    this.age = 0;
    this.winner = a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1;
    if (this.winner >= 0) this.score[this.winner]++;
    for (const p of this.p) {
      this.stats[p.side].hits += p.hits;
      this.stats[p.side].best = Math.max(this.stats[p.side].best, p.best);
      p.move = '';
      p.guarding = false;
      p.walk = p.flash = p.stun = p.guardStun = 0;
      if (!p.hp) { p.vx = -p.dir * 15; p.vy = 13; }
    }
    this.shots.length = 0;
    this.event('ko', this.p[Math.max(0, this.winner)]);
  }

  buffer(p, input) {
    const pressed = actions.find(key => input[key] && !p.lastPress[key]);
    if (pressed) { p.buffer = pressed; p.bufferTime = 9; }
    p.lastPress = { ...input };
  }

  control(p, rival, input) {
    for (const k of ['cooldown','dashCd','guardStun','immune','flash','recent','comboTime','stun','bufferTime'])
      if (p[k]) p[k]--;
    if (!p.bufferTime) p.buffer = '';
    this.buffer(p, input);
    p.age++;
    p.idle++;
    p.walk = 0;
    if (p.move && p.age >= moves[p.move].length) {
      p.move = ''; p.counter = false;
    }
    if (!p.move && !p.stun) p.dir = rival.x >= p.x ? 1 : -1;
    const dx = Number(!!input.right) - Number(!!input.left);
    p.guarding = !p.move && !p.stun && !p.y && (!!input.guard || p.guardStun > 0);
    p.guardAge = p.guarding ? p.guardAge + 1 : 0;
    if (p.stun || p.guardStun || p.guarding) return;

    const canChain = p.landed && (p.move === 'light' || p.move === 'follow') && p.age >= 7;
    let key = p.buffer;
    if (key && (!p.move || (canChain && ['light','heavy','skill','ult'].includes(key)))) {
      if (key === 'light' && canChain) key = p.move === 'light' ? 'follow' : 'finish';
      if (p.y && ['heavy','light'].includes(key)) key = p.airUsed ? '' : 'air';
      if (key === 'jump' && !p.y) {
        p.vy = 22.4;
        p.drift = dx;
        this.event('jump', p);
        p.buffer = '';
      } else if (moves[key] && (!p.y || key === 'air')) {
        if (key === 'ult' && p.energy < 100) this.event('empty', p);
        else if (key === 'skill' && p.cooldown) this.event('cooldown', p);
        else if (key !== 'dash' || !p.dashCd) this.startMove(p, key, dx);
        p.buffer = '';
      }
    }
    if (p.move) {
      const m = moves[p.move];
      if (p.move === 'dash') p.walk = p.dashDir * (p.age < 9 ? 26 : 12);
      else if (p.move === 'skill' && p.info.spell === 'dash' && p.age > 5 && p.age < 19) p.walk = p.dir * 35;
      else if (p.age < m.start && m.step) p.walk = p.dir * m.step;
      else if (p.move === 'air') p.walk = p.drift * 4;
    } else {
      if (p.y) p.drift = p.drift * .85 + dx * .15;
      p.walk = (p.y ? p.drift : dx) * p.info.speed / FPS;
    }
  }

  startMove(p, key, dx) {
    if (['light','heavy','skill','air'].includes(key)) {
      p.repetitions = p.lastAttack === key ? p.repetitions+1 : 1;
      p.lastAttack = key;
    }
    p.age = 0; p.move = key; p.landed = false; p.counter = false;
    if (key === 'dash') {
      p.dashDir = dx || p.dir;
      p.dashCd = 43; p.immune = 8;
    }
    if (key === 'air') p.airUsed = true;
    if (key === 'skill') {
      p.cooldown = p.maxCooldown;
      if (p.info.spell === 'counter') p.counter = true;
      if (p.info.spell === 'dash') p.immune = 10;
    }
    if (key === 'ult') {
      p.energy = 0; p.immune = 26;
      // 同一逻辑帧先收集双方，再让绘制器决定单人特写或双人对切。
      this.casters.push(p.side);
      this.cinemaLength = this.cinema = Math.max(this.cinema,p.casts++ ? 23 : 49);
    }
    this.event(key === 'dash' || key === 'ult' || key === 'skill' ? key : 'swing', p);
  }

  physics(p) {
    p.x = clamp(p.x + p.walk + p.vx, 96, 1504);
    p.vx *= .81;
    const flying = p.y > 0;
    p.y = Math.max(0, p.y + p.vy);
    p.vy = p.y ? p.vy - 1.18 : 0;
    if (p.landing) p.landing--;
    if (!p.move && p.walk && !p.y) p.stride += Math.abs(p.walk);
    if (flying && !p.y) {
      p.landing = 5;
      p.airUsed = false;
      if (p.move === 'air') p.move = '';
      this.event('land', p);
    }
  }

  separate(a, b) {
    const d = b.x - a.x;
    if (Math.abs(a.y - b.y) > 170 || Math.abs(d) >= 128) return;
    const left = d >= 0 ? a : b, right = d >= 0 ? b : a;
    const mid = clamp((a.x + b.x) / 2, 160, 1440);
    left.x = mid - 64; right.x = mid + 64;
  }

  attack(p, target, hits) {
    const m = moves[p.move];
    if (!m) return;
    if (p.move === 'skill' || p.move === 'ult') {
      this.cast(p, target, hits);
      return;
    }
    if (!m.damage || p.age < m.start || p.age > m.end || p.landed) return;
    const d = (target.x - p.x) * p.dir;
    if (p.age === m.start) this.event('arc', p, { heavy: m.damage > 70 });
    if (d > -18 && within(d,m.reach) && Math.abs(target.y - p.y + (p.move === 'air' ? 54 : 0)) < 190 && !target.immune) {
      p.landed = true;
      hits.push([p, target, m]);
    }
  }

  shoot(p, kind, options = {}) {
    this.shots.push({
      kind, owner: p.side, dir: p.dir, x: p.x + 93 * p.dir, y: 123,
      vx: 14 * p.dir, vy: 0, life: 105, delay: 0, age: 0, radius: 39,
      damage: 95, push: 14, stun: 21, ...options
    });
  }

  cast(p, target, hits) {
    const kind = p.info.spell, t = p.age, dir = p.dir;
    if (p.move === 'ult') {
      if (t === 9) {
        const {speed,radius,gap,push,lift,hits:beats} = p.info.nova;
        for (let i=0;i<beats.length;i++) {
          const last = i===beats.length-1;
          const stun = last ? (kind==='trap' ? 37 : kind==='counter' ? 29 : 22) : 19;
          this.shoot(p,'nova',{ x:p.x, y:186, radius, vx:dir*speed, delay:gap*i, wave:i,
            damage:beats[i], push:last ? push : 2, stun, lift:last ? lift : 0, life:48,
            energy:Math.round(32*(i+1)/beats.length)-Math.round(32*i/beats.length) });
        }
      }
      return;
    }
    if (kind === 'dash') {
      if (t >= 6 && t <= 21 && !p.landed && within(p.x-target.x,217) && target.y < 180 && !target.immune) {
        hits.push([p, target, { damage: 118, push: 17, lift: 6, stun: 25 }]);
        p.landed = true;
      }
      return;
    }
    if (kind === 'counter') {
      if (t === 17) p.counter = false;
      if (t === 23) this.shoot(p, kind, { damage: 91, vx: dir * 17 });
      return;
    }
    if (t !== moves.skill.start) return;
    switch (kind) {
      case 'pillar':
        this.shoot(p, kind, { x: target.x, y: 140, vx: 0, radius: 95, damage: 128, delay: 21, life: 16, lift: 14 }); break;
      case 'twin':
        this.shoot(p, kind, { vx: dir * 13, damage: 63, push: 6 });
        this.shoot(p, kind, { vx: dir * 17, y: 163, delay: 15, damage: 67 }); break;
      case 'wave':
        this.shoot(p, kind, { vx: dir * 12, y: 72, radius: 85, push: 30, damage: 117 }); break;
      case 'fan':
        this.shoot(p, kind, { vx: dir * 19, life: 62, radius: 54, damage: 64, push: 6 }); break;
      case 'moon':
        this.shoot(p, kind, { y: 80, vy: 9, vx: dir * 7, radius: 108, damage: 127, lift: 19, push: 6 }); break;
      case 'trap':
        this.shots = this.shots.filter(s => s.owner !== p.side || s.kind !== kind);
        this.shoot(p, kind, { vx: 0, x: clamp(p.x + dir * 240, 100, 1500), y: 55, radius: 75, delay: 10, life: 170, stun: 36, damage: 101, push: 1 }); break;
      case 'burst':
        for (let i = 0; i < 3; i++) this.shoot(p, kind, { delay: i * 7, vx: dir * 19, radius: 27, damage: 44, push: i === 2 ? 13 : 3 }); break;
      default: this.shoot(p, kind, { vx: dir * 24, damage: 115, radius: 64 });
    }
  }

  projectile(s, hits) {
    if (s.delay > 0) { s.delay--; return; }
    const p = this.p[s.owner], target = this.p[1 - s.owner];
    if (!s.age) this.event('cast', p, { x: s.x, y: s.y, kind: s.kind, wave: s.wave, dir: s.dir });
    s.age++; s.life--;
    if (s.kind === 'fan' && (s.age === 31 || ((s.x < 45 || s.x > 1555) && !s.back))) {
      if (!s.back) { s.back = true; s.vx *= -1; s.used = false; }
    }
    s.x += s.vx; s.y += s.vy;
    if (s.x < -190 || s.x > 1790 || s.y > 740) s.life = 0;
    if (s.used || target.immune) return;
    const vertical = s.kind === 'pillar' ? 290 : s.radius + 103;
    if (within(s.x - target.x,s.radius+53) && within(s.y-target.y-119,vertical)) {
      hits.push([p, target, s]);
      if (s.kind === 'fan') s.used = true;
      else s.life = 0;
    }
  }

  hit(p, target, strike) {
    if (target.immune) return;
    if (target.counter) {
      target.counter = false;
      target.move = '';
      target.immune = 16;
      this.event('parry',target,{ x:target.x+target.dir*62,y:target.y+154,counter:true });
      this.shoot(target, 'counter', { vx: target.dir * 32, radius: 78, damage: 140, lift: 10 });
      this.freeze = 7;
      return;
    }
    const dir = Math.sign(target.x - p.x) || p.dir;
    const guarded = target.guarding;
    const perfect = guarded && target.guardAge <= 5;
    const heavy = strike.damage > 70;
    const superHit = strike.kind === 'nova';
    const melee = strike === moves.light || strike === moves.follow || strike === moves.finish || strike === moves.air;
    const strength = p.info.power * (melee ? p.info.melee : 1);
    const damage = Math.round(strike.damage * strength * (guarded ? (perfect ? 0 : .15) : 1));
    target.hp = Math.max(guarded ? 1 : 0, target.hp - damage);
    target.recent = 115;
    target.vx = dir * strike.push * (guarded ? .34 : 1);
    if (guarded) {
      target.guardStun = perfect ? 3 : 10;
    } else {
      p.combo = target.stun > 0 ? p.combo + 1 : 1;
      p.comboDamage = (p.combo === 1 ? 0 : p.comboDamage) + damage;
      p.comboTime = 62;
      p.hits++;
      p.best = Math.max(p.combo, p.best);
      if (p.side === 1 && this.mode === 0 && !superHit && (heavy || p.combo > 1)) {
        this.bot.next = this.bot.hold = 0;
        this.bot.recover = this.tick + [70,46,0][this.level];
      }
      target.move = '';
      target.walk = target.age = 0;
      target.stun = strike.stun;
      target.flash = 5;
      if (strike.lift) target.vy = strike.lift;
    }
    if (!superHit) p.energy = Math.min(100, p.energy + (guarded ? 4 : heavy ? 18 : 11));
    target.energy = Math.min(100, target.energy + (perfect ? 13 : guarded ? 3 : strike.energy ?? 9));
    this.freeze = Math.max(this.freeze, guarded ? 3 : heavy ? 7 : 4);
    // 命中火花只影响表现，近身时随伸出的手脚落在敌方轮廓附近。
    const physical = melee || strike===moves.heavy;
    const offset = physical ? clamp(Math.abs(target.x-p.x)-136,0,65) : strike.kind==='pillar'?0:46;
    const height = physical ? (strike===moves.air?149:177) : 134;
    this.event(guarded ? perfect ? 'parry' : 'block' : 'hit', p,
      { x:target.x-dir*offset, y:target.y+height, heavy, damage, superHit, dir, defender:target.side });
  }
}

if (typeof module !== 'undefined') module.exports = { Battle, moves, FPS, MAX_HP };
