'use strict';

// 八秒示范与必杀演出，只向原战斗引擎传递按键，不以插值或直接扣血替代实战。
function performanceInput(t,scene='duel',lead='qwen'){
  const [left,right]=showcase(lead);
  const a={},b={};
  if(scene==='air') return airInput(t);
  if(scene!=='duel'){
    if(t===25){
      a.ult=scene===left||scene==='both';
      b.ult=scene===right||scene==='both';
    }
    return [a,b];
  }
  if(left!=='qwen') return pairInput(t,left);
  if(t>=17 && t<62){a.right=true;b.left=true;}
  if(t===62) a.light=true;
  if(t>=60 && t<78) b.guard=true;
  if(t===87) b.heavy=true;
  if(t>=99 && t<115) a.guard=true;
  if(t>=116 && t<165) a.left=true;
  if(t>=127 && t<165) b.right=true;
  if(t===165) a.skill=true;
  if(t===229) b.skill=true;
  if(t===303) a.dash=true;
  if(t>=322 && t<366) a.right=true;
  if(t>=310 && t<323) b.left=true;
  if(t===330) a.jump=true;
  if(t===357) a.light=true;
  if(t>=387 && t<402) b.right=true;
  if(t===391) a.heavy=true;
  return [a,b];
}
// 两次跳入分别演示被挡和命中，最后一次重击完整播放回收。
function airInput(t){
  const a={},b={};
  if(t>=10 && t<43){a.right=true;b.left=true;}
  if(t>=43 && t<73) a.right=true;
  if(t===43) a.jump=true;
  if(t===64) a.light=true;
  if(t>=57 && t<93) b.guard=true;
  if(t>=94 && t<119) a.left=true;
  if(t>=119 && t<150) b.left=true;
  if(t===119) b.jump=true;
  if(t===141) b.heavy=true;
  if(t>=176 && t<213) a.right=true;
  if(t===214) a.heavy=true;
  return [a,b];
}

function pairInput(t,left){
  const a={},b={};
  const book=left==='glm',wave=left==='deepseek';
  if(t>=14&&t<63){a.right=true;b.left=true;}
  if(t===63) a.light=true;
  if(t>=57&&t<82) b.guard=true;
  if(t===90) b.heavy=true;
  if(t>=102&&t<118) a.guard=true;
  if(t>=117&&t<(book?149:159)) a.left=true;
  if(!book&&t>=133&&t<161) b.right=true;
  if(book){
    if(t===156) b.skill=true;
    if(t===173) a.skill=true;
    if(t>=231&&t<264) b.right=true;
    if(t>=229&&t<263) a.left=true;
  }else{
    if(t===163) a.skill=true;
    if(left==='gpt'&&t>=209&&t<236) b.left=true;
    if(t===(left==='gemini'?267:238)) b.skill=true;
  }
  if(left==='gemini'){
    if(t>=249&&t<300) a.right=true;
    if(t>=315&&t<350) b.left=true;
    if(t===346) a.dash=true;
    if(t===380) a.light=true;
    if(t===395) a.light=true;
    if(t===412) a.heavy=true;
    return [a,b];
  }
  if(t===311) a.dash=true;
  if(t>=328&&t<379) a.right=true;
  if(t>=310&&t<(wave?350:333)) b.left=true;
  if(!wave&&t===338) a.jump=true;
  if(!wave&&t===365) a.light=true;
  if(t===403) a.heavy=true;
  return [a,b];
}

function rehearsal(scene,lead='qwen'){
  const roster=showcase(lead).slice(0,2).map(id=>fighters.find(f=>f.id===id));
  const game=new Battle({roster,mode:1});
  game.phase='fight';
  if(scene!=='duel' && scene!=='air') for (const p of game.p) p.energy=100;
  return game;
}

function recordPerformance(view,scene,lead='qwen'){
  const battle=rehearsal(scene,lead),reel=[];
  const copy=arr=>arr.map(item=>({...item}));
  view.clear();
  for(let t=0;t<(scene==='duel'?480:scene==='air'?288:186);t++){
    battle.step(performanceInput(t,scene,lead));
    view.advance(battle);
    const match={...battle,p:copy(battle.p),shots:copy(battle.shots),casters:[...battle.casters]};
    reel.push({match,frame:view.frame,zoom:view.zoom,fx:copy(view.fx)});
  }
  return reel;
}
function paintPerformance(view,snapshot){
  const {match,frame,zoom,fx}=snapshot;
  Object.assign(view,{frame,zoom,fx});
  view.draw(match);
}

// 八秒交锋没有必杀，两个大图集留到相应选段。结算、受击与技能图标仍用游戏清单。
function performanceKeys(scene,roster,stage){
  const keys=[stage.id,...roster.map(f=>f.id+'-art'),...battleKeys(roster,stage)];
  return keys.filter(key=>{
    if(scene==='air' && (key==='fire'||key==='spells-set')) return false;
    if(key.endsWith('-spirit')) return scene==='both'||key===scene+'-spirit';
    if(key==='fire') return scene!=='qwen';
    return true;
  });
}
