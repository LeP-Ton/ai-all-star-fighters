'use strict';

const $=id=>document.getElementById(id);
const selector=$('pair');
for(const [a,b] of showcases){
  const names=[a,b].map(id=>fighters.find(f=>f.id===id).name);
  selector.add(new Option(names.join('  ×  '),a));
}
const params=new URLSearchParams(location.search);
selector.value=(showcase(params.get('duel'))||showcases[0])[0];
function selectCast(){
  const [left,right,stage,title]=showcase(selector.value);
  const [a,b]=[left,right].map(id=>fighters.find(f=>f.id===id));
  document.title=`${title} · ${a.name} 对 ${b.name} ｜ AI 全明星格斗`;
  $('title').textContent=title;$('left').textContent=a.name;$('right').textContent=b.name;
  $('stage').value=stage;
  $('cinema').style.backgroundImage='url('+(left==='qwen'?'poster':left)+'.webp)';
  $('cinema').classList.add('preview');
  $('screen').setAttribute('aria-label',`${a.name} 与 ${b.name} 的实机对战演示`);
  for(const [button,f] of [[$('soloA'),a],[$('soloB'),b]]){
    button.dataset.scene=f.id;
    button.textContent=f.ultimate.split(' · ').at(-1);
  }
}
selectCast();
if(stages.some(s=>s.id===params.get('stage'))) $('stage').value=params.get('stage');
const opening=[
  [0,'跑近','对照两人的跑姿、落脚和衣摆。可切换场地观察轮廓光。'],
  [67,'格挡','二号位提前防守，观察格挡前后手势和脚下的重心变化。'],
  [103,'完美格挡','一号位迎着重击及时防守，体力没有损失。']
];
const chase=[
  [311,'冲刺','压低重心后蹬地，残影随位移消散。'],
  [369,'空中追击','腾跃后出击，留意发尾、衣摆和落地姿势。'],
  [416,'重击','接触瞬间停顿，收招后回到待机。']
];
const highlights={
  gpt:[...opening,
    [185,'星核脉冲','金色星环绕着晶核旋转，紫色反光沿台面移动。'],
    [249,'夜翼突袭','Grok 贴地突进，绯色蝠翼从身后掠过。第 253 帧命中。'],...chase],
  gemini:[...opening,
    [198,'双子流光','两颗流星沿不同高度移动，第二颗的飞行速度更快。'],
    [293,'超频节拍','SEED 的三枚音符依次命中。观察音符间的间隔和波形尾迹。'],
    [346,'冲刺','Gemini 在硬直结束后冲刺回到近距离。'],
    [384,'爪击','短促的三道爪痕标记轻击起点。'],
    [400,'追击','第二击衔接后撤步蓄力，最后用重击击退对方。']],
  deepseek:[...opening,
    [190,'鲸落潮汐','浪尖朝前，泡沫和水线留在脚下。注意命中后的击退距离。'],
    [255,'落笔','笔尖指向地面，收拢的墨环标出布阵位置。'],
    [279,'生花','墨莲展开后才有定身效果。阵心停在落笔处。'],
    [337,'定身','DeepSeek 闯入墨印，动作被打断。'],
    [416,'重击','恢复行动后，DeepSeek 俯身将对手击飞。']],
  glm:[...opening,
    [172,'弦月升华','Kimi 从低处挥起月刃，沿斜线升空。'],
    [181,'墨影反咒','GLM 以秘典张开结界。第 183 帧拦住月刃。'],
    [193,'反击','反咒成功后直接打出更大的黑曜石，和普通墨弹的速度不同。'],...chase]
};
const originalMarks=[
  [0,'跑近','留意两人的步幅、发尾和裙摆。折扇与法典随身体移动。'],
  [66,'举书格挡','Claude 抬起法典顶住合扇轻击，体力减少 7。'],
  [100,'完美格挡','Qwen 用扇面卸掉重击。完美格挡没有损失体力。'],
  [192,'回风流扇','风尾跟随实际飞行方向。在第 202 和 211 帧，飞扇去、回各命中一次。'],
  [255,'炽焰刻印','脚下外圈锁定落点，内圈收缩。第 269 帧火柱喷发，Qwen 被挑空。'],
  [307,'冲刺','落地压低重心，再借冲刺缩短距离。'],
  [361,'空中追击','Qwen 展扇腾跃，空中出击，落地后膝盖弯曲卸力。'],
  [404,'重击与收势','重击击中后停顿，再回到站姿。Claude 在第 433 帧落地。']
];
const airMarks=[
  [0,'接近','双方跑近。用半速观看，或按左右方向键逐帧查看。'],
  [43,'起跳','一号位向前跃起。观察蹬地、提膝和顶点时发尾的变化。'],
  [68,'挡下跳击','二号位在地面迎击。护盾在最前方，挥击的亮弧留在人物后面。'],
  [76,'下压','攻击向斜下方延伸，衣摆和发梢继续向上飘。'],
  [84,'落地','屈膝卸力，半蹲回弹，随后站直。'],
  [145,'反向跳击','二号位跳起反击。命中停顿结束后，逐帧查看出手和回收。'],
  [227,'近身重击','地面重击命中，火花停在双方之间，前后两人的边缘仍能分辨。'],
  [242,'收势','重心从前脚收回，躯干跟着直起，最后回到待机。']
];
const summonMarks=[
  [0,'起手','满能量起手，观察必杀切入时的手部动作。'],
  [49,'特写','单人必杀与同时发动时分别使用独立特写和双人对切。'],
  [97,'幻灵显形','幻灵处于角色身后。前方的弹道显示各自的攻击节奏。'],
  [121,'余势','光迹与碎片逐渐散去。召唤动画不会额外造成伤害。']
];
const assets=new Map();
function fetchArt(id){
  if(!assets.has(id)){
    const image=new Image();
    image.src=artSource(id,'../../');
    assets.set(id,image.decode().then(()=>image).catch(error=>{assets.delete(id);throw error}));
  }
  return assets.get(id);
}
let scene='duel',reel=[],view,raf=0,cues;
const range=$('seek'),play=$('play'),controls=$('controls');
function show(t){
  if(!view) return;
  t=clamp(t,0,reel.length-1);
  paintPerformance(view,reel[t]);
  range.value=t;
  $('counter').textContent=`${t} / ${range.max} 帧`;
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
  const lead=selector.value,roster=rehearsal(scene,lead).roster;
  cues=scene==='duel'?(highlights[lead]||originalMarks):scene==='air'?airMarks:summonMarks;
  const keys=performanceKeys(scene,roster,stage);
  const query='?duel='+lead+'&stage='+stage.id;
  $('enter').href='../../index.html'+query;
  if(location.protocol!=='file:') history.replaceState(null,'',query+(scene==='duel'?'':'&scene='+scene));
  // 切组后释放不再使用的图集，移动端不常驻十人的解码表面。
  for(const id of assets.keys()) if(!keys.includes(id)) assets.delete(id);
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
  reel=recordPerformance(view,scene,lead);
  range.max=reel.length-1;
  $('beats').replaceChildren();
  for(const [t,name] of cues){
    const button=document.createElement('button');
    button.textContent=name;button.value=t;
    button.onclick=()=>locate(t);
    $('beats').append(button);
  }
  $('note').textContent='';
  show(position);
  $('cinema').classList.remove('preview');
  controls.disabled=false;loading.hidden=true;
  if(playing) resume();
}
selector.onchange=()=>{
  selectCast();
  if(scene==='air') prepare(+range.value,!!raf);
  else document.querySelector('[data-scene="duel"]').click();
};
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
const selectedScene=params.get('scene');
if(selectedScene==='both'||selectedScene==='air'||selectedScene&&[$('soloA').dataset.scene,$('soloB').dataset.scene].includes(selectedScene)){
  scene=selectedScene;
  for(const el of document.querySelectorAll('[data-scene]')) el.setAttribute('aria-pressed',el.dataset.scene===scene);
}
prepare(reduced?(scene==='duel'?192:scene==='air'?68:97):0,!reduced);
