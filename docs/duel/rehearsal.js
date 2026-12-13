'use strict';

// 八秒示范与必杀演出，只向原战斗引擎传递按键，不以插值或直接扣血替代实战。
function performanceInput(t,scene='duel'){
  const a={},b={};
  if(scene!=='duel'){
    if(t===25){
      a.ult=scene==='qwen'||scene==='both';
      b.ult=scene==='claude'||scene==='both';
    }
    return [a,b];
  }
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
function rehearsal(scene){
  const roster=['qwen','claude'].map(id=>fighters.find(f=>f.id===id));
  const game=new Battle({roster,mode:1});
  game.phase='fight';
  if(scene!=='duel') for (const p of game.p) p.energy=100;
  return game;
}

function recordPerformance(view,scene){
  const battle=rehearsal(scene),reel=[];
  const copy=arr=>arr.map(item=>({...item}));
  view.clear();
  for(let t=0;t<(scene==='duel'?480:186);t++){
    battle.step(performanceInput(t,scene));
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
    if(key.endsWith('-spirit')) return scene==='both'||key===scene+'-spirit';
    if(key==='fire') return scene!=='qwen';
    return true;
  });
}
