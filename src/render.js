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

// 三组图集按逻辑帧切换。以位移驱动步伐，避免命中停顿时原地踏步。
const footfalls = [1,9,10,11];
const pivots = [.59,.59,.62,.61,.61,.54,.53,.5,.5,.59,.58,.58,.55,.55,.55,.59,.51,.49];
function pose(p,match) {
  if(motionAtlas[p.info.id]) return motionPose(p,match);
  if (!p.hp) return p.y || p.vy ? 5 : 17;
  if (match.phase === 'over' && match.winner === p.side && match.age > 25) return 8;
  if (p.stun) return 5;
  if (p.guarding) return 4;
  if (p.counter) return p.age<5 ? 18 : 19;
  const t = p.age;
  switch (p.move) {
    case 'dash': return t < 12 ? 2 : 13;
    case 'air': return t < 4 ? 3 : t <= 16 ? 16 : 3;
    case 'light': return t < 3 ? 13 : t < 10 ? 6 : t < 14 ? 13 : 0;
    case 'follow': return t < 4 ? 12 : t < 12 ? 7 : t < 16 ? 14 : 13;
    case 'heavy': case 'finish': {
      const d = t-moves[p.move].start;
      return d < -5 ? 12 : d < -1 ? 13 : d < 9 ? 7 : d < 15 ? 14 : d < 21 ? 13 : 0;
    }
    case 'ult': return t < 4 ? 18 : t < 9 ? 19 : t < 33 ? 20 : t < 46 ? 21 : 18;
    case 'skill':
      if (p.info.spell === 'dash') return t < 5 ? 12 : t < 16 ? 2 : t < 24 ? 7 : 14;
      if (p.info.spell === 'counter') return t < 29 ? 20 : 21;
      return t < 5 ? 18 : t < 12 ? 19 : t < 26 ? 20 : 21;
    default:
      if (p.y) return 3;
      if (p.landing) return 15;
      if (p.walk) return footfalls[Math.floor(p.stride/39)%4];
      return 0;
  }
}

class BattleView extends StageArt {
  constructor(canvas,stage,background,sprites,portraits,labels,prefs) {
    super();
    this.surfaces=[];
    this.lights=[];
    this.c = canvas.getContext('2d',{alpha:false});
    Object.assign(this,{ stage,background,sprites,portraits,labels,prefs });
    this.palettes = new Map();
    this.reflections = [];
    this.reflectedPose = [];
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
      const ink=motionAtlas[p.info.id] ? inkFor(p.info.id) : null;
      if (e.type==='cast' && e.kind==='pillar') {
        this.add({...e,type:'flame'},20);
      } else if (e.type === 'cast' && e.kind === 'nova' && e.wave === 0) {
        // 多段伤害共用一次召唤，近身命中时也要保留完整的出场动画。
        const distance = Math.abs(match.p[1-p.side].x - p.x);
        this.add({ ...e, type:'summon', speed:p.info.nova.speed, color, distance, index:fighters.indexOf(p.info) },54);
      } else if (e.type === 'hit' || e.type === 'block' || e.type === 'parry') {
        const hit = e.type === 'hit';
        const hue = hit ? (e.heavy ? '#ffbe53' : color) : '#80edff';
        this.shake = hit ? (e.heavy ? 9 : 4) : 2;
        this.add({ ...e, type:'burst',color:hue,ink:hit?ink:null, guarded:!hit },12);
        for(let i=0;i<(e.heavy?13:7);i++) {
          const angle = Math.random()*TAU, v = Math.random()*9+4;
          this.add({ type:'spark', x:e.x, y:e.y, vx:Math.cos(angle)*v, vy:Math.sin(angle)*v, color:i%3?hue:'#ffffff' },9+Math.random()*9);
        }
        if (e.type==='parry') {
          const defender=match.p[e.defender??e.side];
          this.add({type:'tip',side:defender.side,x:defender.x,y:defender.y,dir:defender.dir,
            message:e.counter?'反咒成功':'完美格挡'},31);
        }
      } else if (e.type === 'arc') {
        this.add({...e,color,ink,move:p.move},12);
      } else if (['jump','land','dash'].includes(e.type)) {
        this.add({...e,type:'dust',ink},18);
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
    this.mirror = a.info.id===b.info.id;
    // 墙边为角色留出空间。背景在尽头停止滚动，角色和判定保持同一坐标系。
    const half=800/z;
    const mid=(a.x+b.x)/2;
    const focus=clamp(mid,half-102,1600-half+102);
    this.left = focus-half;
    this.right = focus+half;
    c.save();
    const shake = this.prefs.shake ? this.shake : 0;
    c.fillStyle = '#101231';
    c.fillRect(0,0,1600,900);
    c.translate(800+(Math.random()-.5)*shake,630+(Math.random()-.5)*shake);
    c.scale(z,z);
    c.translate(-focus,-630);
    this.scenery(t,focus,half);
    // 双方同帧必杀只压暗一次背景，光效和幻灵本身保持原有亮度。
    const summons=this.fx.filter(f=>f.type==='summon');
    if(summons.length){
      const shade=Math.max(...summons.map(f=>Math.min(1,(f.t+1)*.18,4*(1-f.t/f.length))));
      c.save();c.globalAlpha=.43*shade;c.fillStyle='#100930';
      c.fillRect(this.left-15,0,this.right-this.left+30,900);c.restore();
    }
    this.lighting(match);
    for (const p of match.p) this.reflection(p,pose(p,match));
    for (const p of match.p) this.shadow(p,pose(p,match));
    for (const f of this.fx) {
      if (f.type==='summon') this.summon(f,summons.length>1);
      if (f.type==='flame') this.flame(f);
    }
    for (const f of this.fx) if (f.type === 'ghost') this.fighter(f.p,f.index,.28*(1-f.t/f.length));
    // 远处的召唤弹道从施法者背后穿过，击中反馈仍放在最上层。
    for (const s of match.shots) if (s.kind==='nova' && s.age) this.shot(s,match.p[s.owner].info);
    const order = a.move && !b.move ? [b,a] : [a,b];
    for (const p of order) this.fighter(p,pose(p,match));
    for (const s of match.shots) if(s.kind!=='nova') this.shot(s,match.p[s.owner].info);
    for (const f of this.fx) if (!['ghost','summon','flame'].includes(f.type)) this.effect(f);
    this.nearField(t);
    for (const p of match.p) if (p.hp) this.tag(p);
    c.restore();
    this.hud(match);
    if (match.cinema) this.cutin(match);
    else if (match.phase === 'intro' || match.phase === 'over') this.banner(match);
  }

  weather(t) {
    const c=this.c;
    if (this.stage.id==='sky') {
      for (let i=0;i<3;i++) {
        const u=(t*.15+i*.37)%1;
        if (u>.24) continue;
        const x=1660-490*i-u*2400, y=30+34*i+u*915;
        const streak=c.createLinearGradient(x,y,x+194,y-74);
        streak.addColorStop(0,'#fffaf0'); streak.addColorStop(1,'#92d6ff00');
        c.globalAlpha=.8*Math.sin(u*Math.PI/.24);
        path(c,[x,y,x+194,y-75,x+2,y+3],streak);
        diamond(c,x,y,7,'#ffffff');
      }
    }
    for (const s of specks) {
      const x = (s.x+t*s.speed)%1600, y = (s.y+t*s.speed*1.55)%900;
      c.globalAlpha = (.54+.29*Math.cos(s.x+t*2))*(y>400 ? .52 : 1);
      if (this.stage.id === 'garden') {
        c.fillStyle = '#ffd2e3'; c.beginPath(); c.ellipse(x+18*Math.sin(y*.01),y,s.size*1.75,s.size*.65,t+s.y,0,TAU); c.fill();
      } else if (this.stage.id==='city') {
        c.fillStyle=this.stage.particle;
        c.fillRect(x,y,s.size*.42,s.size*1.9);
      } else diamond(c,x,y,s.size*.8,this.stage.particle);
    }
    c.globalAlpha=1;
  }

  shadow(p,index) {
    const lift=p.y+footLift(p,index);
    const c = this.c;
    c.save();
    c.translate(p.x,FLOOR+1); c.scale(1,.18);
    flare(c,0,0,156,'#08031c',.94-lift/460);
    if (lift<16) flare(c,0,-6,103,'#060313',.73*(1-lift/16));
    if (p.energy >= 100 || p.move==='skill' || p.move==='ult') {
      c.globalAlpha=.57;
      seal(c,0,0,106,this.mirror ? sides[p.side] : p.info.color,this.frame*.018);
    }
    if (this.mirror) {
      c.globalAlpha=.95;
      circle(c,0,0,87,sides[p.side],6);
      flare(c,0,0,98,sides[p.side],.58);
    }
    c.restore();
  }

  surface(width,height) {
    const layer = typeof OffscreenCanvas!=='undefined' ? new OffscreenCanvas(width,height)
      : typeof document!=='undefined' ? document.createElement('canvas') : new this.c.canvas.constructor(width,height);
    layer.width=width; layer.height=height;
    return layer;
  }

  frameArt(p,index) {
    const info=p.info;
    if(motionAtlas[info.id]){
      const [sx,sy,sw,sh,pivot,h]=motionAtlas[info.id][index];
      const sheet=this.sprites[info.id+'-'+motionParts[Math.floor(index/16)]];
      const texture=this.mirror && p.side ? this.alternate(sheet,4) : sheet;
      const scale=h/sh;
      return {texture,rect:[sx,sy,sw,sh],x:-pivot*scale,w:sw*scale,h};
    }
    const sheet=atlas[info.id], rect=sheet[index];
    const extra=index>=9, signature=index>=18;
    const source=this.sprites[signature ? info.signature : info.id+(extra?'-action':'')];
    const pivot=signature ? spellPivots[info.id][index-18] : pivots[index];
    const scale=(signature ? 300 : extra ? 297 : 303)*info.scale/sheet[signature?18:extra?9:0][3];
    const w=rect[2]*scale, h=rect[3]*scale;
    const texture=this.mirror && p.side ? this.alternate(source,signature?2:3) : source;
    return {texture, rect, x:-w*pivot, w, h};
  }

  // 玻璃台面比木地板反光强。每侧只缓存当前姿势足下的一小段倒影，跳起时与脚分离。
  reflection(p,index) {
    const lift=p.y+footLift(p,index);
    if (lift>=90) return;
    const c=this.c, layer=this.reflections[p.side] ??= this.surface(460,100);
    if (this.reflectedPose[p.side]!==index) {
      this.reflectedPose[p.side]=index;
      const {texture,rect,x,w,h}=this.frameArt(p,index);
      const g=layer.getContext('2d');
      g.clearRect(0,0,460,100);
      g.save();
      g.translate(230,-3);
      g.scale(1,-1);
      g.drawImage(texture,...rect,x,-h,w,h);
      g.restore();
      g.save();
      g.globalCompositeOperation='destination-in';
      g.fillStyle=gradient(g,0,100,['#ffffff','#ffffff59','#ffffff00']);
      g.fillRect(0,0,460,100);
      g.restore();
    }
    c.save();
    c.globalAlpha=({city:.29,sky:.22,garden:.12})[this.stage.id]*(1-lift/90);
    c.translate(Math.round(p.x),FLOOR+Math.round(lift));
    c.scale(p.dir,1);
    c.drawImage(layer,-230,0);
    c.restore();
  }

  // 在独立画布缓存镜像对手的配色，避免每帧重新处理图集。
  alternate(source,rows) {
    if (this.palettes.has(source)) return this.palettes.get(source);
    const {width,height}=source;
    const layer=this.surface(width,height);
    const paint=layer.getContext('2d');
    paint.filter='sepia(.23) hue-rotate(333deg) saturate(1.2) brightness(1.055)';
    paint.drawImage(source,0,0);
    paint.filter='none';
    paint.globalCompositeOperation='source-atop';
    const dye=paint.createLinearGradient(0,0,0,height/rows);
    dye.addColorStop(0,'#ffb06705');
    dye.addColorStop(1,'#ff356653');
    paint.fillStyle=dye;
    for(let i=0;i<rows;i++) {paint.fillRect(0,0,width,height/rows);paint.translate(0,height/rows);}
    this.palettes.set(source,layer);
    return layer;
  }

  fighter(p,index,alpha=1) {
    const c=this.c, info=p.info;
    const art=this.frameArt(p,index);
    const {texture,rect,x,w,h}=art;
    const extended=!!motionAtlas[info.id];
    const hue=this.mirror ? sides[p.side] : info.color;
    c.save();
    c.translate(Math.round(p.x),Math.round(FLOOR-p.y-footLift(p,index)));
    c.scale(p.dir,1);
    c.globalAlpha=alpha;
    if (extended && alpha===1) this.charge(p,index);
    if (!extended && (p.move==='skill' && p.age<12 || p.move==='ult' && p.age<34)) {
      c.save();
      c.globalCompositeOperation='lighter';
      flare(c,0,-148,203,info.glow,.47);
      c.globalAlpha*=.68;
      seal(c,0,-155,146,hue,this.frame*.05);
      c.restore();
    }
    if (p.move==='heavy' && p.age<13) {
      const u=(p.age+1)/13;
      c.save();
      c.translate(-76+u*60,-178);
      c.globalAlpha=u*.8;
      flare(c,0,0,72,'#ffa83a');
      c.rotate(-u);
      diamond(c,0,0,12+u*18,'#fff1aa');
      c.restore();
    }
    if (alpha<1) c.globalCompositeOperation='lighter';
    if (this.mirror) {
      c.shadowColor=sides[p.side]; c.shadowBlur=6;
    }
    if (extended && alpha===1) this.illuminated(p,art,index);
    else {
      if (p.flash>2) c.filter='brightness(1.13) saturate(.94)';
      c.drawImage(texture,...rect,x,-h,w,h);
    }
    c.filter='none';
    c.shadowBlur=0;
    if (p.guarding || p.counter) {
      const color=p.counter?hue:'#96faff';
      c.translate(76,-115); c.scale(.48,1);
      flare(c,0,0,142,color,.31);
      c.globalAlpha*=.78;
      seal(c,0,0,135,color,this.frame*.018);
    }
    c.restore();
  }

  tag(p) {
    const c=this.c, color=sides[p.side];
    c.save();
    c.translate(p.x,FLOOR-p.y-350);
    path(c,[-41,-16,42,-16,34,15,-48,15],'#071125ee',color,2);
    path(c,[-10,19,10,19,0,29],color,'#08112e',1.5);
    text(c,this.labels[p.side],-2,1,22,color,'center','italic 900');
    c.restore();
  }

  // 每张特效图集由四个透明象限组成，最后两个象限供命中和格挡共用。
  magic(index, size, ax = .5) {
    const image = this.sprites['magic'+Math.floor(index/4)], cell = image.width/2;
    this.c.drawImage(image, (index%2)*cell, (Math.floor(index/2)%2)*cell, cell,cell, -size*ax,-size/2,size,size);
  }

  // 以当前实际速度决定尾流方向，提前触墙折返时不需要另计动画时间。
  flyingFan(s){
    const c=this.c, dir=Math.sign(s.vx), age=s.age;
    c.save();
    c.translate(s.x,FLOOR-s.y);
    c.scale(dir,1);
    const length=Math.min(245,Math.max(0,age-1)*19+38);
    for(let i=-1;i<=1;i++){
      const a=age*.24+2*i;
      strokeRibbon(c,-length,Math.sin(a)*44, length+32,-Math.sin(a)*44-i*28,52*i+Math.cos(a)*31,16+9*i,windInk,.83);
    }
    c.save();c.globalCompositeOperation='lighter';
    for(let i=0;i<9;i++){
      const u=(age*.056+i*.275)%1;
      diamond(c,-u*length,Math.sin(i*4+u*4)*42,5*(1-u),i%2?'#77efff':'#fff1a0');
    }
    flare(c,0,0,91,'#41beff',.63);
    c.restore();
    c.rotate(age*.29*dir);
    this.magic(6,144);
    c.strokeStyle='#ffe4a1';
    c.lineWidth=2;
    c.beginPath();c.arc(0,0,57,-1.74,.35);c.stroke();
    diamond(c,54,19,7,'white');
    c.restore();
  }

  ignition(s){
    const c=this.c, amount=1-s.delay/21;
    c.save();
    c.translate(s.x,FLOOR);
    c.scale(1,.235);
    c.globalAlpha=.65+amount*.35;
    flare(c,0,0,168,'#f23612',.44+amount*.42);
    c.rotate(amount*1.5);
    circle(c,0,0,s.radius,'#fff0be',3);
    circle(c,0,0,s.radius+9,'#ff9b36',3);
    for(let i=0;i<12;i++){
      c.rotate(TAU/12);
      path(c,[-9,-83,0,-(i%2?54:26),9,-83,0,-94],'#ff9233c0','#ffe39c',2);
    }
    // 外圈始终标识同一落点，内圈缩完后下一次更新才喷发。
    circle(c,0,0,3+s.delay*4,'#fff8d5',5);
    c.restore();
    c.save();
    c.globalCompositeOperation='lighter';
    for(let i=0;i<10;i++){
      const x=s.x+Math.sin(5.1*i)*92;
      const u=(i*.67+amount)%1;
      c.globalAlpha=amount*(1-u);
      strokeRibbon(c,x,FLOOR,-8*Math.sin(i),-34-147*u,13,5,fireInk);
      diamond(c,x,FLOOR-34-147*u,4,'#ffcd72');
    }
    c.restore();
  }

  // 幻灵在角色后方演出。前景中每一道风刃、每一次重燃仍由对应弹体驱动。
  spirit(f,x,paired){
    const c=this.c,t=f.t,u=t/f.length,id=fighters[f.index].id,ink=inkFor(id);
    const frame=keyAt(t,[5,10,15,23,29,36,44]);
    const img=this.sprites[id+'-spirit'];
    const size=paired?391:id==='qwen'?462:474;
    if(paired){
      // 双方的本体在各自半场相向展翼，只有弹道越过中线。
      const center=(this.left+this.right)*.5;
      const lane=center-f.dir*(244+52*Math.cos(u*Math.PI));
      x=lane+clamp((x-lane)*.16,-26,26);
    }
    const edges=id==='qwen'?[0,440,882,1328,img.width]:[0,441,886,1330,img.width];
    const col=frame%4,sx=edges[col]+1,sy=frame<4?0:452;
    const sw=edges[col+1]-sx-2,sh=frame<4?449:img.height-452;
    const y=FLOOR-340-(paired?86:54)*Math.sin(u*Math.PI*1.2)+Math.max(0,u-.57)*147;
    c.save();
    c.translate(x,y);c.scale(f.dir,1);
    c.globalAlpha=Math.min(1,.32+t*.16,5*(1-u));
    flare(c,0,0,340,ink[1],.49);
    for(let j=0;j<7;j++){
      const offset=Math.sin(.12*t+j)*128;
      strokeRibbon(c,-350+36*j,offset,441-32*j,-offset-10*j,Math.sin(4*j+t*.043)*240,12,ink,.64);
    }
    c.drawImage(img,sx,sy,sw,sh,-size*.5,-size*.5,size,size);
    c.globalCompositeOperation='lighter';
    for(let j=0;j<23;j++){
      const d=(t*.025+.34*j)%1;
      const h=Math.sin(6*d+3*j)*177;
      diamond(c,154-489*d,h,Math.sin(Math.PI*d)*(j%5+3),j%2?ink[1]:'#ffdf9a');
    }
    c.restore();
  }

  // 近战笔锋在判定开始时落到出手高度，攻击者的衣袖与道具仍在最清晰的一层。
  handArc(f){
    const c=this.c, u=f.t/f.length, power=f.heavy, ink=f.ink;
    const reach=power?224:181;
    c.translate(6,f.move==='air'?-122:-174);
    c.globalCompositeOperation='source-over';
    c.globalAlpha*=.94;
    if(f.move==='light'){
      strokeRibbon(c,35,-17,reach,18,12,19,ink);
      strokeRibbon(c,58,8,reach-27,2,-8,5,ink);
    }else{
      c.rotate((power ? .54 : -.52)*(1-u*2));
      for(let i=0;i<3;i++){
        const top=power?125:89;
        const r=reach-14*i;
        c.save();c.translate(-5*i,0);
        const a=power?1:-1;
        c.scale(1,a);
        const paint=gradient(c,-top,top*2,[ink[2],ink[1],ink[0]+'00']);
        c.fillStyle=paint;
        c.beginPath();
        c.moveTo(27,top);
        c.bezierCurveTo(r,top+24,r+86,-top*.77,r-87,-top);
        c.bezierCurveTo(r+55,-top*.25,r-22,top-8,27,top);
        c.fill();c.restore();
        c.globalAlpha*=.66;
      }
    }
    c.globalCompositeOperation='lighter';
    flare(c,reach*.71,-6,81,ink[1],.66);
    for(let i=0;i<7;i++){
      const v=(i*1.14+u)%1;
      diamond(c,reach*.55+Math.sin(Math.PI*v)*64,(v-.5)*(power?227:147),3+3*v,ink[2]);
    }
  }

  charge(p,index){
    if(p.move!=='skill'&&p.move!=='ult') return;
    const c=this.c, wind=p.info.id==='qwen',ink=inkFor(p.info.id);
    const u=p.age/moves[p.move].length;
    c.save();
    c.globalAlpha=Math.min(1,.18+u*4,3*(1-u));
    c.globalCompositeOperation='lighter';
    flare(c,0,-164,217,ink[0],.54);
    for(let i=0;i<12;i++){
      const v=(u*1.4+.21*i)%1, a=i*2+u*4;
      const x=Math.cos(a)*(161-46*v),y=-28-290*v;
      if(wind){
        strokeRibbon(c,x,y,Math.sin(a)*72,-48,-15,6,ink,.72);
      }else{
        c.save();c.translate(x,y);c.rotate(a);
        path(c,[-7,-10,7,-9,6,11,-6,9],'#ffb447af','#fff5b0',1);
        c.restore();
      }
      diamond(c,x,y,3+i%4,ink[2]);
    }
    if(index===57||index===58||index===52) flare(c,68,-251,116,ink[1],.64);
    c.restore();
  }

  summon(f,paired) {
    const c=this.c, u=f.t/f.length;
    const reach=Math.min((f.t+1)*f.speed,f.distance);
    const x=clamp(f.x+f.dir*(reach*.83+110*u),this.left+248,this.right-248);
    if(motionAtlas[fighters[f.index].id]) return this.spirit(f,x,paired);
    c.save();
    c.translate(x,FLOOR-363-30*Math.sin(u*Math.PI));
    c.scale(f.dir,1);
    c.globalAlpha=Math.min(1,.35+u*6,3.5-3.5*u);
    flare(c,0,0,268,f.color,.46);
    c.rotate(-.11+Math.sin(u*3)*.13);
    this.magic(f.index,455);
    c.restore();
  }

  // 柱体按施法事件播放，持续时间与命中、格挡或反击时移除的判定体无关。
  flame(f) {
    const c=this.c, t=f.t, u=t/f.length;
    const index=t<2 ? 0 : t<5 ? 1 : t<12 ? 2 : 3;
    const cut=[[0,358,188],[358,366,535],[724,409,922],[1133,403,1308]][index];
    c.save();
    c.translate(f.x,FLOOR+5);
    c.save();
    c.globalCompositeOperation='lighter';
    c.globalAlpha=Math.min(1,t*.35,3*(1-u));
    flare(c,0,-142,267,'#fa4421',.47);
    for(let i=-1;i<=1;i+=2) {
      const high=Math.min(485,90+34*t);
      strokeRibbon(c,8*i,0,97*i,-high,174*i,19*i,fireInk,.82);
      strokeRibbon(c,50*i,-37,72*i,-high*.7,-163*i,12*i,fireInk,.8);
    }
    c.restore();
    c.globalAlpha=clamp((1-u)*3,0,1);
    c.drawImage(this.sprites.fire,cut[0],0,cut[1],1024,(cut[0]-cut[2])*.66,-958*.66,cut[1]*.66,1024*.66);
    c.globalCompositeOperation='lighter';
    for (let j=0;j<14;j++) {
      const y=-(t*(8+j%6)+j*27)%490;
      const x=Math.sin(1.65*j+t*.084)*(74+37*Math.cos(j));
      diamond(c,x,y,4+(j%3)*2,j%2?'#ffb55f':'#ffe6ba');
    }
    c.scale(1,.15);
    flare(c,0,0,172,'#ff8a39',.73);
    circle(c,0,0,94+u*56,'#ffcc77',4);
    c.restore();
  }

  novaTrail(s,info) {
    const c=this.c, kind=info.spell, n=s.wave, t=s.age;
    const lead=Math.min(1,t/4);
    const y=kind==='wave'?46:kind==='burst'?((n%3)-1)*46:kind==='twin'?(n%2?58:-58):Math.sin(2*n+t*.17)*54;
    c.translate(0,y);
    c.globalAlpha=lead*.93;
    const tail= c.createLinearGradient(-260,0,30,0);
    tail.addColorStop(0,info.glow+'00');
    tail.addColorStop(.7,info.color+'a4');
    tail.addColorStop(1,'#fff6df');
    c.fillStyle=tail;
    c.beginPath();
    c.moveTo(12,0);
    c.quadraticCurveTo(-62,-28,-266,14*Math.sin(n+t*.3));
    c.quadraticCurveTo(-63,18,12,0);
    c.fill();
    c.strokeStyle=tail;
    c.lineWidth=2;
    for(let i=-1;i<=1;i+=2) {
      c.beginPath();
      c.moveTo(1,0);c.bezierCurveTo(-75,i*50,-142,-i*25,-252,i*12);c.stroke();
    }
    flare(c,0,0,56,info.color,.62);
    if(kind==='pillar') {
      c.rotate(Math.PI/2);
      c.drawImage(this.sprites.fire,358,0,366,1024,-36,-38,72,186);
    } else if(kind==='burst') {
      for(let i=0;i<9;i++) {
        c.fillStyle=i%2?'#fff7df':info.color;
        c.fillRect(-i*12,Math.sin(i*13+n)*22,7+i%3*4,5);
      }
      path(c,[0,-23,21,0,0,23,-21,0],info.color,'white',3);
    } else if(kind==='moon'||kind==='fan'||kind==='wave') {
      c.rotate(kind==='fan' ? .12*t : kind==='moon' ? -.65 : -.2);
      this.magic(fighters.indexOf(info),kind==='wave'?144:109);
    } else if(kind==='counter') {
      c.rotate(.1*t+n);
      path(c,[-19,-28,19,-28,19,28,-19,28],info.glow+'e3',info.color,2);
      seal(c,0,0,16,info.color,.12*t);
    } else if(kind==='trap'||kind==='dash') {
      for (let i=0;i<5;i++) {
        const a=t*.16+i*TAU/5;
        c.save(); c.translate(-22+Math.cos(a)*24,Math.sin(a)*24);c.rotate(a);
        path(c,[-20,0,-6,-6,8,-3,13,0,-2,8],info.color,'#ffead8',1.4);
        c.restore();
      }
    } else {
      c.rotate(t*.16+n);
      circle(c,0,0,32,info.color,2);
      diamond(c,0,0,42,n%2?'#ffdeff':'#fff7c1');
      if (kind==='twin') diamond(c,0,42,13,'#ffffff');
    }
    c.globalCompositeOperation='lighter';
    diamond(c,0,0,kind==='orb'?23:14,'#fff9cb');
    flare(c,0,0,27,info.color,.44);
  }

  shot(s,info) {
    const c = this.c, { kind, age, radius:r } = s;
    if(kind==='fan') return this.flyingFan(s);
    if(kind==='pillar' && !age) return this.ignition(s);
    c.save(); c.translate(s.x,FLOOR-s.y);
    if (s.delay > 0) {
      if (kind === 'trap') {
        c.translate(0,s.y); c.scale(1,.25);
        seal(c,0,0,100,info.color,this.frame*.06);
        circle(c,0,0,5+s.delay*4,'#fff4ba',5);
      }
      c.restore();
      return;
    }
    c.scale(s.dir,1);
    const col = info.color;
    if (kind === 'pillar') { c.restore(); return; }
    if (kind === 'trap') {
      c.translate(0,s.y); c.scale(1,.33);
      flare(c,0,0,111,info.glow,.88);
      seal(c,0,0,r+10,col,age*.04);
    } else if (kind === 'nova') {
      this.novaTrail(s,info);
    } else {
      flare(c,0,0,r*1.8,info.glow);
      if (kind !== 'moon') {
        const tail = c.createLinearGradient(-r*3,0,0,0);
        tail.addColorStop(0,info.glow+'00'); tail.addColorStop(1,col);
        for(let i=0;i<6;i++) {
          const y = Math.cos(i*37+age*.27)*r*.83;
          path(c,[-r*(2.1+Math.sin(i)*.9),y,0,-r*.71,r,0,0,r*.71],tail);
        }
      }
      c.globalCompositeOperation = 'lighter';
      if (['moon','wave','twin','counter'].includes(kind)) {
        c.globalCompositeOperation = 'source-over';
        c.rotate(kind === 'moon' ? -.52 : -.15);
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
        if(f.ink){
          for(let i=0;i<9;i++){
            const dx=(i%2?-1:1)*(31+u*(64+13*i)),dy=-Math.sin(Math.PI*u)*(15+i*5);
            if(this.stage.id==='garden') petal(c,dx,dy,6+i%4,u*7+i);
            else diamond(c,dx,dy,3+i%3,this.stage.particle);
          }
        }
        c.scale(1,.2); circle(c,0,0,39+u*140,'#fff2dd',9*inv); break;
      case 'burst': {
        const r=(f.superHit?57:f.heavy?77:50)*(.72+u*.70);
        c.globalCompositeOperation='source-over';
        c.globalAlpha=inv*.87;
        this.magic(f.guarded ? 11 : 10,r*2.1,.62);
        c.globalCompositeOperation='lighter';
        flare(c,0,0,r*.82,f.color,.54);
        c.rotate(-.34);
        for(let i=0;i<6;i++) {
          c.rotate(TAU/6);
          const tip=r*(.84+.47*Math.sin(i*110));
          path(c,[-4,-r*.18,0,-tip,5,-r*.18],i%2 ? '#fff5c4' : f.color);
        }
        break;
      }
      case 'arc': {
        if(f.ink){ this.handArc(f); break; }
        c.globalAlpha*=.46;
        c.translate(18,-152);
        c.rotate(-.63+u*1.46);
        c.scale(1,f.heavy ? 1 : .68);
        const r = f.heavy ? 191 : 155;
        const glow=gradient(c,-r,r*2,[f.color+'00',f.color,'#fff7cd']);
        c.beginPath(); c.arc(0,0,r,-1.29,1.17);
        c.bezierCurveTo(r*.97,r*.61,r*1.07,-r*.46,r*.277,-r*.962);
        c.fillStyle=glow; c.fill();
        c.beginPath(); c.arc(0,0,r,-.64,1.17);
        c.strokeStyle='#fff8ea'; c.lineWidth=3; c.stroke(); break;
      }
      case 'tip':
        c.globalCompositeOperation = 'source-over';
        c.scale(f.dir,1);
        text(c,f.message,0,-406-u*48,23,sides[f.side],'center','900',6);
        break;
    }
    c.restore();
  }

  hud(match) {
    const c = this.c;
    const compact = c.canvas.clientWidth && c.canvas.clientWidth<880;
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
      text(c,energy>=1 ? '必杀就绪' : `${Math.floor(p.energy)}%`,X(492),116,compact?26:21,'#ffdf86',align,'bold',4);
      const ready = p.cooldown <= 0;
      const seconds=(Math.ceil(p.cooldown*10/FPS)/10).toFixed(1);
      const caption=ready ? '就绪' : seconds+' 秒';
      const radius=compact?24:20, width=compact?276:238;
      c.save();
      c.translate(X(142),155);
      c.scale(p.side?-1:1,1);
      path(c,[0,-20,width,-20,width-14,19,0,19],'#0a112be6');
      c.beginPath(); c.arc(0,0,radius,0,TAU);
      c.fillStyle='#0a102d'; c.fill();
      c.save();
      c.clip();
      c.globalAlpha=ready?1:.52;
      this.magic(fighters.indexOf(f),radius*2.14);
      c.restore();
      circle(c,0,0,radius,'#696a89',3);
      c.beginPath();
      c.arc(0,0,radius,-Math.PI/2,-Math.PI/2+TAU*(1-p.cooldown/p.maxCooldown));
      c.strokeStyle=ready?col:'#ffcd7a'; c.lineWidth=3; c.stroke();
      c.restore();
      text(c,f.skill+'  '+caption,X(172),155,compact?27:22,ready?col:'#fff0c8',align,'bold',3);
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
    text(c,match.mode === 2 ? '训练' : `第 ${match.round} 局`,800,101,compact?24:19,'#e5daf7');
    diamond(c,800,130,9,'#ffe4a6');
  }

  clash(match,u) {
    const c=this.c;
    c.save();
    c.fillStyle='#070920bb'; c.fillRect(0,0,1600,900);
    for(const p of match.p) {
      const f=p.info, side=p.side, col=sides[side];
      c.save();
      if (side) {c.translate(1600,0); c.scale(-1,1);}
      const edge=side?[0,265,732,206,869,687,0,636]:[0,265,865,206,728,687,0,636];
      path(c,edge,gradient(c,200,490,[f.glow,'#120f31']),col,5);
      c.clip();
      c.globalAlpha=.32;
      for(let j=0;j<26;j++) {
        const x=((j*321+u*600)%1320)-200,y=215+j*17;
        path(c,[x-295,y+12,x,y,x+240,y-5,x,y+8],col);
      }
      c.globalAlpha=1;
      c.save();
      c.translate(320+u*56,400);
      c.scale(fighters.indexOf(f)%2?-1:1,1);
      c.drawImage(this.portraits[f.id],-f.face[0]*8.4,-f.face[1]*11.2,840,1120);
      c.restore();
      c.fillStyle=gradient(c,492,157,['#09062300','#090623db','#0b0627']);
      c.fillRect(0,492,870,197);
      c.restore();
      const x=side?1230:370;
      text(c,this.labels[side]+'  /  '+f.name,x,550,32,col,'center','italic 900',6);
      text(c,f.ultimate,x,605,44,'#fff1bf','center','900',7);
    }
    path(c,[870,201,794,462,821,449,723,696,792,483,764,499],'#fff5bd');
    c.globalCompositeOperation='lighter';
    flare(c,800,458,105,'#ffb335',.7);
    diamond(c,800,458,36,'#fffde6');
    c.restore();
  }

  cutin(match) {
    const progress=1-match.cinema/match.cinemaLength;
    if (match.casters.length>1) { this.clash(match,progress); return; }
    const c = this.c, p = match.p[match.casters[0]], f = p.info;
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
