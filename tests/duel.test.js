'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file));
const scripts=['roster','battle','motion','lighting','effects','render'].map(name=>read('src/'+name+'.js'));
scripts.push(read('docs/duel/rehearsal.js'));
const {BattleView,pose,fighters,showcases,spiritRect,motionAtlas,motionParts,moves,rehearsal,recordPerformance,performanceKeys}=runInNewContext(
  scripts.join('\n')+'\n;({BattleView,pose,fighters,showcases,spiritRect,motionAtlas,motionParts,moves,rehearsal,recordPerformance,performanceKeys})'
);
const view=()=>new BattleView({getContext(){}});
test('十人各 64 张动作原画全部独立，源矩形、落脚点与画面尺寸有效',()=>{
  assert.deepEqual(Object.keys(motionAtlas).sort(),Array.from(fighters,f=>f.id).sort());
  for(const [id,frames] of Object.entries(motionAtlas)){
    assert.equal(frames.length,64);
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
