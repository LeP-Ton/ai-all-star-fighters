'use strict';

const TAU = Math.PI * 2;
const sides = ['#69f5ff','#ff86ae'];
const specks = Array.from({ length: 116 }, () => ({
  x: Math.random() * 1600, y: Math.random() * 900,
  speed: 4 + Math.random() * 21, size: 1 + Math.random() ** 3 * 5
}));

function diamond(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x,y-r); c.quadraticCurveTo(x+1,y-1,x+r*.86,y);
  c.quadraticCurveTo(x+1,y+1,x,y+r);
  c.quadraticCurveTo(x-1,y+1,x-r*.86,y);
  c.quadraticCurveTo(x-1,y-1,x,y-r);
  c.fill();
}
function flare(c,x,y,r,color,alpha = 1) {
  const g = c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color); g.addColorStop(1,color+'00');
  c.save();
  c.globalAlpha *= alpha; c.fillStyle = g;
  c.fillRect(x-r,y-r,r*2,r*2);
  c.restore();
}
function menuStars(canvas,time) {
  const c = canvas.getContext('2d');
  c.clearRect(0,0,1600,900);
  for (const s of specks) {
    const x = s.x + Math.sin(time*.32+s.y)*10, y = (s.y-time*s.speed+900000)%900;
    const hue = x < 560 ? '#bfdfff' : '#ffe9b0';
    c.globalAlpha = (.54+.42*Math.sin(time*1.8+s.x))*clamp((790-y)/170,0,1);
    if (s.size > 3.5) flare(c,x,y,s.size*3.2,hue,.55);
    diamond(c,x,y,s.size,hue);
  }
  c.globalAlpha = 1;
}

function path(c, points, fill, edge, width=1) {
  c.beginPath();
  c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.stroke(); }
}
function circle(c,x,y,r,edge,width=2) {
  c.beginPath(); c.arc(x,y,r,0,TAU); c.strokeStyle = edge; c.lineWidth = width; c.stroke();
}
function gradient(c,y,h,colors) {
  const g = c.createLinearGradient(0,y,0,y+h);
  colors.forEach((v,i) => g.addColorStop(i/(colors.length-1),v));
  return g;
}
function text(c,str,x,y,size,fill='#ffffff',align='center',font='800',outline=0) {
  c.save(); c.textBaseline = 'middle'; c.textAlign = align;
  c.font = `${font} ${size}px Arial,"Noto Sans SC","Microsoft YaHei",sans-serif`;
  c.lineJoin = 'round';
  if (outline) { c.strokeStyle = '#090b26d9'; c.lineWidth = outline; c.strokeText(str,x,y); }
  c.fillStyle = fill; c.fillText(str,x,y); c.restore();
}
function seal(c,x,y,r,color,spin) {
  c.save();
  c.translate(x,y); c.rotate(spin);
  circle(c,0,0,r,color,2.5);
  circle(c,0,0,r*.88,color,1.4);
  for (let i=0; i<8; i++) {
    c.rotate(TAU/8);
    path(c,[0,-r,r*.19,-r*.45,0,-r*.2,-r*.19,-r*.45],null,color,1.6);
    diamond(c,0,-r*.87,r*.11,'#fffbd9');
  }
  c.restore();
}

// 各动作对应独立手绘姿势。前摇、命中、收招按模拟状态选帧。
function pose(p,match) {
  if (!p.hp) return 5;
  if (match.phase === 'over' && match.winner === p.side && match.age > 25) return 8;
  if (p.stun) return 5;
  if (p.guarding || p.counter) return 4;
  const t = p.age;
  switch (p.move) {
    case 'dash': return t < 12 ? 2 : 1;
    case 'air': return t < 4 ? 3 : t < 15 ? 7 : 3;
    case 'light': case 'follow': return t < 3 ? 1 : t < 12 ? (p.move === 'follow' ? 7 : 6) : 0;
    case 'heavy': case 'finish': return t < moves[p.move].start - 2 ? 4 : t < moves[p.move].start+11 ? 7 : 6;
    case 'ult': return t < 9 ? 8 : t < 39 ? 7 : 1;
    case 'skill':
      if (p.info.spell === 'dash') return t < 5 ? 4 : t < 16 ? 2 : 7;
      return t < 12 ? 8 : t < 28 ? 6 : 1;
    default:
      if (p.y) return 3;
      if (p.walk) return Math.sin(p.idle*.39) > -.24 ? 1 : 0;
      return 0;
  }
}

class BattleView {
  constructor(canvas,stage,background,sprites,portraits,labels,prefs) {
    this.c = canvas.getContext('2d',{alpha:false});
    Object.assign(this,{ stage,background,sprites,portraits,labels,prefs });
    this.clear();
  }

  clear() {
    this.fx = [];
    this.shake = 0;
    this.zoom = 1;
    this.frame = 0;
  }
  add(effect,length) { this.fx.push({ ...effect, t:0, length }); }
  advance(match) {
    this.frame++;
    const [a,b] = match.p;
    const zoom = 1 + clamp((1050-Math.abs(a.x-b.x))/6000,0,.095);
    this.zoom += (zoom-this.zoom)*.06;
    this.shake *= .78;
    this.fx = this.fx.filter(f => ++f.t < f.length);
    for (const e of match.events) {
      const p = match.p[e.side], color = p.info.color;
      if (e.type === 'cast' && e.kind === 'nova' && e.wave === 0) {
        // 五段伤害共用一次召唤，近身命中时也要保留完整的出场动画。
        const distance = Math.abs(match.p[1-p.side].x - p.x);
        this.add({ ...e, type:'summon', color, distance, index:fighters.indexOf(p.info) },54);
      } else if (e.type === 'hit' || e.type === 'block' || e.type === 'parry') {
        const hit = e.type === 'hit';
        const hue = hit ? (e.heavy ? '#ffbe53' : color) : '#80edff';
        this.shake = hit ? (e.heavy ? 13 : 6) : 2;
        this.add({ ...e, type:'burst',color:hue },16);
        for(let i=0;i<(e.heavy?29:15);i++) {
          const angle = Math.random()*TAU, v = Math.random()*15+4;
          this.add({ type:'spark', x:e.x, y:e.y, vx:Math.cos(angle)*v, vy:Math.sin(angle)*v, color:i%3?hue:'#ffffff' },12+Math.random()*16);
        }
        if (e.type === 'parry') this.add({...e,type:'tip',message:'完美格挡'},40);
      } else if (e.type === 'arc') {
        this.add({...e,color},12);
      } else if (['jump','land','dash'].includes(e.type)) {
        this.add({...e,type:'dust'},18);
      } else if (e.type === 'skill') {
        this.add({...e,type:'tip',message:p.info.skill},43);
      } else if (e.type === 'cooldown' || e.type === 'empty') {
        if (!e.side || match.mode === 1) this.add({...e,type:'tip',message:e.type === 'empty' ? '能量不足' : '技能冷却中'},27);
      } else if (e.type === 'ko') this.shake = 16;
    }
    if (!(this.frame%3)) for (const p of match.p) {
      if (p.move === 'dash' || Math.abs(p.walk) > 25)
        this.add({type:'ghost', p:{...p}, index:pose(p,match)},10);
    }
  }

  draw(match) {
    const c = this.c, t = this.frame / FPS, z = this.zoom;
    const [a,b] = match.p;
    const focus = clamp((a.x+b.x)/2,800/z,1600-800/z);
    c.save();
    const shake = this.prefs.shake ? this.shake : 0;
    c.fillStyle = '#101231';
    c.fillRect(0,0,1600,900);
    c.translate(800+(Math.random()-.5)*shake,630+(Math.random()-.5)*shake);
    c.scale(z,z);
    c.translate(-focus,-630);
    c.drawImage(this.background,-6,-4,1612,908);
    c.fillStyle = gradient(c,0,900,['#080a3c77','#1016341f','#1207251a','#150a312a','#0b0b244f']);
    c.fillRect(0,0,1600,900);
    for (const s of specks) {
      const x = (s.x+t*s.speed)%1600, y = (s.y+t*s.speed*1.55)%900;
      c.globalAlpha = .55+.3*Math.cos(s.x+t*2);
      if (this.stage.id === 'garden') {
        c.fillStyle = '#ffccd8'; c.beginPath(); c.ellipse(x,y,s.size*1.65,s.size*.65,t+s.y,0,TAU); c.fill();
      } else diamond(c,x,y,s.size*.8,this.stage.particle);
    }
    c.globalAlpha = 1;
    for (const p of match.p) this.shadow(p);
    for (const f of this.fx) if (f.type === 'summon') this.summon(f);
    for (const f of this.fx) if (f.type === 'ghost') this.fighter(f.p,f.index,.35*(1-f.t/f.length));
    const order = a.move && !b.move ? [b,a] : [a,b];
    for (const p of order) this.fighter(p,pose(p,match));
    for (const s of match.shots) this.shot(s,match.p[s.owner].info);
    for (const f of this.fx) if (f.type !== 'ghost' && f.type !== 'summon') this.effect(f);
    c.restore();
    this.hud(match);
    if (match.cinema) this.cutin(match);
    else if (match.phase === 'intro' || match.phase === 'over') this.banner(match);
  }

  shadow(p) {
    const c = this.c;
    c.save();
    c.translate(p.x,FLOOR+1); c.scale(1,.185);
    flare(c,0,0,162,'#0b0221',.9-p.y/500);
    if (p.energy >= 100 || p.move === 'skill' || p.move === 'ult') {
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = .77;
      seal(c,0,0,129,p.info.color,this.frame*.018);
    }
    c.restore();
  }

  fighter(p,index,alpha=1) {
    const c = this.c, info = p.info, source = atlas[info.id], rect = source[index];
    const scale = 303*info.scale/source[0][3];
    const w = rect[2]*scale, h = rect[3]*scale;
    const bob = !p.walk && !p.y && !p.move && !p.stun ? Math.sin(this.frame*.095+p.side)*2.8 : 0;
    const step = p.walk && !p.move ? Math.abs(Math.sin(p.idle*.39))*7 : 0;
    const anchor = [.59,.59,.62,.61,.61,.54,.53,.5,.5][index];
    c.save();
    c.translate(Math.round(p.x),Math.round(FLOOR-p.y+bob-step));
    c.scale(p.dir,1);
    c.globalAlpha = alpha;
    if (!p.hp) {
      c.translate(0,-60);
      c.rotate(-1.12*(1-clamp(p.y/90,0,1)));
    }
    if (p.move === 'skill' && p.age < 12 || p.move === 'ult') {
      c.globalCompositeOperation = 'lighter';
      flare(c,0,-148,218,info.glow,.78);
      seal(c,0,-155,155,info.color,this.frame*.05);
      c.globalCompositeOperation = 'source-over';
    }
    if (alpha < 1) c.globalCompositeOperation = 'lighter';
    if (p.flash > 2) c.filter = 'brightness(1.9) saturate(.7)';
    c.drawImage(this.sprites[info.id],...rect,-w*anchor,-h,w,h);
    c.filter = 'none';
    if (p.guarding || p.counter) {
      const hue = p.counter ? info.color : '#96faff';
      c.save();
      c.translate(56,-110); c.scale(.52,1);
      flare(c,0,0,150,hue,.42);
      c.globalCompositeOperation = 'lighter';
      seal(c,0,0,138,hue,this.frame*.018);
      c.restore();
    }
    c.restore();
    if (alpha < 1 || p.hp <= 0) return;
    // 同角色镜像对局也能从头顶标识辨认双方。
    const top = FLOOR-p.y-h-46-step;
    c.save();
    c.translate(p.x,top);
    const tag = this.labels[p.side], color = sides[p.side];
    path(c,[-33,-15,35,-15,29,12,-38,12],'#080c29db',color,1.3);
    text(c,tag,0,0,18,color,'center','italic 900');
    path(c,[-8,17,8,17,0,25],color);
    c.restore();
  }

  // 每张特效图集由四个透明象限组成，最后两个象限供命中和格挡共用。
  magic(index, size, ax = .5) {
    const image = this.sprites['magic'+Math.floor(index/4)], cell = image.width/2;
    this.c.drawImage(image, (index%2)*cell, (Math.floor(index/2)%2)*cell, cell,cell, -size*ax,-size/2,size,size);
  }

  summon(f) {
    const c = this.c, u = f.t/f.length;
    const reach = clamp((f.t+1)*41,0,f.distance);
    c.save();
    c.fillStyle = '#09042c';
    c.globalAlpha = Math.min(1,u*6,3-3*u)*.48;
    c.fillRect(0,0,1600,900);
    c.translate(f.x,FLOOR-235);
    c.scale(f.dir,1);
    c.globalAlpha = Math.min(1,.35+u*6,3.5-3.5*u);
    c.translate(reach*.8+165*u,Math.cos(u*5.6)*30);
    flare(c,0,0,305,f.color,.62);
    c.rotate(-.12+Math.sin(u*3)*.19);
    this.magic(f.index,511,.49);
    c.restore();
  }

  shot(s,info) {
    const c = this.c, { kind, age, radius:r } = s;
    c.save(); c.translate(s.x,FLOOR-s.y);
    if (s.delay > 0) {
      if (kind === 'pillar' || kind === 'trap') {
        c.translate(0,s.y); c.scale(1,.25);
        seal(c,0,0,100,info.color,this.frame*.06);
        circle(c,0,0,5+s.delay*4,'#fff4ba',5);
      }
      c.restore();
      return;
    }
    c.scale(s.dir,1);
    const col = info.color;
    if (kind === 'pillar') {
      const h = 548*Math.min(age/3,1);
      c.translate(0,s.y);
      c.fillStyle = gradient(c,-h,h,[info.glow+'00',info.glow+'db',col,'#fff4cf']);
      for(let i=-2;i<=2;i++) path(c,[i*45-42,0,i*35+Math.sin(age+i*15)*48,-h*(.8+.2*Math.cos(i)),i*45+49,0],c.fillStyle);
      c.globalCompositeOperation = 'lighter';
      flare(c,0,-105,190,col);
    } else if (kind === 'trap') {
      c.translate(0,s.y); c.scale(1,.33);
      flare(c,0,0,111,info.glow,.88);
      seal(c,0,0,r+10,col,age*.04);
    } else if (kind === 'nova') {
      const g = c.createLinearGradient(-380,0,60,0);
      g.addColorStop(0,info.glow+'00'); g.addColorStop(.7,info.glow+'dc'); g.addColorStop(1,'#fff');
      const y = Math.sin(2*s.wave+age*.19)*99;
      path(c,[-380,y-50,0,y-25,72,y,0,y+25,-380,y+50],g);
      c.globalCompositeOperation = 'lighter';
      flare(c,0,y,80,col);
      diamond(c,0,y,56,'#fffbe3');
    } else {
      flare(c,0,0,r*1.8,info.glow);
      if (kind !== 'fan' && kind !== 'moon') {
        const tail = c.createLinearGradient(-r*3,0,0,0);
        tail.addColorStop(0,info.glow+'00'); tail.addColorStop(1,col);
        for(let i=0;i<6;i++) {
          const y = Math.cos(i*37+age*.27)*r*.83;
          path(c,[-r*(2.1+Math.sin(i)*.9),y,0,-r*.71,r,0,0,r*.71],tail);
        }
      }
      c.globalCompositeOperation = 'lighter';
      if (['fan','moon','wave','twin','counter'].includes(kind)) {
        c.globalCompositeOperation = 'source-over';
        c.rotate(kind === 'fan' ? age*.24 : kind === 'moon' ? -.52 : -.15);
        this.magic(fighters.indexOf(info),r*2.65);
      } else {
        c.rotate(age*.1); flare(c,0,0,r*1.35,col);
        seal(c,0,0,r,col,age*.03);
        diamond(c,0,0,r*1.3,'#fffbe3');
      }
    }
    c.restore();
  }

  effect(f) {
    const c = this.c, u = f.t/f.length, inv = 1-u;
    c.save();
    c.translate(f.x,FLOOR-f.y); c.scale(f.dir || 1,1);
    c.globalAlpha = inv;
    c.globalCompositeOperation = 'lighter';
    switch (f.type) {
      case 'spark':
        c.translate(f.vx*f.t, -f.vy*f.t+.28*f.t*f.t);
        c.rotate(Math.atan2(-f.vy+.56*f.t,f.vx));
        path(c,[0,-3,-47*inv,0,0,3,10,0],f.color);
        break;
      case 'dust':
        c.scale(1,.2); circle(c,0,0,39+u*140,'#fff2dd',9*inv); break;
      case 'burst': {
        const r = (f.heavy ? 141 : 91)*(.52+u);
        c.globalCompositeOperation = 'source-over';
        this.magic(f.damage > 25 ? 10 : 11, r*2.4,.68);
        c.globalCompositeOperation = 'lighter';
        flare(c,0,0,r*1.6,f.color);
        circle(c,0,0,r*1.14,f.color,5*inv);
        for (let i=0;i<9;i++) {
          c.rotate(TAU/9);
          path(c,[-14,0,0,-r*(1+.44*Math.sin(i*170)),13,0],i%2 ? '#ffffef' : f.color);
        }
        break;
      }
      case 'arc': {
        c.translate(33,-141);
        c.rotate(-.63+u*1.46);
        c.scale(1,f.heavy ? 1 : .68);
        const r = f.heavy ? 209 : 167;
        c.beginPath(); c.arc(0,0,r,-1.29,1.17);
        c.quadraticCurveTo(r*1.29,0,r*.28,-r*.96);
        c.fillStyle = f.color; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(); break;
      }
      case 'tip':
        c.globalCompositeOperation = 'source-over';
        c.scale(f.dir,1);
        text(c,f.message,0,-390-u*48,23,sides[f.side],'center','900',6);
        break;
    }
    c.restore();
  }

  hud(match) {
    const c = this.c;
    c.fillStyle = gradient(c,0,196,['#050821e6','#08091c80','#0a0c1b00']);
    c.fillRect(0,0,1600,196);
    c.fillStyle = gradient(c,775,125,['#06092200','#070b20e0']);
    c.fillRect(0,775,1600,125);
    for (const p of match.p) {
      const col = sides[p.side], f = p.info;
      const X = n => p.side ? 1600-n : n;
      const align = p.side ? 'right' : 'left';
      c.save();
      if (p.side) { c.translate(1600,0); c.scale(-1,1); }
      const hp = p.hp/MAX_HP, energy = p.energy/100;
      const colors = hp < .26 ? ['#ffe2bf','#ff674e','#aa1234'] :
        p.side ? ['#ffebce','#ff87a2','#da305f'] : ['#e0ffff','#43e9ee','#1384c5'];
      path(c,[118,58,720,58,694,99,109,99],'#101532ed','#d9d5fae8',2);
      c.save();
      path(c,[120,63,710,63,690,94,114,94],'#151326');
      c.clip();
      c.fillStyle = '#ffb651'; c.fillRect(120,63,592*p.trail/MAX_HP,32);
      c.fillStyle = gradient(c,63,33,colors);
      c.fillRect(120,63,hp*592,32);
      c.fillStyle = '#fff6'; c.fillRect(120,64,hp*592,3);
      c.fillStyle = '#15244561';
      for(let i=1;i<=9;i++) c.fillRect(120+59*i,87,1.6,8);
      c.restore();
      path(c,[123,106,485,106,475,120,115,120],'#080f27','#b9ab8a',1.5);
      c.fillStyle = gradient(c,108,10,['#fff4b5','#ffb740']);
      c.fillRect(122,108,energy*352,10);
      for(let i=1;i<4;i++) { c.fillStyle = '#28203a'; c.fillRect(122+88*i,108,2,10); }
      if (energy >= 1) {
        c.globalCompositeOperation = 'lighter';
        flare(c,470,113,32,'#ffd050',.78);
        c.globalCompositeOperation = 'source-over';
      }
      if (match.mode !== 2) for(let i=0;i<match.wins;i++){
        const x = 674-32*i;
        path(c,[x,104,x+11,115,x,126,x-11,115],i<match.score[p.side] ? '#ffda75' : '#19182e','#ffe6a3',2);
        if (i<match.score[p.side]) diamond(c,x,115,7,'#fff');
      }
      path(c,[27,22,152,22,118,142,27,142],'#14182a',col,3);
      c.save();
      path(c,[32,27,145,27,114,137,32,137],f.glow);
      c.clip();
      const art = this.portraits[f.id], flip = fighters.indexOf(f)%2 ? -1 : 1;
      c.translate(82,81); c.scale(flip,1);
      c.drawImage(art,-2.08*f.face[0],-2.78*f.face[1],208,278);
      c.restore();
      c.restore();
      const label = this.labels[p.side];
      text(c,label,X(166),37,23,col,align,'italic 900',4);
      text(c,f.name,X(label.length === 2 ? 215 : 233),35,34,'#ffffff',align,'italic 900',5);
      text(c,Math.ceil(p.hp),X(694),37,22,'#f2f1ff',p.side?'left':'right','italic bold',4);
      text(c,energy>=1 ? '必杀就绪' : `${Math.floor(p.energy)}%`,X(492),115,17,'#ffdf86',align,'bold',4);
      const ready = p.cooldown <= 0;
      text(c,`${f.skill}  ${ready ? '◆ 就绪' : (p.cooldown/60).toFixed(1)+' 秒'}`,X(145),143,17,ready?col:'#e5e4f9',align,'bold',4);
      if (p.comboTime > 0 && (p.combo>1 || match.mode===2)) {
        const x = X(175);
        c.save();
        c.globalAlpha = Math.min(1,p.comboTime*.09);
        text(c,String(p.combo),x,250,86,'#fff1bc','center','italic 900',10);
        text(c,'连击',x+88,264,31,col,'center','italic 900',7);
        text(c,p.comboDamage+' 伤害',x+32,310,24,'white','center','bold',5);
        c.restore();
      }
    }
    path(c,[708,12,892,12,880,61,849,115,800,131,751,115,720,61],'#111434ea','#efd69d',2);
    path(c,[724,18,876,18,854,78,800,118,746,78],null,'#ffda8e41',1);
    const low = match.time <= 600 && match.mode !== 2;
    text(c,match.mode === 2 ? '∞' : Math.ceil(match.time/FPS).toString().padStart(2,'0'),800,57,63,low?'#ff796f':'#ffedc4','center','italic 900',4);
    text(c,match.mode === 2 ? '训练' : `第 ${match.round} 局`,800,101,18,'#e5daf7');
    diamond(c,800,130,9,'#ffe4a6');
  }

  cutin(match) {
    const c = this.c, p = match.p[match.caster], f = p.info, progress = 1-match.cinema/49;
    const flip = fighters.indexOf(f)%2 !== p.side ? -1 : 1;
    c.save();
    c.globalAlpha = Math.min(1,match.cinema/7,progress*10+.2);
    c.fillStyle = '#04021cbf'; c.fillRect(0,0,1600,900);
    c.save();
    path(c,[0,304,1600,217,1600,604,0,691],gradient(c,255,440,['#080520',f.glow,'#140c2b']),'#ffedbc',6);
    c.clip();
    c.globalCompositeOperation = 'lighter';
    for(let i=0;i<47;i++){
      const x = (i*461+progress*2100)%2200-310, y = 237+i*10;
      path(c,[x-530,y+18,x+60,y,x-120,y+8],f.color+'87');
    }
    c.globalCompositeOperation = 'source-over';
    c.translate(p.side ? 1188+progress*85 : 412-progress*85,450);
    c.scale(flip,1);
    c.drawImage(this.portraits[f.id],-f.face[0]*9.4,-f.face[1]*12.53,940,1253);
    c.restore();
    const x = p.side ? 442 : 1158;
    text(c,f.name,x,385,56,f.color,'center','italic 900',7);
    text(c,f.ultimate,x,480,68,'#fff2c4','center','italic 900',9);
    c.restore();
  }

  banner(match) {
    const c = this.c, t = match.age, intro = match.phase === 'intro';
    const first = intro && t < 72;
    const label = first ? `第 ${match.round} 局` : intro ? '开 战' : match.winner < 0 ? '平 局' : match.time > 0 ? 'K.O.' : '时间到';
    const age = first ? t : intro ? t-72 : t;
    const length = first ? 72 : intro ? 32 : 116;
    c.save();
    c.globalAlpha = Math.min(1,(length-age)/9,.26+age/6);
    c.translate(800,first ? 355 : 390);
    c.scale(1+Math.max(0,8-age)*.05,1+Math.max(0,8-age)*.05);
    const shadow = c.createLinearGradient(-620,0,620,0);
    shadow.addColorStop(0,'#130d3500'); shadow.addColorStop(.5,'#120a32d9'); shadow.addColorStop(1,'#130d3500');
    path(c,[-620,-37,620,-108,620,37,-620,108],shadow);
    for(const d of [-1,1]){
      path(c,[d*180,-d*9,d*420,-d*11,d*181,-d*16],'#ffe2ac');
      diamond(c,d*201,-d*12,14,'#fffac7');
    }
    const g = gradient(c,-55,113,['#fff9ed','#fff6c4','#ffc053','#fff1a4']);
    text(c,label,0,1,first?88:111,g,'center','italic 900',12);
    if (!intro && match.winner>=0 && t>34)
      text(c,match.p[match.winner].info.name+'   获胜',0,104,34,'#fff','center','italic 900',7);
    c.restore();
  }
}
