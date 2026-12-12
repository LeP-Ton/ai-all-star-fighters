'use strict';

const byId=id=>document.getElementById(id);
const selectFighter=byId('actor'), scene=byId('stage'), motion=byId('move');
const film=byId('film'), timebar=byId('timebar'), play=byId('play');
const cache=new Map();
// 使用游戏自己的绘制器生成画面。回看同一段动作时保留粒子位置和镜头缩放。
function loadAsset(key){
  if(!cache.has(key)){
    const img=new Image();
    img.src='../../assets/'+key+'.webp';
    cache.set(key,img.decode().then(()=>img));
  }
  return cache.get(key);
}
let filmView, reel=[], frameId, revision=0;
const movesToShow={
  ult:[87,152], skill:[16,104], heavy:[12,60], run:[29,86], dual:[22,147], wall:[17,95]
};
function showFrame(requested){
  if(!reel.length) return;
  const index=Math.max(0,Math.min(reel.length-1,requested));
  const {match,fx,frame,zoom}=reel[index];
  Object.assign(filmView,{fx,frame,zoom});
  filmView.draw(match);
  timebar.value=index;
  byId('timing').textContent=`${index} / ${reel.length-1} 帧`;
  const [a,b]=match.p;
  byId('readout').textContent=`原画 ${pose(a,match)+1} / 22　·　${b.info.name} 剩余体力 ${b.hp}　·　${a.hits} 次命中`;
}
function pauseFilm(){
  cancelAnimationFrame(frameId);
  frameId=0;
  play.textContent='播放';
}
function startFilm(){
  if(frameId) return pauseFilm();
  const start=performance.now(), speed=+byId('speed').value;
  const from=+timebar.value>=reel.length-1 ? 0 : +timebar.value;
  play.textContent='暂停';
  function tick(now){
    const index=from+Math.floor(Math.max(0,now-start)*speed*FPS/1000);
    showFrame(index);
    if(index>=reel.length-1) return pauseFilm();
    frameId=requestAnimationFrame(tick);
  }
  frameId=requestAnimationFrame(tick);
}
async function prepare(){
  pauseFilm();
  const run=++revision;
  const i=+selectFighter.value, choice=motion.value, stage=stages[+scene.value];
  const second=choice==='wall'?i:choice==='dual'?(i+5)%10:choice==='skill' && fighters[i].spell==='counter'?0:(i+3)%10;
  const roster=[fighters[i],fighters[second]];
  byId('readout').textContent='正在载入动作…';
  byId('transport').disabled=true;
  const keys=new Set([stage.id,'fire','magic2',...roster.flatMap(f=>[
    f.id, f.id+'-art', f.id+'-action', f.signature,'magic'+Math.floor(fighters.indexOf(f)/4)
  ])]);
  const sprites={},portraits={};
  try {
    await Promise.all([...keys].map(async key=>{sprites[key]=await loadAsset(key)}));
  } catch {
    if(run===revision) byId('readout').textContent='缺少项目图集，可在下方查看存档画面。';
    return;
  }
  if(run!==revision) return;
  for(const f of roster) portraits[f.id]=sprites[f.id+'-art'];
  const view=new BattleView(film,stage,sprites[stage.id],sprites,portraits,['1P','2P'],{shake:false});
  const battle=new Battle({roster,mode:1});
  battle.phase='fight';
  const [left,right]=battle.p;
  if(choice==='wall') { left.x=1376; right.x=1504; }
  if(choice==='heavy') { left.x=675; right.x=922; }
  if(choice==='skill'){
    left.x=540;
    right.x=left.x+({trap:240,moon:193,dash:430,counter:242}[left.info.spell]??420);
  }
  if(choice==='ult'||choice==='dual') left.energy=right.energy=100;
  for(let t=0;t<60;t++){battle.step(); view.advance(battle)}
  const [focus,length]=movesToShow[choice];
  reel=[];
  for(let t=0;t<=length;t++){
    let input={};
    if(choice==='run') input={right:t<54,jump:t===34,light:t===45};
    else if(!t) input[{wall:'heavy',dual:'ult'}[choice]||choice]=true;
    const enemy={ult:choice==='dual'&&!t};
    if(choice==='skill' && left.info.spell==='counter') enemy.skill=t===0;
    battle.step([input,enemy]);
    view.advance(battle);
    const copy=arr=>arr.map(item=>({...item}));
    const match={...battle,p:copy(battle.p),shots:copy(battle.shots),casters:[...battle.casters]};
    reel.push({match,frame:view.frame,zoom:view.zoom,fx:copy(view.fx)});
  }
  filmView=view;
  timebar.max=length;
  showFrame(choice==='skill' && left.info.spell==='pillar'?35:focus);
  byId('transport').disabled=false;
  byId('caption').textContent={
    ult:`${left.info.ultimate}　${left.info.nova.tip}。留意施法者的手势与末段击退。`,
    skill:`${left.info.skill}　${left.info.tip}`,
    heavy:'比较第 6、11、13 帧的蓄力、踏入和接触。命中停顿期间原画保持不动。',
    run:'检查跑动中的支撑脚和道具，再看第 45 帧发起的空中攻击与落地。',
    dual:'观察前 49 帧两名施放者是否清晰可辨。两人均消耗能量。',
    wall:'观察两个角色的衣服、脚下光圈与头顶标签，尤其是重击闪光时。'
  }[choice];
}
fighters.forEach((f,i)=>selectFighter.add(new Option(f.name,i)));
stages.forEach((f,i)=>scene.add(new Option(f.name,i)));
for(const el of [selectFighter,scene,motion]) el.onchange=prepare;
byId('speed').onchange=()=>{if(frameId){pauseFilm(); startFilm()}};
timebar.oninput=()=>{pauseFilm(); showFrame(+timebar.value)};
byId('back').onclick=()=>{pauseFilm(); showFrame(+timebar.value-1)};
byId('forward').onclick=()=>{pauseFilm(); showFrame(+timebar.value+1)};
byId('rewind').onclick=()=>{pauseFilm(); showFrame(0); startFilm()};
play.onclick=startFilm;
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseFilm()});
prepare();

const pct=v=>v.toFixed(1)+'%';
const rate=r=>pct(100*r.wins/r.n);
const rowsOf=(data)=>data.map(cells=>'<tr>'+cells.map((a,i)=>i ? `<td>${a}</td>` : `<th scope="row">${a}</th>`).join('')+'</tr>').join('');
function stats(level) {
  const test=repeat[level], fresh=validation[level], old=samples[level], now=test.league;
  const names=test.fighters;
  for(const button of document.querySelectorAll('[data-level]')) button.setAttribute('aria-pressed',String(+button.dataset.level===level));
  byId('levels').innerHTML=rowsOf(names.map((name,i)=>[
    name,rate(old.league.rows[i]),`<strong>${rate(now.rows[i])}</strong>`,rate(fresh.rows[i]),
    now.waves.map(w=>pct(w[i]/720*100)).join('　')
  ]));
  const total=items=>rate(items.reduce((sum,x)=>({wins:sum.wins+x.wins,n:sum.n+x.n}),{wins:0,n:0}));
  byId('strategies').innerHTML=rowsOf(Object.entries(test.probes).map(([k,v])=>[k,total(old.probes[k]),total(v)]));
  const who=+byId('against').value;
  byId('pairs').innerHTML=rowsOf(names.flatMap((name,i)=>i===who?[]:[[name,rate(old.league.pairs[who][i]),rate(now.pairs[who][i]),rate(fresh.pairs[who][i])]]));
  const share=d=>pct(100*d.rows.reduce((a,b)=>a+b.ultDamage,0)/d.rows.reduce((a,b)=>a+b.damage,0));
  byId('metrics').textContent=`本档中位局长从 ${old.league.times[1]} 秒变为 ${now.times[1]} 秒。必杀伤害占比从 ${share(old.league)} 变为 ${share(now)}。独立复核的中位局长为 ${fresh.times[1]} 秒。`;
  byId('control').textContent=`本档 GLM 的胜率为 ${rate(now.rows[5])}。取消遇险时优先反击的分支，沿用本版招式参数，胜率为 ${rate(test.guardControl)}。`;
}
let selectedLevel=1;
fighters.forEach((f,i)=>byId('against').add(new Option(f.name,i)));
byId('against').value='3';
byId('against').onchange=()=>stats(selectedLevel);
for(const button of document.querySelectorAll('[data-level]')) button.onclick=()=>stats(selectedLevel=+button.dataset.level);
stats(selectedLevel);

const evidence={
  pillar:['火柱','Claude 在星穹圣殿预判 SEED 的落点。原版命中时只剩通用火花。新版保留四张火焰原画，按事件播放 20 个逻辑更新，判定只结算一次。站立扣 130，格挡扣 20，反击和走开均不扣体力。'],
  poses:['重击起手','樱落天阁的 GPT。原版重击与格挡共用起手。新版先后撤手臂、转移重心、踏入，再在第 13 帧开始攻击判定。出招和收招之间的肩线仍有跳动。'],
  mirror:['墙角镜像','霓虹之巅的两名 GLM 相距 128 个逻辑像素。二号换为玫瑰色，标签在最上层，镜头为召唤物让出空间。贴身时前臂与躯干仍会交叠，强光下两套深色衣服不易区分。'],
  dual:['同时必杀','Claude 和 Qwen 在同一帧施放必杀。旧版只展示后出图的二号，新版同时显示两张脸、双方名字和招式。基准中有 320 局双方首次必杀同帧触发。']
};
function setPair(id){
  const [label,caption]=evidence[id];
  for(const b of document.querySelectorAll('[data-shot]')) b.setAttribute('aria-pressed',String(b.dataset.shot===id));
  for(const key of ['previous','current']){
    const el=byId(key);
    el.src=(key==='previous'?'../会话2-模拟评测/':'')+id+'.jpg';
    el.alt=(key==='previous'?'优化前的':'本次复测的')+label;
    el.parentElement.href=el.src;
  }
  byId('observation').textContent=caption;
}
for(const button of document.querySelectorAll('[data-shot]')) button.onclick=()=>setPair(button.dataset.shot);
setPair('pillar');
