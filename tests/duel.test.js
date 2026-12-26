'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file));
const scripts=['roster','battle','motion','lighting','effects','render'].map(name=>read('src/'+name+'.js'));
scripts.push(read('docs/duel/rehearsal.js'));
const {BattleView,pose,fighters,showcases,spiritRect,motionAtlas,motionParts,moves,stagedPair,footLift,rehearsal,recordPerformance,performanceKeys}=runInNewContext(
  scripts.join('\n')+'\n;({BattleView,pose,fighters,showcases,spiritRect,motionAtlas,motionParts,moves,stagedPair,footLift,rehearsal,recordPerformance,performanceKeys})'
);
const view=()=>new BattleView({getContext(){}});
test('十人各 80 张动作原画全部独立，源矩形、落脚点与画面尺寸有效',()=>{
  assert.deepEqual(Object.keys(motionAtlas).sort(),Array.from(fighters,f=>f.id).sort());
  for(const [id,frames] of Object.entries(motionAtlas)){
    assert.equal(frames.length,80);
    const spirit=read('assets/'+id+'-spirit.webp');
    const image={width:1+spirit.readUIntLE(24,3),height:1+spirit.readUIntLE(27,3)};
    assert.equal(spirit.toString('ascii',12,16),'VP8X');
    const cells=Array.from({length:8},(_,i)=>spiritRect(id,image,i));
    assert.equal(new Set(cells.map(c=>c.join(','))).size,8);
    for(const [x,y,w,h] of cells) assert.ok(x>=0&&y>=0&&w>350&&h>350&&x+w<=image.width&&y+h<=image.height,id);
    for(const [part,name] of motionParts.entries()){
      const bytes=read('assets/'+id+'-'+name+'.webp');
      assert.equal(bytes.toString('ascii',12,16),'VP8X');
      const w=1+bytes.readUIntLE(24,3),h=1+bytes.readUIntLE(27,3);
      const rows=frames.slice(16*part,16*(part+1));
      assert.equal(new Set(rows.map(frame=>frame.slice(0,4).join(','))).size,16);
      for(const [x,y,width,height,pivot,display] of rows){
        assert.ok(x>=0&&y>=0&&x+width<=w&&y+height<=h);
        assert.ok(pivot>0&&pivot<width&&display>96&&display<=340);
      }
    }
  }
});

test('动作重心由位移推进，命中停顿不多走一步。起手、关键帧和收招与判定一致',()=>{
  const game=rehearsal('duel');
  const contact={light:18,follow:22,heavy:28,finish:28,air:42,skill:52,ult:58};
  for(const [lead] of showcases) for(const p of rehearsal('duel',lead).p){
    const walking=new Set(),standing=new Set();
    for(let i=0;i<168;i++){
      p.idle=i;p.walk=0;standing.add(pose(p,game));
      p.stride=i*2;p.walk=p.dir;walking.add(pose(p,game));
    }
    assert.equal(standing.size,8);assert.equal(walking.size,8);
    for(const [move,frame] of Object.entries(contact)){
      p.move=move;
      const {length}=moves[move];
      const start=move==='skill'?({grok:6,glm:17}[p.info.id]??12):moves[move].start;
      p.age=start-1;assert.notEqual(pose(p,game),frame);
      p.age=start;assert.equal(pose(p,game),frame);
      p.age=length-1;assert.notEqual(pose(p,game),frame);
    }
  }
  const reel=recordPerformance(view(),'duel');
  for(const index of [66,100,202,211,269,361,404]){
    const first=reel[index].match,next=reel[index+1].match;
    assert.ok(first.freeze>0);
    assert.deepEqual(first.p.map(p=>pose(p,first)),next.p.map(p=>pose(p,next)));
  }
});

test('八秒回放跑完 480 帧，含实战中的两种防御、往返、火柱、腾空、击退与落地',()=>{
  const reel=recordPerformance(view(),'duel');
  assert.equal(reel.length,480);
  const at=(t,event)=>reel[t].match.events.some(e=>e.type===event);
  assert.ok(at(66,'block')&&at(100,'parry'));
  for(const t of [202,211,269,361,404]) assert.ok(at(t,'hit'));
  assert.ok(reel[202].match.shots[0].vx>0&&reel[211].match.shots[0].vx<0);
  assert.ok(reel[255].match.shots[0].delay>0);
  assert.equal(reel.filter(r=>r.fx.some(f=>f.type==='flame')).length,20);
  assert.ok(at(301,'land')&&at(303,'dash')&&at(330,'jump')&&at(375,'land')&&at(433,'land'));
  assert.deepEqual(Array.from(reel[479].match.p,p=>p.hp),[870,690]);
  assert.ok(reel[479].match.p.every(p=>!p.move&&!p.stun&&!p.y));
});

test('孔雀与火凤凰只随首段各出现一次，单人三段伤害，同帧释放双方演出都完整',()=>{
  for(const scene of ['qwen','claude','both']){
    const reel=recordPerformance(view(),scene);
    for(const [side,id] of ['qwen','claude'].entries()){
      const total=reel.filter(r=>r.fx.some(f=>f.type==='summon'&&f.side===side)).length;
      assert.equal(total,scene==='both'||scene===id?54:0);
      if(scene===id) assert.equal(reel.at(-1).match.p[side].hits,3);
    }
  }
});

test('剧场只为对应必杀选段加载幻灵，两人同时施放时图集齐全',()=>{
  const stage={id:'garden'},roster=rehearsal('duel').roster;
  for(const scene of ['duel','qwen','claude','both']){
    const keys=performanceKeys(scene,roster,stage);
    for(const id of ['qwen','claude']){
      assert.equal(keys.includes(id+'-spirit'),scene==='both'||scene===id);
    }
    assert.equal(keys.includes('fire'),scene!=='qwen');
    assert.ok(keys.includes('garden-bough')&&keys.includes('garden-ridge'));
    assert.equal(keys.length,new Set(keys).size);
  }
});

test('新剧场的技能、反击、定身和连射时刻与实战事件同步',()=>{
  const samples={
    gpt:[[67,'block'],[103,'parry'],[175,'cast'],[191,'hit'],[253,'hit'],[369,'hit'],[416,'hit']],
    gemini:[[175,'cast'],[190,'cast'],[211,'hit'],[223,'hit'],[279,'cast'],[286,'cast'],[293,'cast'],[293,'hit'],[304,'hit'],[316,'hit'],[400,'hit']],
    deepseek:[[175,'cast'],[203,'hit'],[260,'cast'],[337,'hit'],[416,'hit']],
    glm:[[168,'cast'],[183,'parry'],[191,'cast'],[195,'hit'],[369,'hit']]
  };
  for(const [lead,checks] of Object.entries(samples)){
    const reel=recordPerformance(view(),'duel',lead);
    assert.equal(reel.length,480);
    for(const [t,event] of checks){
      const {match}=reel[t];
      const e=match.events.find(item=>item.type===event);
      assert.ok(e,`${lead} ${t} ${event}`);
      if(event==='cast'&&!['trap','counter'].includes(e.kind)) assert.equal(pose(match.p[e.side],match),52);
    }
    if(lead==='glm'){
      assert.ok(reel[181].match.p[0].counter);
      assert.equal(reel[183].fx.filter(f=>f.type==='tip'&&f.side===0).length,1);
      assert.equal(reel[191].match.shots[0].radius,78);
    }
    if(lead==='deepseek'){
      assert.ok(reel[255].match.shots[0].delay>0);
      assert.equal(reel[260].match.shots[0].age,1);
      assert.ok(reel[337].match.p[0].stun>30);
    }
    if(lead==='gpt') assert.equal(pose(reel[244].match.p[1],reel[244].match),52);
    assert.ok(reel[479].match.p.every(p=>!p.move&&!p.stun&&!p.y));
  }
});

test('五组剧场单人和同时必杀各自只触发一次，资源与段数匹配',()=>{
  assert.equal(new Set(showcases.flatMap(pair=>pair.slice(0,2))).size,10);
  for(const [a,b,stage] of showcases) for(const scene of [a,b,'both']){
    const reel=recordPerformance(view(),scene,a),roster=rehearsal(scene,a).roster;
    const keys=performanceKeys(scene,roster,{id:stage});
    for(const [side,f] of roster.entries()){
      const active=scene===f.id||scene==='both';
      assert.equal(keys.includes(f.id+'-spirit'),active);
      assert.equal(reel.filter(r=>r.fx.some(fx=>fx.type==='summon'&&fx.side===side)).length,active?54:0);
      if(scene===f.id) assert.equal(reel.at(-1).match.p[side].hits,f.nova.hits.length);
    }
  }
});

test('五组腾空交锋用同一组按键，踢击、格挡、重击和收势各自对齐',()=>{
  for(const [lead,,stage] of showcases){
    const reel=recordPerformance(view(),'air',lead);
    const game=rehearsal('air',lead),keys=performanceKeys('air',game.roster,{id:stage});
    assert.equal(reel.length,288);
    assert.ok(!keys.some(k=>k.endsWith('-spirit')||['fire','spells-set'].includes(k)));
    for(const [t,event,side] of [[43,'jump',0],[68,'block',0],[84,'land',0],[119,'jump',1],[145,'hit',1],[164,'land',1],[227,'hit',0]]){
      assert.ok(reel[t].match.events.some(e=>e.type===event&&e.side===side),`${lead} ${t}`);
    }
    for(const [t,side,land] of [[68,0,84],[145,1,164]]){
      const frames=reel.slice(t,land+5).map(({match:m})=>pose(m.p[side],m));
      assert.equal(frames[0],game.roster[side].id==='seed'?69:70);
      assert.ok([71,72,73,74,75,39].every(i=>frames.includes(i)),lead);
      const burst=reel[t].fx.find(e=>e.type==='burst');
      const target=reel[t].match.p[1-side];
      assert.ok(burst.y-target.y>190 && burst.y-target.y<=255);
      assert.ok(Math.abs(target.x-burst.x)>15);
    }
    const held=reel[242].match;
      assert.equal(pose(held.p[0],held),78);
    assert.ok(reel.at(-1).match.p.every(p=>!p.move&&!p.y&&!p.stun));
  }
});

test('十人新原画均有播放路径，低空、上升、落地和各类收招没有越界',()=>{
  for(const [lead] of showcases){
    const game=rehearsal('duel',lead);
    for(const p of game.p){
      const poses=new Set();
      for(const move of ['light','follow','heavy','finish','skill','ult','air']){
        p.move=move;
        for(p.age=0;p.age<moves[move].length;p.age++) poses.add(pose(p,game));
      }
      p.move='';
      for(let i=0;i<38;i++){
        p.y=Math.max(1,(i+1)*(22.4-.59*i));p.vy=22.4-(i+1)*1.18;
        const index=pose(p,game);
        assert.ok(p.y+footLift(p,index)>0);
        poses.add(index);
      }
      p.y=p.vy=0;
      for(p.landing=5;p.landing>0;p.landing--) poses.add(pose(p,game));
      for(let i=64;i<80;i++) assert.ok(poses.has(i),p.info.id+' '+i);
      assert.ok([...poses].every(i=>motionAtlas[p.info.id][i]));
    }
  }
});

test('画面站位保持中心和左右关系，接近时距离单调，换边、远距和判定坐标不受影响',()=>{
  for(const move of ['','heavy'])for(const y of [0,160,218]){
    const game=rehearsal('air');
    const [a,b]=game.p;
    Object.assign(a,{move,y,age:13});
    Object.assign(b,{move,age:13});
    let last=-Infinity;
    for(let d=-350;d<=350;d++){
      a.x=800-d/2;b.x=800+d/2;
      const [l,r]=stagedPair(game.p);
      assert.equal(l.x+r.x,1600);
      assert.equal(b.x-a.x,d);
      assert.equal(Math.sign(r.x-l.x),Math.sign(d));
      assert.ok(r.x-l.x>=last-1e-6,`${move} ${y} ${d}`);
      if(Math.abs(d)===128)assert.ok(Math.abs(r.x-l.x)>=178);
      if(Math.abs(d)>=330)assert.equal(r.x,b.x);
      last=r.x-l.x;
    }
  }
});
