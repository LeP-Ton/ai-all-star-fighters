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

const pose=motionPose;

// 仅调整镜头里的站位。交叉跳过头顶时平滑归零，避免换边瞬间左右抖动。
function closeWeight(a,b,reach=100){
  const u=clamp((128+reach-Math.abs(a.x-b.x))/reach,0,1);
  const v=clamp(Math.abs(a.x-b.x)/90,0,1);
  return u*u*(3-2*u)*v*v*(3-2*v);
}

function stagedPair(pair){
  const [a,b]=pair;
  const pressure=p=>moves[p.move]?.damage ? clamp(Math.min(p.age/moves[p.move].start,(moves[p.move].length-p.age)/6),0,1):0;
  const trade=29*Math.min(pressure(a),pressure(b));
  const lift=Math.min(9,Math.abs(a.y-b.y)/17);
  // 双方同时伸展时从更远处开始调整，保证两人走近时画面间距不会反增。
  const proximity=closeWeight(a,b,100+trade*3+lift);
  if(!proximity) return pair;
  const highPass=clamp((128-Math.abs(a.x-b.x))*.5,0,17);
  const shift=Math.sign(b.x-a.x)*proximity*(25+trade+lift+highPass);
  return [{...a,x:a.x-shift,proximity},{...b,x:b.x+shift,proximity}];
}

// 近身火花落在拳脚和防守者之间。远程弹、反咒和火柱仍在各自的命中点爆开。
function impactPoint(e,pair,staged){
  const target=pair[e.defender];
  if(!target) return e;
  const dy=Math.round(e.y-target.y);
  if(dy!==177 && dy!==149) return e;
  const close=closeWeight(...pair);
  if(dy===149){
    const actor=staged[e.side], defender=staged[e.defender];
    const gap=e.type==='hit'?59:86;
    const drop=actor.y-defender.y;
    const height=drop>128 ? clamp(drop+34,167,255) : clamp(drop+98,120,226);
    return {...e,close,x:defender.x-e.dir*gap,y:defender.y+height};
  }
  if(!close) return e;
  const gap=Math.abs(target.x-e.x);
  return {...e,close,x:target.x-e.dir*(gap+(49-gap)*close),y:e.y-14*close};
}

class BattleView extends SpellArt {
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
  add(effect,length) {
    // 反击会在技能名消失前触发，同侧的成功提示接替上一条。
    if(effect.type==='tip') this.fx=this.fx.filter(f=>f.type!=='tip'||f.side!==effect.side);
    this.fx.push({ ...effect, t:0, length });
  }
  advance(match) {
    this.frame++;
    const [a,b] = match.p;
    const zoom = 1 + clamp((1050-Math.abs(a.x-b.x))/6000,0,.095);
    this.zoom += (zoom-this.zoom)*.06;
    this.shake *= .78;
    this.fx = this.fx.filter(f => ++f.t < f.length);
    const staged=stagedPair(match.p);
    for(const f of this.fx){
      const actor=staged[f.side];
      if(f.type==='arc' && f.move==='air' && actor.move==='air' && f.t<9){
        f.x=actor.x; f.y=actor.y;
      }
    }
    for (const e of match.events) {
      const p = match.p[e.side], color = p.info.color;
      const ink=inkFor(p.info.id);
      if (e.type==='cast' && e.kind==='pillar') {
        this.add({...e,type:'flame'},20);
      } else if (e.type === 'cast' && e.kind === 'nova' && e.wave === 0) {
        // 多段伤害共用一次召唤，近身命中时也要保留完整的出场动画。
        const distance = Math.abs(match.p[1-p.side].x - p.x);
        this.add({ ...e, type:'summon', speed:p.info.nova.speed, distance, index:fighters.indexOf(p.info) },54);
      } else if (e.type === 'hit' || e.type === 'block' || e.type === 'parry') {
        const hit = e.type === 'hit';
        const hue = hit ? (e.heavy ? '#ffbe53' : color) : '#80edff';
        this.shake = hit ? (e.heavy ? 9 : 4) : 2;
        const point=impactPoint(e,match.p,staged);
        this.add({ ...point, type:'burst',color:hue,ink:hit||e.counter?ink:null, guarded:!hit },12);
        for(let i=0;i<(e.heavy?13:7);i++) {
          const angle = Math.random()*TAU, v = (Math.random()*9+4)*(1-(point.close||0)*.31);
          this.add({ type:'spark', x:point.x, y:point.y, close:point.close, vx:Math.cos(angle)*v, vy:Math.sin(angle)*v, color:i%3?hue:'#ffffff' },9+Math.random()*9);
        }
        if (e.type==='parry') {
          const defender=match.p[e.defender??e.side];
          this.add({type:'tip',side:defender.side,x:defender.x,y:defender.y,dir:defender.dir,
            message:e.counter?'反咒成功':'完美格挡'},31);
        }
      } else if (e.type === 'arc') {
        this.add({...e,x:staged[p.side].x,color,ink,kind:p.info.spell,move:p.move,
          dive:p.move==='air' && [69,70].includes(pose(p,match))},12);
      } else if (['jump','land','dash'].includes(e.type)) {
        this.add({...e,x:staged[p.side].x,type:'dust',ink},18);
      } else if (e.type === 'skill') {
        this.add({...e,type:'tip',message:p.info.skill},43);
      } else if (e.type === 'cooldown' || e.type === 'empty') {
        if (!e.side || match.mode === 1) this.add({...e,type:'tip',message:e.type === 'empty' ? '能量不足' : '技能冷却中'},27);
      } else if (e.type === 'ko') this.shake = 16;
    }
    if (!(this.frame%3)) for (const p of staged) {
      if (p.move === 'dash' || Math.abs(p.walk) > 25)
        this.add({type:'ghost', p:{...p}, index:pose(p,match)},10);
    }
  }

  draw(match) {
    const c = this.c, t = this.frame / FPS, z = this.zoom;
    const pair=stagedPair(match.p);
    const [a,b]=pair;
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
    this.lighting(match,pair);
    for (const p of pair) this.reflection(p,pose(p,match));
    for (const p of pair) this.shadow(p,pose(p,match));
    for (const f of this.fx) {
      if (f.type==='summon') this.summon(f,summons.length>1);
      if (f.type==='flame') this.flame(f);
    }
    for (const f of this.fx) if (f.type === 'ghost') this.fighter(f.p,f.index,.28*(1-f.t/f.length));
    // 远处的召唤弹道从施法者背后穿过，击中反馈仍放在最上层。
    for (const s of match.shots) if (s.kind==='nova' && s.age) this.shot(s,match.p[s.owner].info);
    // 大面积挥击留在人物后景。重合处只在前景人物的边缘加背衬，保留衣料纹理。
    for(const f of this.fx) if(f.type==='arc') this.effect(f);
    const front=a.move && !b.move ? a : b, rear=front===a?b:a;
    this.fighter(rear,pose(rear,match));
    this.fighter(front,pose(front,match),1,true);
    if(moves[front.move]?.damage && moves[rear.move]?.damage && front.dir!==rear.dir){
      this.crossGuard(rear,front,pose(rear,match));
    }
    for(const p of pair) if(p.guarding||p.counter) this.ward(p,pair[1-p.side]);
    for (const s of match.shots) if(s.kind!=='nova') this.shot(s,match.p[s.owner].info);
    for (const f of this.fx) if (!['ghost','summon','flame','arc'].includes(f.type)) this.effect(f);
    this.nearField(t);
    const spread=summons.reduce((v,f)=>Math.max(v,Math.min(1,(f.t+1)/10,(f.length-f.t)/10)),0);
    for (const p of pair) if (p.hp){
      const other=pair[1-p.side];
      // 低位选手的名牌向外避让，不能盖住越顶的脚尖、武器或脸。
      const evade=clamp((other.y-p.y-21)/94,0,1)*clamp((373-Math.abs(p.x-other.x))/139,0,1);
      this.tag(p,Math.max(spread,evade));
    }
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
        c.fillRect(x,(y+t*(188+s.speed*7))%900,.65+s.size*.1,s.size*3.5);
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
    const [sx,sy,sw,sh,pivot,h]=motionAtlas[info.id][index];
    const sheet=this.sprites[info.id+'-'+motionParts[Math.floor(index/16)]];
    const texture=this.mirror && p.side ? this.alternate(sheet,4) : sheet;
    const scale=h/sh;
    return {texture,rect:[sx,sy,sw,sh],x:-pivot*scale,w:sw*scale,h};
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

  fighter(p,index,alpha=1,front=false) {
    const c=this.c, info=p.info;
    const art=this.frameArt(p,index);
    const {texture,rect,x,w,h}=art;
    c.save();
    c.translate(Math.round(p.x),Math.round(FLOOR-p.y-footLift(p,index)));
    c.scale(p.dir,1);
    c.globalAlpha=alpha;
    if(alpha===1) this.charge(p,index);
    if (p.move==='heavy' && p.age<13) {
      const u=(p.age+1)/13;
      c.save();
      c.translate(-76+u*60,-178);
      c.globalAlpha=u*.8;
      flare(c,0,0,72,inkFor(info.id)[1]);
      c.rotate(-u);
      diamond(c,0,0,12+u*18,'#fff1aa');
      c.restore();
    }
    if (alpha<1) c.globalCompositeOperation='lighter';
    if (this.mirror) {
      c.shadowColor=sides[p.side]; c.shadowBlur=6;
    }
    if(alpha===1) this.illuminated(p,art,index,front);
    else c.drawImage(texture,...rect,x,-h,w,h);
    c.shadowBlur=0;
    c.restore();
  }

  // 两边同时前倾时，让各自靠近躯干的半边保持在上层。
  // 复用刚绘好的受光表面，仅在两人中线附近用窄渐变衔接武器。
  crossGuard(rear,front,index){
    const layer=this.surfaces[rear.side].output;
    const {x,w,h}=this.frameArt(rear,index), mid=(front.x-rear.x)*rear.dir/2;
    if(!layer || mid<0 || x+w<=mid) return;
    const over=this.contactLayer??=this.surface(420,350);
    const g=over.getContext('2d');
    g.globalCompositeOperation='copy';
    g.drawImage(layer,0,0,w,h);
    g.globalCompositeOperation='destination-in';
    const fade=g.createLinearGradient(mid-x-6,0,mid-x+6,0);
    fade.addColorStop(0,'#fff');fade.addColorStop(1,'#fff0');
    g.fillStyle=fade;g.fillRect(0,0,w,h);
    const c=this.c;
    c.save();
    c.translate(Math.round(rear.x),Math.round(FLOOR-rear.y-footLift(rear,index)));
    c.scale(rear.dir,1);
    c.drawImage(over,0,0,w,h,x,-h,w,h);
    c.restore();
  }

  // 护盾末层绘制，避免出手的前臂完全盖住防守提示。贴身时缩窄至两人交界。
  ward(p,rival){
    const c=this.c, weight=p.proximity||0;
    c.save();
    c.translate(Math.round(p.x),Math.round(FLOOR-p.y));
    c.scale(p.dir,1);
    if(p.counter) this.counterWard(p);
    else {
      const color='#96faff';
      const overhead=clamp((rival.y-88)/99,0,1)*clamp((315-Math.abs(rival.x-p.x))/88,0,1);
      c.translate(102-14*weight,-133-38*overhead);
      c.rotate(-.38*overhead);
      c.scale(.38-.14*weight,1-.22*weight);
      flare(c,0,0,142,color,.22);
      c.globalAlpha=p.guardStun?.87:.65;
      seal(c,0,0,135,color,this.frame*.018);
    }
    c.restore();
  }

  tag(p,spread) {
    const c=this.c, color=sides[p.side];
    c.save();
    const shift=clamp(p.x-p.dir*spread*92,this.left+54,this.right-54);
    c.translate(shift,FLOOR-p.y-357);
    path(c,[-41,-16,42,-16,34,15,-48,15],'#071125ee',color,2);
    path(c,[-10,19,10,19,0,29],color,'#08112e',1.5);
    text(c,this.labels[p.side],-2,1,22,color,'center','italic 900');
    c.restore();
  }

  // 四列三行，最后两格供命中和格挡共用。
  magic(index, size, ax = .5) {
    const image = this.sprites.impacts, cell = image.width/4;
    this.c.drawImage(image, (index%4)*cell, Math.floor(index/4)*cell, cell,cell, -size*ax,-size/2,size,size);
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
    const size=paired?413:['grok','deepseek','wenxin','gpt'].includes(id)?505:id==='qwen'?462:474;
    if(paired){
      // 双方的本体在各自半场相向展翼，只有弹道越过中线。
      const center=(this.left+this.right)*.5;
      const lane=center-f.dir*(244+52*Math.cos(u*Math.PI));
      x=lane+clamp((x-lane)*.16,-26,26);
    }
    const [sx,sy,sw,sh]=spiritRect(id,img,frame);
    const rise=id==='deepseek'?61:id==='kimi'?48:id==='grok'?-30:0;
    const y=FLOOR-340-(paired?86:54)*Math.sin(u*Math.PI*1.2)-rise*Math.sin(u*Math.PI)+Math.max(0,u-.57)*147;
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
      shard(c,fighters[f.index].spell,154-489*d,h,Math.sin(Math.PI*d)*(j%6+4),t*.1+j,ink);
    }
    c.restore();
  }

  // 近战笔锋在判定开始时落到出手高度，攻击者的衣袖与道具仍在最清晰的一层。
  airArc(f){
    const c=this.c, u=f.t/f.length, ink=f.ink;
    const book=f.kind==='pillar',endX=(book?139:182)-u*23;
    const endY=f.dive?-39+u*52:(book?-98:-112)+u*(book?137:108);
    // 前段亮弧横扫，后段随足尖折向下方，末端碎片沿挥击切线飞离。
    c.globalCompositeOperation='source-over';
    const startX=book?4:-96, startY=book?-308:-204;
    const bend=(book?-116:103)*(1-.4*u);
    for(let i=0;i<3;i++){
      const x=startX+i*16,y=startY+i*9;
      strokeRibbon(c,x,y,endX-x-i*12,endY-y+i*7,bend+i*14,i===0?24:6,ink,i===0?.94:.7);
    }
    c.globalCompositeOperation='lighter';
    flare(c,endX,endY,49,ink[1],.47);
    for(let i=0;i<7;i++){
      const k=(u+i*.137)%1;
      shard(c,f.kind,endX-130*k,endY+56*Math.sin(k*2.8)-60*k,3+3*k,i+u*5,ink);
    }
  }

  handArc(f){
    if(f.move==='air') return this.airArc(f);
    const c=this.c, u=f.t/f.length, power=f.heavy, ink=f.ink;
    const reach=power?224:181;
    c.translate(6,-174);
    c.globalCompositeOperation='source-over';
    c.globalAlpha*=.94;
    if(f.kind==='twin'||f.kind==='dash'){
      for(let j=-1;j<=1;j++) strokeRibbon(c,12,60+j*25,reach,-95,66+j*14,15,ink);
    }else if(f.move==='light'){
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
      shard(c,f.kind,reach*.55+Math.sin(Math.PI*v)*64,(v-.5)*(power?227:147),4+5*v,i+v*6,ink);
    }
  }

  charge(p,index){
    if(p.move!=='skill'&&p.move!=='ult') return;
    if(!['qwen','claude'].includes(p.info.id)) return this.casting(p,index);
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
    const u=f.t/f.length;
    const reach=Math.min((f.t+1)*f.speed,f.distance);
    const x=clamp(f.x+f.dir*(reach*.83+110*u),this.left+248,this.right-248);
    this.spirit(f,x,paired);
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
    } else if(kind==='fan'){
      c.rotate(.12*t);
      this.magic(fighters.indexOf(info),109);
    } else {
      const ink=inkFor(info.id);
      for(let i=0;i<5;i++){
        const v=(t*.071+.19*i)%1;
        shard(c,kind,-v*176,Math.sin(i*7+n+v*3)*34,Math.sin(v*Math.PI)*11,t*.2+i,ink);
      }
      if(kind==='moon') c.rotate(.46);
      if(kind==='twin'&&n%2) c.scale(1,-1);
      this.emblem(kind,kind==='wave'?146:kind==='burst'?75:kind==='dash'?126:94);
    }
    c.globalCompositeOperation='lighter';
    flare(c,0,0,27,info.color,.44);
  }

  shot(s,info){
    const c=this.c;
    if(s.kind==='fan') return this.flyingFan(s);
    if(s.kind==='pillar') return s.age?undefined:this.ignition(s);
    if(!s.age&&s.kind!=='trap') return;
    c.save();
    c.translate(s.x,FLOOR-s.y);c.scale(s.dir,1);
    if(s.kind==='nova') this.novaTrail(s,info);
    else this.missile(s,info);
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
        if(f.close) c.scale(1-f.close*.4,1-f.close*.26);
        path(c,[0,-3,-47*inv,0,0,3,10,0],f.color);
        break;
      case 'dust':
        for(let i=0;i<9;i++){
          const dx=(i%2?-1:1)*(31+u*(64+13*i)),dy=-Math.sin(Math.PI*u)*(15+i*5);
          if(this.stage.id==='garden') petal(c,dx,dy,6+i%4,u*7+i);
          else if(this.stage.id==='city') shard(c,'wave',dx,dy,3+i%4,i,f.ink);
          else diamond(c,dx,dy,3+i%3,this.stage.particle);
        }
        c.scale(1,.2); circle(c,0,0,39+u*140,'#fff2dd',9*inv); break;
      case 'burst': {
        if(f.close) c.scale(1-f.close*.24,1-f.close*.24);
        const r=(f.guarded?48:f.superHit?54:f.heavy?70:49)*(.72+u*.70);
        c.globalCompositeOperation='source-over';
        c.globalAlpha=inv*(f.guarded?.72:.84);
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
      case 'arc': this.handArc(f); break;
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
