'use strict';

// 所有投光位置均为场景坐标。技能判断由战斗引擎完成，这里只消费其事件和有效弹体。
const materials={
  garden:{sky:'#ffcc86',bounce:'#ff7353',shade:'#352152',shine:.68},
  sky:{sky:'#fff3ff',bounce:'#91c5ff',shade:'#333075',shine:.86},
  city:{sky:'#77ecff',bounce:'#fa58d7',shade:'#221852',shine:1}
};
const windInk=['#164cbe','#49deff','#eeffff'];
const fireInk=['#c22814','#ff9743','#fff6aa'];

const palettes={
  qwen:windInk,claude:fireInk,
  gpt:['#5d27ce','#bf8bff','#fff6bf'],gemini:['#753deb','#ff88ea','#ceffff'],
  grok:['#590738','#fa225b','#ffdcad'],deepseek:['#0b52c4','#28dafe','#f4ffff'],
  glm:['#421473','#cf76ff','#ffe2ae'],kimi:['#6533ba','#c1acff','#fff2ac'],
  wenxin:['#005e76','#27e5be','#fff7cd'],seed:['#5d35dd','#28faff','#fff5ff']
};
function inkFor(id){
  return palettes[id];
}
function petal(c,x,y,r,a){
  c.save();
  c.translate(x,y);
  c.rotate(a);
  c.scale(r,r*(.4+.55*Math.abs(Math.sin(a))));
  c.beginPath();
  c.moveTo(-1,0);c.quadraticCurveTo(-.3,-.95,.87,-.42);
  c.lineTo(.7,-.09);c.lineTo(1,.08);c.quadraticCurveTo(.25,.92,-1,0);
  c.fillStyle='#ffd8ea';c.fill();
  c.fillStyle='#f392b8';
  c.beginPath();c.moveTo(-1,0);c.quadraticCurveTo(-.18,.11,1,.08);c.quadraticCurveTo(.25,.92,-1,0);c.fill();
  c.restore();
}

// 一束由两条共用端点的贝塞尔曲线围成的笔锋，按运动切线收尖。
function strokeRibbon(c,x,y,dx,dy,bend,thickness,inks,opacity=1){
  const nx=-dy/Math.hypot(dx,dy), ny=dx/Math.hypot(dx,dy);
  const color=c.createLinearGradient(x,y,x+dx,y+dy);
  color.addColorStop(0,inks[0]+'00');color.addColorStop(.55,inks[1]);color.addColorStop(1,inks[2]);
  c.save();c.globalAlpha*=opacity;
  c.beginPath();c.moveTo(x,y);
  c.quadraticCurveTo(x+dx*.57+nx*bend,y+dy*.57+ny*bend,x+dx,y+dy);
  c.quadraticCurveTo(x+dx*.66+nx*(bend+thickness),y+dy*.66+ny*(bend+thickness),x,y);
  c.fillStyle=color;c.fill();c.restore();
}

class StageArt {
  skyline(t,sky){
    const c=this.c;
    c.save();
    c.globalCompositeOperation='lighter';
    if(sky){
      // 星轨与月轮同层。让星芒沿金环慢慢移动，不穿过战斗区域。
      for(let i=0;i<4;i++){
        const a=t*.108+Math.PI*i/2;
        const x=801+Math.cos(a)*186,y=224+Math.sin(a)*185;
        diamond(c,x,y,6+3*Math.sin(a*9),'#fff6d7');
        flare(c,x,y,27,'#ffe39b',.51);
      }
      flare(c,794,557,291,'#ffd7a3',.18);
    }else{
      for(let i=0;i<4;i++){
        const x=((t*(67+i*23)+i*397)%1840)-120,y=325+i*44-x*.049;
        const ink=i%2?palettes.seed:palettes.gemini;
        strokeRibbon(c,x-53,y+3,58,-3,0,3,ink,.82);
        flare(c,x,y,10,ink[1],.67);
      }
      flare(c,1264,282,86,'#f357ce',.21+.09*Math.sin(t*3));
    }
    c.restore();
  }

  ripples(t){
    const c=this.c;
    c.save();
    for(let i=0;i<32;i++){
      const u=(t*(1.5+i%4*.2)+i*.67)%1;
      c.globalAlpha=.44*(1-u);
      c.strokeStyle=i%3?'#86faff':'#ff9dff';
      c.lineWidth=1.7-u;
      c.beginPath();
      c.ellipse((i*433+57)%1600,715+(i*71)%177,3+21*u,1+2*u,0,0,TAU);
      c.stroke();
    }
    c.restore();
  }

  scenery(t,focus,half){
    const c=this.c,garden=this.stage.id==='garden';
    const offset=rate=>focus-clamp(800+(focus-800)*rate,half,1600-half);
    // 远山、花枝和栏杆视差独立。近景两端约束在原图内，靠墙时不会出现黑边。
    c.save();
    c.translate(offset(.14),0);
    if(garden){
      c.drawImage(this.sprites['garden-ridge'],-10,-7,1620,914);
      flare(c,797,433,195,'#ffca6e',.19+Math.sin(t*1.2)*.038);
      c.translate(offset(.46)-offset(.14),0);
      c.drawImage(this.sprites['garden-bough'],-10,-7,1620,914);
      flare(c,81,164,118,'#ff9b38',.25+Math.cos(3*t)*.052);
      c.translate(offset(.84)-offset(.46),0);
      // 原图栏杆的金色柱头略高于扶手。单独裁出轮廓，避免把旧山脊一起带回。
      c.save();
      c.beginPath();
      c.rect(-10,651,1620,260);
      for(const x of [31,259,493,702,930,1143,1372]){
        c.moveTo(x-13,652);c.lineTo(x-10,637);c.lineTo(x,630);
        c.lineTo(x+10,637);c.lineTo(x+13,652);
      }
      c.clip();c.drawImage(this.background,-10,-7,1620,914);c.restore();
    } else {
      const sky=this.stage.id==='sky',layers=stageLayers[this.stage.id];
      c.drawImage(this.sprites[layers[0]],-10,-7,1620,914);
      this.skyline(t,sky);
      c.translate(offset(.60)-offset(.14),0);
      c.drawImage(this.sprites[layers[1]],-10,-7,1620,914);
      c.translate(offset(.91)-offset(.60),0);
      // 地板保留选人画面的原始透视，裁口藏在柱脚或霓虹灯带的下沿。
      c.save();
      const cut=sky?696:688;
      c.beginPath();c.rect(-10,cut,1620,914-cut);c.clip();
      c.drawImage(this.background,-10,-7,1620,914);
      if(!sky) this.ripples(t);
      c.restore();
    }
    c.fillStyle=gradient(c,0,900,['#080a3c70','#10163412','#12072523','#100d3345','#090c2859']);
    c.fillRect(-10,-7,1620,914);
    this.weather(t);
    c.restore();
  }

  // 近镜头的落花和人物脚边受风卷起的花瓣分开处理，前者不能覆盖面部和操作提示。
  nearField(t){
    if(this.stage.id!=='garden') return;
    const c=this.c;
    c.save();
    for(let i=0;i<18;i++){
      const x=this.left+((i*609+t*58)%1640)-20;
      const y=(i*277+t*(48+i*2))%940-20;
      if(y>370 && y<724 && x>this.left+180 && x<this.right-180) continue;
      c.globalAlpha=.4+i%4*.095;
      petal(c,x+Math.sin(i+t*2)*29,y,6+i%5*1.9,i*15+t*1.6);
    }
    c.restore();
  }

  lighting(match,pair){
    const c=this.c,mat=materials[this.stage.id],lights=[];
    const light=(x,y,ink,amount,reach)=>lights.push({x,y,ink,amount,reach});
    for(const s of match.shots){
      if(s.delay||!s.age) continue;
      const id=match.p[s.owner].info.id;
      if(s.kind==='pillar') continue;
      const strength=s.kind==='nova'?.42:s.kind==='burst'?.62:s.kind==='trap'?.53:.88;
      light(s.x,FLOOR-s.y,inkFor(id),strength,Math.min(276,145+s.radius*1.85));
    }
    for(const f of this.fx){
      if(f.type==='arc'&&f.move==='air'){
        light(f.x+f.dir*141,FLOOR-f.y-104+94*f.t/f.length,f.ink,.63*(1-f.t/f.length),165);
      }
      if(f.type==='flame') light(f.x,FLOOR-145,fireInk,Math.min(1,(f.t+1)*.38,(20-f.t)*.12),405);
      if(f.type==='burst' && f.ink) light(f.x,FLOOR-f.y,f.ink,.68*(1-f.t/f.length),222);
    }
    for(const p of pair){
      if(p.counter) light(p.x+p.dir*98,FLOOR-146,inkFor('glm'),.84,202);
      if(p.move==='skill'||p.move==='ult'){
        const u=p.age/moves[p.move].length;
        const dash=p.info.spell==='dash'&&p.move==='skill';
        light(p.x+(dash?-43:73)*p.dir,FLOOR-(dash?107:184),inkFor(p.info.id),Math.sin(u*Math.PI)*(dash?.91:.63),228);
      }
    }
    // 连射时邻近的光斑会相加。压低同一位置的亮度，轮廓和台面都保留纹理。
    for(const l of lights){
      const neighbors=lights.filter(q=>q!==l&&Math.abs(q.x-l.x)<132&&Math.abs(q.y-l.y)<164);
      l.amount/=1+.32*neighbors.length;
    }
    this.lights=lights;
    c.save();
    c.globalCompositeOperation='lighter';
    for(const {x,y,ink,amount,reach} of lights){
      flare(c,x,y,reach,ink[0],amount*.36);
      c.save();c.translate(x,FLOOR+9);c.scale(1,.21);
      flare(c,0,0,reach*.96,ink[1],amount*.68*mat.shine);
      if(this.stage.id==='city'){
        for(let j=1;j<=5;j++){
          const dx=Math.sin(j*7+this.frame*.13)*41;
          c.globalAlpha=amount*.29;
          c.fillStyle=j%3?ink[1]:ink[2];
          c.fillRect(dx-56,j*71,112/j,10);
        }
        c.globalAlpha=1;
      }
      c.scale(.56,1.5);
      flare(c,0,0,reach*.57,ink[2],amount*.36*mat.shine);
      c.restore();
    }
    c.restore();
  }

  // 每侧仅缓存当前一帧的受光表面和轮廓。原画切换时才生成遮罩，持续受光时只更新渐变。
  illuminated(p,art,index,front){
    const {texture,rect,w,h,x}=art;
    const cache=this.surfaces[p.side]??={};
    const mat=materials[this.stage.id];
    const sign=(p.x<=800?1:-1)*p.dir;
    if(cache.index!==index||cache.sign!==sign){
      cache.index=index;cache.sign=sign;
      const width=rect[2],height=rect[3];
      const base=cache.base??=this.surface(1,1);
      const rim=cache.rim??=this.surface(1,1);
      for(const layer of [base,rim]){
        layer.width=width;layer.height=height;
        layer.getContext('2d').drawImage(texture,...rect,0,0,width,height);
      }
      const g=base.getContext('2d'),r=rim.getContext('2d');
      r.globalCompositeOperation='destination-out';
      r.drawImage(base,-sign*3,4);
      r.globalCompositeOperation='source-in';
      r.fillStyle=gradient(r,0,height,[mat.sky,mat.sky+'ca',mat.bounce+'65']);
      r.fillRect(0,0,width,height);
      g.globalCompositeOperation='source-atop';
      g.fillStyle=gradient(g,0,height,[mat.sky+'14',mat.shade+'07',mat.shade+'23',mat.bounce+'30']);
      g.fillRect(0,0,width,height);
      g.globalAlpha=.82;
      g.drawImage(rim,0,0);
      g.globalAlpha=1;
    }
    const c=this.c,base=cache.base,ratio=base.width/w;
    if(front && p.proximity){
      // 只衬出朝向对手的一侧，不使用整屏模糊或对人物作透明处理。
      const edge=cache.edge??=this.surface(1,1);
      if(cache.edgeSource!==index){
        edge.width=base.width; edge.height=base.height;
        const g=edge.getContext('2d');
        g.drawImage(base,0,0);
        g.globalCompositeOperation='source-in';
        g.fillStyle='#140e2e';g.fillRect(0,0,edge.width,edge.height);
        cache.edgeSource=index;
      }
      c.save();c.globalAlpha*=.76*p.proximity;
      c.drawImage(edge,x+3,-h+1,w,h);c.restore();
    }
    if(!this.lights.length&&!p.flash){
      cache.output=base;
      c.drawImage(base,x,-h,w,h);
      return;
    }
    const surface=cache.local??=this.surface(1,1);
    if(surface.width!==base.width||surface.height!==base.height){
      surface.width=base.width;surface.height=base.height;
    }
    const g=surface.getContext('2d');
    g.globalCompositeOperation='copy';
    g.drawImage(base,0,0);
    g.globalCompositeOperation='source-atop';
    for(const light of this.lights){
      const dx=(light.x-p.x)*p.dir,dy=light.y-(FLOOR-p.y-footLift(p,index));
      if(Math.abs(dx)>light.reach+w*.75) continue;
      flare(g,(dx-x)*ratio,(dy+h)*ratio,light.reach*ratio,light.ink[1],light.amount*.28);
      flare(g,(dx-x)*ratio,(dy+h)*ratio,light.reach*.57*ratio,light.ink[2],light.amount*.19);
    }
    // 重叠法术只借用最强光源勾边，避免火柱的光与受击闪白相加冲淡线稿。
    if(this.lights.length){
      let best=0,tint;
      for(const l of this.lights){
        const energy=l.amount*(1-Math.hypot(l.x-p.x,l.y-(FLOOR-p.y-155))/l.reach);
        if(energy>best){best=energy;tint=l.ink[2]}
      }
      if(best>0){
        const r=cache.rim.getContext('2d');
        r.globalCompositeOperation='source-in';
        r.fillStyle=tint;r.fillRect(0,0,base.width,base.height);
        g.globalAlpha=Math.min(.97,best*1.6);g.drawImage(cache.rim,0,0);
        g.globalAlpha=1;
      }
    }
    if(p.flash){
      g.fillStyle=`rgba(255,247,215,${p.flash*.026})`;
      g.fillRect(0,0,base.width,base.height);
    }
    cache.output=surface;
    c.drawImage(surface,x,-h,w,h);
  }
}
