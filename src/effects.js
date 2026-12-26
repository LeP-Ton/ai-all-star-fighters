'use strict';

// 四列两行的专属技原画。位置和尺寸跟随判定体，外围流线、花叶和星尘不参与判定。
const emblems=['orb','twin','dash','wave','counter','moon','trap','burst'];
const twinBlue=['#1555c5','#36dbff','#fff5ff'];
function orbit(c,r,tilt,phase,ink){
  c.save();
  c.rotate(tilt);
  c.strokeStyle=ink[2]+'bc';c.lineWidth=1.6;
  c.beginPath();c.ellipse(0,0,r,r*.32,0,0,TAU);c.stroke();
  for(let i=0;i<3;i++){
    const a=phase+i*TAU/3;
    diamond(c,r*Math.cos(a),r*.32*Math.sin(a),7+Math.sin(a)*3,ink[2]);
  }
  c.restore();
}
function shard(c,kind,x,y,r,a,ink){
  c.save();
  c.translate(x,y);c.rotate(a);
  c.scale(r,r);
  switch(kind){
    case 'dash':
      c.fillStyle='#c6134f';c.strokeStyle='#ffb48d';c.lineWidth=.13;
      c.beginPath();c.moveTo(-1,0);c.bezierCurveTo(-.6,-1,.2,-.42,1,-.4);
      c.bezierCurveTo(.7,.14,.32,1,-1,0);c.fill();c.stroke();
      break;
    case 'trap':
      c.fillStyle=ink[1];c.beginPath();c.moveTo(-1,0);c.quadraticCurveTo(-.44,-.8,1,0);
      c.quadraticCurveTo(.42,.67,-1,0);c.fill();
      path(c,[-1,0,0,-.11,.6,0],ink[2]);
      break;
    case 'counter':
      path(c,[-.66,-1,.69,-.8,.53,1,-.62,.8],'#542069',ink[2],.13);
      path(c,[0,-.63,.34,0,0,.63,-.34,0],ink[1]);break;
    case 'burst':
      c.fillStyle=ink[1];c.fillRect(-.48,-.48,.96,.96);
      c.fillStyle=ink[2];c.fillRect(.6,-1.4,.39,.39);break;
    case 'wave':
      circle(c,0,0,.76,ink[1],.18);
      path(c,[-.6,-.31,-.27,-.61,.11,-.54,-.37,-.22],ink[2]);break;
    case 'moon':
      c.fillStyle=ink[2];
      c.beginPath();c.moveTo(-.35,-1);c.bezierCurveTo(1.2,-.85,1.2,.85,-.35,1);
      c.bezierCurveTo(.36,.61,.36,-.61,-.35,-1);c.fill();break;
    default:
      // 单位坐标下保留尖角，缩到小尺寸仍能辨认闪光方向。
      path(c,[0,-1.16,.17,-.17,.85,0,.17,.14,0,1.16,-.17,.14,-.85,0,-.17,-.17],ink[2]);
      if(kind==='twin') path(c,[0,-.48,.33,0,0,.48,-.33,0],ink[1]);
  }
  c.restore();
}

class SpellArt extends StageArt {
  emblem(kind,size){
    const img=this.sprites['spells-set'],n=emblems.indexOf(kind);
    const w=img.width/4,h=img.height/2;
    this.c.drawImage(img,w*(n%4)+2,h*Math.floor(n/4)+2,w-4,h-4,-size/2,-size/2,size,size);
  }

  // 把攻击手势与释放点相连。多段弹的生成位置留在施法前脚外侧，不能随着角色移动。
  casting(p,index){
    const {id,spell:kind}=p.info,c=this.c,t=p.age,ink=inkFor(id);
    const ult=p.move==='ult',u=t/moves[p.move].length;
    c.save();
    c.globalAlpha=Math.min(1,.28+u*5,4*(1-u));
    flare(c,0,-145,208,ink[0],.57);
    if(ult){
      c.save();c.translate(0,-170);
      orbit(c,183,-.61,t*.24,ink);orbit(c,168,.62,-t*.18,ink);
      c.restore();
    }
    for(let i=0;i<13;i++){
      const v=(u*1.9+i*.31)%1,a=i*2.4+u*4;
      const x=Math.cos(a)*(153-36*v),y=-24-275*v;
      shard(c,kind,x,y,(7+i%5)*Math.sin(v*Math.PI),a,ink);
    }
    if(kind==='dash'&&!ult&&t>=6&&t<=21){
      // 蝠翼残迹起于背后。只在突进有效的十六帧内保留爪尖，收招时立即撤掉。
      c.translate(0,-112);
      for(let i=0;i<7;i++){
        const rise=Math.sin(.23*t+i*3)*105;
        strokeRibbon(c,-316+23*i,rise,450-22*i,-rise,Math.sin(i*7)*87,12+i%3*6,ink,.87);
      }
      for(let i=0;i<3;i++){
        c.save();
        c.translate(-140-60*i,-34+Math.sin(i*8+t*.37)*72);
        c.rotate(-.21+i*.19);this.emblem('dash',114-22*i);c.restore();
      }
    } else if(ult||index===52||index===53){
      const high=ult||kind==='moon',low=kind==='trap'||kind==='wave';
      const x=high?61:113,y=high?-265:low?-66:-148;
      flare(c,x,y,105,ink[1],.73);diamond(c,x,y,21,ink[2]);
    }
    c.restore();
  }

  counterWard(p){
    const c=this.c,ink=inkFor('glm');
    c.save();c.translate(102,-140);c.scale(.45,1);
    c.fillStyle='#26084083';c.beginPath();c.arc(0,0,137,0,TAU);c.fill();
    flare(c,0,0,144,ink[1],.48);
    seal(c,0,0,139,ink[2],p.age*.038);
    circle(c,0,0,147,ink[1],4);
    c.restore();
    for(let i=0;i<5;i++){
      const a=p.age*.07+i*TAU/5;
      shard(c,'counter',102+66*Math.cos(a),-140+141*Math.sin(a),14,a*.45,ink);
    }
  }

  lotus(s,ink){
    const c=this.c,u=s.age?1:1-s.delay/10;
    c.translate(0,s.y);
    c.save();c.scale(1,.27);
    flare(c,0,0,139,ink[1],.78);
    seal(c,0,0,s.radius,ink[2],this.frame*.024);
    circle(c,0,0,99-u*21,ink[1],4);
    c.restore();
    if(!s.age){
      // 预警纹从地面聚起，真正生效后才展开完整莲瓣。
      strokeRibbon(c,-67,-2,126,0,-85*u,9,ink);
      diamond(c,0,-15-u*19,7+9*u,ink[2]);return;
    }
    c.globalAlpha*=Math.min(1,.65+.08*s.age,.45+s.life*.05);
    for(let i=-1;i<=1;i+=2){
      strokeRibbon(c,0,-3,i*90,-62,i*48,14,ink);
      for(let j=0;j<6;j++){
        const v=(s.age*.024+j*.17)%1;
        shard(c,'trap',i*(31+v*58),-17-v*91,11*Math.sin(v*Math.PI),i*v*5,ink);
      }
    }
    c.translate(0,-63+3*Math.sin(s.age*.14));this.emblem('trap',174);
  }

  tide(t,ink){
    const c=this.c;
    // 水线贴着台面，泡沫向后回落。浪尖的亮边和水珠分开绘制。
    for(let i=0;i<6;i++){
      const a=Math.sin(t*.24+i)*18;
      strokeRibbon(c,-288+i*21,54+a,339-i*19,9-a,30-i*8,8,ink);
    }
    for(let i=0;i<25;i++){
      const u=(t*.041+.37*i)%1;
      const y=49-Math.sin(Math.PI*u)*(i%4*22+111);
      shard(c,'wave',25-u*(147+7*i),y,3+i%6,i,ink);
    }
    this.emblem('wave',208);
  }

  note(t,ink){
    const c=this.c;
    for(let i=1;i<16;i++){
      const h=(8+16*Math.abs(Math.cos(i*.70-t*.56)))*(1-i/16);
      c.fillStyle=i%3?'#60fafa':'#ff77e3';
      c.fillRect(-i*8,-h,3.6,h*2);
    }
    this.emblem('burst',86);
  }

  missile(s,info){
    const c=this.c,{kind,age:t,radius:r}=s;
    const blue=kind==='twin'&&Math.abs(s.vx)===13;
    const ink=blue?twinBlue:inkFor(info.id);
    if(kind==='trap') return this.lotus(s,ink);
    if(kind==='moon') c.rotate(-Math.atan2(s.vy,Math.abs(s.vx)));
    flare(c,0,0,r*1.76,ink[0],.79);
    const length=Math.min(304,t*Math.abs(s.vx)+34);
    for(let i=-1;i<=1;i++){
      const y=i*r*.66;
      strokeRibbon(c,-length,y,length+13,-y,Math.sin(i+t*.27)*r*.83,14-i*7,ink,.78);
    }
    if(kind==='wave') return this.tide(t,ink);
    if(kind==='burst') return this.note(t,ink);
    for(let i=0;i<11;i++){
      const v=(t*.049+i*.37)%1;
      shard(c,kind,-length*v,Math.sin(v*6+i*4)*r*(.5+v*.43),Math.sin(v*Math.PI)*(i%4+5),i+v*4,ink);
    }
    if(kind==='orb'){
      orbit(c,83,.6,t*.16,ink);
      this.emblem(kind,162);orbit(c,84,-.68,-t*.22,ink);
      diamond(c,0,0,14+Math.sin(t*.4)*6,ink[2]);
    }else if(kind==='counter'){
      c.rotate(t*.083);
      seal(c,0,0,r*1.19,ink[1],-t*.16);
      this.emblem(kind,r*2.64);
    }else if(kind==='moon'){
      for(let i=0;i<3;i++) strokeRibbon(c,-165+i*16,94,208,-166,-57+i*28,7,ink);
      c.rotate(.46);this.emblem(kind,251);
    }else if(kind==='twin'){
      c.rotate(.24*Math.sin(t*.31));
      if(blue) c.scale(1,-1);
      this.emblem(kind,121);flare(c,0,0,53,ink[1],.61);
      diamond(c,0,0,17,'white');
    }
  }
}
