'use strict';

const $=id=>document.getElementById(id);
const marks=[
  [0,'跑近','留意两人的步幅、发尾和裙摆。折扇与法典随身体移动。'],
  [66,'举书格挡','Claude 抬起法典顶住合扇轻击，体力减少 7。'],
  [100,'完美格挡','Qwen 用扇面卸掉重击。完美格挡没有损失体力。'],
  [192,'回风流扇','风尾跟随实际飞行方向。在第 202 和 211 帧，飞扇去、回各命中一次。'],
  [255,'炽焰刻印','脚下外圈锁定落点，内圈收缩。第 269 帧火柱喷发，Qwen 被挑空。'],
  [307,'冲刺','落地压低重心，再借冲刺缩短距离。'],
  [361,'空中追击','Qwen 展扇腾跃，空中出击，落地后膝盖弯曲卸力。'],
  [404,'重击与收势','重击击中后停顿，再回到站姿。Claude 在第 433 帧落地。']
];
const summonMarks=[
  [0,'起手','满能量起手，观察必杀切入时的手部动作。'],
  [49,'特写','单人必杀与同时发动时分别使用独立特写和双人对切。'],
  [97,'展翼','幻灵处于角色身后。前方的弹道显示各自的攻击节奏。'],
  [121,'余势','羽翎和余焰逐渐散去。召唤动画不会额外造成伤害。']
];
const assets=new Map();
function fetchArt(id){
  if(!assets.has(id)){
    const image=new Image();
    image.src='../../assets/'+id+'.webp';
    assets.set(id,image.decode().then(()=>image).catch(error=>{assets.delete(id);throw error}));
  }
  return assets.get(id);
}
let scene='duel',reel=[],view,raf=0;
const range=$('seek'),play=$('play'),controls=$('controls');
function show(t){
  if(!view) return;
  t=clamp(t,0,reel.length-1);
  paintPerformance(view,reel[t]);
  range.value=t;
  $('counter').textContent=`${t} / ${range.max} 帧`;
  const cues=scene==='duel'?marks:summonMarks;
  const active=cues.filter(cue=>cue[0]<=t).pop();
  if($('note').textContent===active[2]) return;
  $('note').textContent=active[2];
  for(const btn of $('beats').children) btn.setAttribute('aria-current',+btn.value===active[0]);
}
function pause(){
  cancelAnimationFrame(raf);
  raf=0;play.textContent='播放';
}
function resume(){
  if(raf||!view) return;
  const start=performance.now(),from=+range.value===+range.max?0:+range.value,rate=+$('rate').value;
  play.textContent='暂停';
  const step=now=>{
    const t=from+Math.floor(Math.max(0,now-start)*FPS*rate/1000);
    show(t);
    if(t>=+range.max) return pause();
    raf=requestAnimationFrame(step);
  };
  raf=requestAnimationFrame(step);
}
function locate(t){pause();show(t);}
async function prepare(position,playing){
  pause();
  const loading=$('loading');
  controls.disabled=true;loading.hidden=false;loading.disabled=true;
  loading.onclick=null;
  const stage=stages.find(s=>s.id===$('stage').value);
  const roster=rehearsal(scene).roster;
  const keys=performanceKeys(scene,roster,stage);
  let sprites,done=0,failed=false;
  const progress=()=>{ loading.textContent=`正在载入原画　${done} / ${keys.length}` };
  progress();
  try{
    sprites=Object.fromEntries(await Promise.all(keys.map(async id=>{
      const image=await fetchArt(id);
      done++;
      if(!failed) progress();
      return [id,image];
    })));
  }catch{
    // 旧批次的其他请求可能仍在路上，不能覆盖重试按钮或下一轮的进度。
    failed=true;
    loading.disabled=false;
    loading.textContent='原画未载入，点击重试';
    loading.onclick=()=>prepare(position,playing);
    return;
  }
  const portraits=Object.fromEntries(roster.map(f=>[f.id,sprites[f.id+'-art']]));
  view=new BattleView($('screen'),stage,sprites[stage.id],sprites,portraits,['1P','2P'],{shake:false});
  reel=recordPerformance(view,scene);
  range.max=reel.length-1;
  $('beats').replaceChildren();
  for(const [t,name] of scene==='duel'?marks:summonMarks){
    const button=document.createElement('button');
    button.textContent=name;button.value=t;
    button.onclick=()=>locate(t);
    $('beats').append(button);
  }
  $('note').textContent='';
  show(position);
  controls.disabled=false;loading.hidden=true;
  if(playing) resume();
}
play.onclick=()=>raf?pause():resume();
$('screen').onclick=()=>{if(!controls.disabled)play.click()};
$('previous').onclick=()=>locate(+range.value-1);
$('next').onclick=()=>locate(+range.value+1);
$('stage').onchange=()=>prepare(+range.value,!!raf);
$('rate').onchange=()=>{if(raf){pause();resume()}};
range.oninput=()=>locate(+range.value);
for(const btn of document.querySelectorAll('[data-scene]')) btn.onclick=()=>{
  scene=btn.dataset.scene;
  for(const el of document.querySelectorAll('[data-scene]')) el.setAttribute('aria-pressed',el===btn);
  prepare(0,true);
};
document.addEventListener('keydown',e=>{
  if(controls.disabled||e.altKey||e.ctrlKey||e.metaKey||e.target.tagName==='SELECT') return;
  if(e.code==='Space'&&e.target.tagName==='BUTTON') return;
  const command={Space:play,ArrowLeft:$('previous'),ArrowRight:$('next')}[e.code];
  if(command){e.preventDefault();command.click()}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden) pause()});
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
prepare(reduced?192:0,!reduced);
