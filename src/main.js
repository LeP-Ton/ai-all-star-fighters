'use strict';

const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));
const modal = $('#modal');
const icons = {
  swords: 'M3 3l4 1 13 13-3 3L4 7zm14 17 3 2m1-8-7 7M21 3l-4 1-4 4m8-5-1 4-4 4m-8 2-4 4 3 3 4-4m-4 4-3 2m-1-8 7 7',
  duo: 'M12 20v-2a5 5 0 0 0-10 0v2m9-13a4 4 0 1 1-8 0 4 4 0 1 1 8 0M15 4a3.5 3.5 0 0 1 0 7m1 3c4.4 0 6 1.7 6 5v1',
  aim: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 1v4m0 14v4M1 12h4m14 0h4',
  keys: 'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2zM6 9h.1m3.8 0h.1m4 0h.1m3.8 0h.1M6 12h.1m3.8 0h.1m4 0h.1m3.8 0h.1M8 15.4h8',
  sound: 'M3 9h4l5-5v16l-5-5H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
  gear: 'M10 2h4l.7 2.5 2.2 1.3 2.6-.5 2 3.5-1.8 1.9v2.6l1.8 1.9-2 3.5-2.6-.5-2.2 1.3L14 22h-4l-.7-2.5-2.2-1.3-2.6.5-2-3.5 1.8-1.9v-2.6L2.5 8.8l2-3.5 2.6.5 2.2-1.3zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  expand: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  shrink: 'M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4',
  prev: 'M15.5 5l-7 7 7 7',
  next: 'M8.5 5l7 7-7 7',
  double: 'M4 5l7 7-7 7m9-14 7 7-7 7',
  stage: 'M2 19l7-12 4 6 3-5 6 11zM9 7l-4.4 7.5 4-1.4 2.4 1.5 2-1.6M16 4h.1',
  dice: 'M11 2q1-1 2 0l9 9q1 1 0 2l-9 9q-1 1-2 0l-9-9q-1-1 0-2zM12 7h.1m-.1 5h.1m-.1 5h.1M7 12h.1m9.9 0h.1',
  swap: 'M3 8h17l-4-4m5 12H4l4 4',
  pause: 'M8 5v14M16 5v14',
  close: 'M6 6l12 12M6 18 18 6',
  star: 'M12 1Q13 10 22 12 13 13 12 23 11 13 2 12 11 10 12 1ZM12 9v6m-3-3h6',
  sun: 'M12 2v5m0 10v5M2 12h5m10 0h5M5 5l4 4m6 6 4 4M5 19l4-4m6-6 4-4M8 3l8 18M3 8l18 8M3 16l18-8M8 21l8-18',
  twins: 'M9 3Q10 12 17 13 10 14 9 22 8 14 1 13 8 12 9 3ZM18 2l1 4 4 1-4 1-1 4-1-4-4-1 4-1Z',
  bat: 'M2 6l7 3 3-3 3 3 7-3-3 8-3-1-4 6-4-6-3 1Z',
  wave: 'M2 15c4-12 14-14 16-3-5-4-9 1-5 4 3 2 7 1 9-1M2 20c6-5 12 5 20 0',
  book: 'M3 4l9 2 9-2v15l-9 2-9-2zM12 6v15M6 8l3 1m-3 3 3 1',
  fan: 'M12 21L1 9q10-12 22 0ZM7 5l5 16 5-16M5 13q7-6 14 0',
  moon: 'M21 14A9 9 0 1 1 10 3 9 9 0 0 0 21 14Zm-4-11v6m-3-3h6',
  feather: 'M3 21L17 7M6 18V9l7-7h9v8l-6 6h-5l-2 2z',
  bolt: 'M14 2L4 14h7l-1 8 10-12h-7Z'
};
function icon(name) {
  const width = name === 'pause' ? 4 : name === 'dice' ? 2.4 : 1.85;
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;
}

const prefs = { sound: true, music: 34, sfx: 65, wins: 2, seconds: 60, level: 1, shake: true };
const storageKey = 'ai-all-stars.settings.1';
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  for (const k of Object.keys(prefs)) if (typeof saved?.[k] === typeof prefs[k]) prefs[k] = saved[k];
} catch { /* 禁用本地存储时继续使用默认设置。 */ }
const sound = new Soundtrack(prefs);
const scenes = {}, sprites = {}, portraits = {};
const selected = [0, 1];
const keys = new Set(), tapped = new Set(), pointers = new Map();
const binds = [
  { left:'KeyA', right:'KeyD', jump:'KeyW', guard:'KeyS', light:'KeyJ', heavy:'KeyK', skill:'KeyL', dash:'KeyU', ult:'KeyI' },
  { left:'ArrowLeft', right:'ArrowRight', jump:'ArrowUp', guard:'ArrowDown', light:'Numpad1', heavy:'Numpad2', skill:'Numpad3', dash:'Numpad4', ult:'Numpad5' }
];
let mode = 0, stage = 0, side = 0, match = null, view = null, loading = false;
let noticeTimer, acc = 0, lastTime = 0, lobbyTime = 0;
const labels = () => ['1P', ['CPU', '2P', '陪练'][mode]];

function savePrefs() {
  try { localStorage.setItem(storageKey, JSON.stringify(prefs)); } catch { /* 隐私模式无持久化。 */ }
  sound.volume();
  $$('[data-act=sound]').forEach(el => {
    el.innerHTML = icon(prefs.sound ? 'sound' : 'mute');
    el.setAttribute('aria-pressed', String(prefs.sound));
  });
}
function notify(message) {
  const n = $('#notice');
  n.textContent = message;
  n.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { n.hidden = true; }, 1600);
}
function art(id,priority='auto') {
  const img = new Image();
  img.fetchPriority = priority;
  img.src = artSource(id);
  return img;
}
function sceneFor(stageInfo) {
  return scenes[stageInfo.id] ??= art(stageInfo.id);
}
function portraitFor(f) {
  return portraits[f.id] ??= art(f.id+'-art','high');
}
function faceSheet(){
  // 样式表位于 src/ 下，传给背景变量的相对地址必须先按入口页解析。
  return new URL(artSource('faces'),document.baseURI).href;
}
function init() {
  // 演示页链接直接选好双方和场地，保留玩家自己的模式、难度和音量。
  const params=new URLSearchParams(location.search),id=params.get('duel'),pair=showcase(id);
  if(pair){
    selected[0]=fighters.findIndex(f=>f.id===id);
    selected[1]=fighters.findIndex(f=>f.id===(id===pair[0]?pair[1]:pair[0]));
    const requested=stages.find(s=>s.id===params.get('stage'));
    stage=stages.findIndex(s=>s.id===(requested?.id||pair[2]));
  }
  $$('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon));
  $('#modes').innerHTML = modes.map((name,i) =>
    `<button data-mode="${i}">${icon(['swords','duo','aim'][i])}${name}<i></i></button>`).join('');
  $('#cards').style.setProperty('--faces','url("'+faceSheet()+'")');
  $('#cards').innerHTML = fighters.map((f, i) => {
    const hanzi = f.id === 'wenxin' ? 'hanzi' : '';
    return `<button class="card" data-index="${i}" aria-label="${f.name}" style="--col:${(i%5)*25}%;--row:${Math.floor(i/5)*100}%;--tone:${f.color};--dark:${f.glow};--fx:-${f.face[0]}%;--fy:-${f.face[1]}%">
      <span class="art"><span class="face"></span></span><span class="label ${hanzi}">${f.name}</span></button>`;
  }).join('');
  savePrefs();
  updateSelection();
  buildPads();
  requestAnimationFrame(frame);
}

function updateSelection() {
  const tags = labels();
  selected.forEach((n,i) => {
    const f = fighters[n], img = $('#portrait' + i);
    const flip = (n % 2 === i) ? 1 : -1;
    img.style.setProperty('--flip', flip);
    img.parentElement.style.setProperty('--eyes', '-' + f.face[1] + '%');
    if (img.src !== portraitFor(f).src) {
      img.src = portraitFor(f).src;
      if (!matchMedia('(prefers-reduced-motion:reduce)').matches) {
        img.animate([{ opacity: .35, translate: `${i ? 4 : -4}rem 0` }, { opacity: 1, translate: '0 0' }],
          { duration: 280, easing: 'ease-out' });
      }
    }
    const name = $('#name' + i);
    name.innerHTML = `<span class="identity"><b class="flag">${tags[i]}</b><span class="role">${icon(f.emblem)}${f.title}</span><span class="spec">${f.type} · ${f.usage}</span></span>
      <strong class="${f.name.length > 7 ? 'long' : f.id === 'wenxin' ? 'chinese' : ''}">${f.name}</strong>`;
    name.setAttribute('aria-pressed', String(i === side));
    name.title = `点击为${tags[i]}选角 · ${f.skill} · ${f.tip}`;
  });
  $$('.card').forEach((card,i) => {
    const a = i === selected[0], b = i === selected[1];
    card.className = 'card' + (a ? ' p0 left' : '') + (b ? ' p1 right' : '') + (selected[side] === i ? ' focus' : '');
    card.querySelectorAll('.tag').forEach(el => el.remove());
    if (a) card.insertAdjacentHTML('beforeend','<b class="tag left">1P</b>');
    if (b) card.insertAdjacentHTML('beforeend',`<b class="tag right">${tags[1]}</b>`);
    card.setAttribute('aria-pressed', String(selected[side] === i));
  });
  $$('[data-mode]').forEach((btn,i) => btn.setAttribute('aria-pressed', String(i === mode)));
  const backdrop = $('.backdrop');
  if (backdrop.dataset.stage !== stages[stage].id) {
    backdrop.dataset.stage = stages[stage].id;
    backdrop.style.setProperty('--preview', 'url("' + sceneFor(stages[stage]).src + '")');
  }
  $('#stageName').innerHTML = icon('stage') + stages[stage].name;
  $('#switchSide').innerHTML = `${icon('swap')} 切换选手 <b class="${side ? 'right' : 'left'}">${tags[side]}</b><kbd>Tab</kbd>`;
  $('#start strong').textContent = mode === 2 ? '开始训练' : '开始对战';
  $('#rules').innerHTML = mode === 0
    ? `电脑难度<div class="stepper"><button aria-label="降低难度" data-level="-1">${icon('prev')}</button>
      <button aria-label="切换电脑难度" data-level="1">${difficulties[prefs.level]}</button>
      <button aria-label="提高难度" data-level="1">${icon('next')}</button></div>`
    : `<button class="shortcut" data-act="help">${icon('keys')}${mode === 1 ? '双人键位' : '训练说明'} <kbd>H</kbd></button>`;
  warmSelection();
}
function choose(index, who = side) {
  selected[who] = (index + fighters.length) % fighters.length;
  updateSelection();
  sound.play('select');
}
function changeSide(who) {
  side = who;
  updateSelection();
  notify('正在为 ' + labels()[side] + ' 选择角色');
}
function panel(name, title, content, close = true) {
  clearKeys();
  modal.className = name;
  modal.innerHTML = `${close ? `<button class="circle close" aria-label="关闭" data-act="back">${icon('close')}</button>` : ''}
    <h2 id="modalTitle">${title}</h2>${content}`;
  if (!modal.open) modal.showModal();
}
function command(action, text, primary = false) {
  return `<button data-act="${action}" class="command${primary ? ' primary' : ''}">${text}</button>`;
}
function help() {
  const movesText = ['移动','跳跃','格挡','冲刺','轻击','重击','专属技','必杀技'];
  const layout = [['A D','W','S','U','J','K','L','I'],['← →','↑','↓','4','1','2','3','5']];
  const columns = selected.map((n,i) => {
    const f = fighters[n];
    return `<article class="${i ? 'right' : 'left'}"><h3>${labels()[i]} · ${f.name}　${f.type}</h3>
      <div class="bindings">${layout[i].map((key,j) => `<div>${movesText[j]}<kbd>${key}</kbd></div>`).join('')}</div>
      <div class="description"><b>${f.skill}</b><p>${f.tip}</p><p><strong>必杀技　</strong>${f.ultimate}</p><p>${f.nova.tip}</p></div></article>`;
  }).join('');
  panel('help', '操作说明', `<div class="instructions">${columns}</div>
    <p class="hint">${mode === 1 ? '2P 可使用主键盘数字或小键盘。两位玩家共用键盘。' : mode === 2 ?
      '训练时能量常满、体力自动恢复，按 R 重置，按 G 切换陪练格挡。' : '人机模式只需操作 1P，右侧由电脑控制。'}
    <br>轻击命中后再按两次可打出三连击，也可衔接重击或专属技。能量满时可发动必杀技。
    <br>按住格挡可减伤，在命中前一瞬格挡可完全免伤。按 Esc 暂停或继续。
    ${match ? '' : '<br>选人时按 Tab 切换选手，方向键选择，右键可直接指定对手，回车开战。'}</p>`);
}
function settings() {
  const toggles = (label, name, entries) => `<div class="row">${label}<div>${entries.map(([value,text]) =>
    `<button class="choice" data-setting="${name}" data-value="${value}" aria-pressed="${prefs[name] === value}">${text}</button>`).join('')}</div></div>`;
  const volume = (label, name) => `<label class="row">${label}<div><input type="range" data-volume="${name}" value="${prefs[name]}"><output>${prefs[name]}%</output></div></label>`;
  panel('settings', '对战设置',
    toggles('赛制', 'wins', [[1,'一局定胜'],[2,'三局两胜']]) +
    toggles('每局时间', 'seconds', [[45,'45 秒'],[60,'60 秒'],[99,'99 秒']]) +
    toggles('镜头震动', 'shake', [[true,'开启'],[false,'关闭']]) +
    volume('背景音乐','music') + volume('游戏音效','sfx') + command('back','完成',true));
}
function stagePicker() {
  panel('stages', '选择场地', `<div class="stage-list">${stages.map((s, i) =>
    `<button data-pick="${i}" aria-pressed="${stage === i}"><img src="${sceneFor(s).src}" alt="">${s.name}</button>`).join('')}</div>`);
}
function pause() {
  if (!match || modal.open || match.phase === 'done') return;
  sound.fighting = false;
  panel('paused', '对战暂停', `<p>${modes[mode]}　·　${stages[stage].name}</p>` +
    command('back','继续游戏',true) + command('help','操作说明') + command('restart','重新开始') + command('home','返回选人'), false);
}
function back() {
  if (!modal.open || modal.className === 'result') return;
  if (match && modal.className === 'help') { modal.close(); pause(); return; }
  modal.close();
  clearKeys();
  if (match) sound.fighting = true;
  lastTime = performance.now();
}
function results() {
  const w = match.winner, f = match.p[w].info, stats = match.stats[w];
  sound.fighting = false;
  sound.play('win');
  const banner = `<div class="result-banner" style="background:${f.glow}">
    <img style="--fy:-${f.face[1]}%" src="${portraitFor(f).src}" alt="">
    <div><b>${f.name}</b><em>${match.score.join(' : ')}</em></div></div>`;
  panel('result', labels()[w] + ' 获胜', banner +
    `<p>命中 ${stats.hits} 次　·　最高 ${stats.best} 连击　·　${stages[stage].name}</p>` +
    command('restart','再战一场',true) + command('home','返回选人'), false);
}

function clearKeys() {
  keys.clear();
  tapped.clear();
  pointers.clear();
  $$('#touch button').forEach(el => el.classList.remove('on'));
}
function buildPads() {
  const pad = items => `<div class="pad">${items.map(([key,text]) => `<button data-key="${key}">${text}</button>`).join('')}</div>`;
  $('#touch').innerHTML = pad([['jump','跳'],['left','◀'],['guard','防'],['right','▶']]) +
    pad([['dash','冲刺'],['skill','技能'],['ult','必杀'],['heavy','重击'],['light','轻击']]);
  $$('#touch button').forEach(el => {
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      const code = binds[0][el.dataset.key];
      pointers.set(e.pointerId, code);
      tapped.add(code);
      el.classList.add('on');
    });
    el.addEventListener('lostpointercapture', e => {
      pointers.delete(e.pointerId);
      el.classList.remove('on');
    });
  });
}
function input() {
  const held = new Set([...keys, ...tapped, ...pointers.values()]);
  tapped.clear();
  return binds.map(binding => Object.fromEntries(Object.entries(binding).map(([k,code]) => [k,held.has(code)])));
}
const compactScreen = matchMedia('(max-aspect-ratio:3/4)');
const compactStats = $$('#compactStats div');
function updateCompactStats() {
  if (!compactScreen.matches) return;
  match.p.forEach((p,i) => {
    const box=compactStats[i];
    const title=`${p.info.name}　体力 ${p.hp}`;
    const cooldown=p.cooldown ? `${(Math.ceil(p.cooldown*10/FPS)/10).toFixed(1)} 秒` : '就绪';
    const status=`能量 ${p.energy}　技能 ${cooldown}`;
    if (box.firstElementChild.textContent!==title) box.firstElementChild.textContent=title;
    if (box.lastElementChild.textContent!==status) box.lastElementChild.textContent=status;
  });
}

function updateTraining() {
  $('#training [data-act=guard]').innerHTML = `陪练${match.guard ? '格挡' : '静止'} <kbd>G</kbd>`;
}
function showKeys() {
  const hint = (key, word) => `<span><kbd>${key}</kbd>${word}</span>`;
  const row = (i, commands) => `<div class="keyset ${i ? 'right' : 'left'}"><b>${labels()[i]}</b>${commands.map(c => hint(...c)).join('')}</div>`;
  $('#keybar').innerHTML = row(0,[['A D','移动'],['W','跳跃'],['S','格挡'],['U','冲刺']]) +
    (mode === 1 ? row(1,[['← → ↑ ↓','移动 / 跳防'],['1 2 3','轻 / 重 / 技'],['4 5','冲 / 必杀']]) :
      `<div class="keyset">${hint('J','轻击')}${hint('K','重击')}${hint('L','专属技')}${hint('I','必杀技')}${hint('Esc','暂停')}</div>`);
  if (mode === 1) {
    $('#keybar .left').insertAdjacentHTML('beforeend', hint('J K L I','轻 / 重 / 技 / 必杀'));
  }
}

// 网页首局只请求上场角色的图集。命中火花在第三张特效图上，所有对局均需要。
// 在选角稳定后分两路低优先级预取。切换选择后，旧队列完成当前图片就退出。
let warmTimer, selectionVersion=0;
function warmSelection(){
  const version=++selectionVersion;
  clearTimeout(warmTimer);
  if(match || loading || document.hidden || typeof embedded!=='undefined' || !location.protocol.startsWith('http')) return;
  const net=navigator.connection;
  if(net?.saveData || ['slow-2g','2g','3g'].includes(net?.effectiveType)) return;
  warmTimer=setTimeout(()=>{
    if(match || loading || document.hidden || version!==selectionVersion) return;
    const keys=battleKeys(selected.map(i=>fighters[i]),stages[stage]);
    keepSprites(keys);
    const queue=[...keys].filter(key=>!sprites[key]);
    async function warm(){
      while(queue.length && version===selectionVersion && !match && !loading && !document.hidden){
        const id=queue.shift();
        const image=sprites[id]=art(id,'low');
        try { await image.decode(); }
        catch { if(sprites[id]===image && !loading && !match) delete sprites[id]; }
      }
    }
    warm();
    warm();
  },900);
}

function keepSprites(keys) {
  // 换人后只保留本局图集的强引用，避免移动端累积十人的高清解码表面。
  for(const id of Object.keys(sprites)) if(!keys.has(id)) delete sprites[id];
}

function battleImages(roster,stageInfo) {
  const images=new Set([sceneFor(stageInfo),...roster.map(portraitFor)]);
  const keys=battleKeys(roster,stageInfo);
  keepSprites(keys);
  for(const id of keys) {
    const img=sprites[id] ??= art(id);
    img.fetchPriority='auto';
    images.add(img);
  }
  return [...images];
}

async function prepareBattle(roster,stageInfo) {
  const images=battleImages(roster,stageInfo);
  const notice=$('#notice');
  let done=0, visible=false;
  const progress=()=>{ notice.textContent=`正在载入对战　${done} / ${images.length}`; };
  // 慢速连接持续显示进度，缓存命中或离线启动时避免提示闪烁。
  const timer=setTimeout(()=>{
    clearTimeout(noticeTimer);
    visible=true;
    progress();
    notice.hidden=false;
  },200);
  try {
    await Promise.all(images.map(async image=>{
      if (image.complete && !image.naturalWidth) image.src=image.src;
      await image.decode();
      done++;
      if (visible) progress();
    }));
  } finally {
    visible=false;
    clearTimeout(timer);
    notice.hidden=true;
  }
}

async function start() {
  if (loading) return;
  loading = true;
  selectionVersion++;
  clearTimeout(warmTimer);
  const roster = selected.map(i => fighters[i]), stageInfo = stages[stage];
  try {
    await prepareBattle(roster,stageInfo);
  } catch {
    notify(location.protocol==='file:' ? '素材未能载入，请检查游戏文件。' : '素材未能载入，请检查网络并再次开始。');
    return;
  } finally {
    loading = false;
  }
  modal.close();
  clearKeys();
  match = new Battle({ roster, mode, level: prefs.level, wins: prefs.wins, seconds: prefs.seconds });
  view = new BattleView($('#screen'), stageInfo, scenes[stageInfo.id], sprites, portraits, labels(), prefs);
  $('#notice').hidden = $('#select').hidden = true;
  $('#arena').hidden = false;
  $('#game').style.setProperty('--scene', 'url("' + scenes[stageInfo.id].src + '")');
  $('#matchSummary').innerHTML = '<strong>✦　' + stageInfo.name + '　✦</strong>' +
    '<span>' + modes[mode] + (mode === 2 ? '' : '　·　' + (prefs.wins === 2 ? '三局两胜' : '一局定胜')) + '</span>';
  $('#arena').classList.toggle('duel', mode === 1);
  $('#training').hidden = mode !== 2;
  updateTraining();
  showKeys();
  sound.fighting = true;
  lastTime = performance.now();
  acc = 0;
  view.draw(match);
  updateCompactStats();
}

function home() {
  modal.close();
  clearKeys();
  match = view = null;
  sound.fighting = false;
  $('#arena').hidden = true;
  $('#select').hidden = false;
  updateSelection();
}
function frame(now) {
  const dt = clamp(now - lastTime, 0, 100);
  lastTime = now;
  if (!modal.open) {
    if (match) {
      acc += dt * FPS / 1000;
      while (acc >= 1 && match.phase !== 'done') {
        match.step(input());
        for (const e of match.events) sound.play(e.type,e.heavy);
        view.advance(match);
        acc--;
      }
      view.draw(match);
      updateCompactStats();
      if (match.phase === 'done') results();
    } else if (now - lobbyTime > 32) {
      lobbyTime = now;
      menuStars($('#stars'), now / 1000);
    }
  }
  requestAnimationFrame(frame);
}

async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { notify('当前窗口未开放全屏，可用浏览器全屏功能。'); }
}
function act(action) {
  switch (action) {
    case 'start': case 'restart': start(); break;
    case 'pause': pause(); break;
    case 'home': home(); break;
    case 'back': back(); break;
    case 'swap': changeSide(1 - side); break;
    case 'random': choose(selected[side] + 1 + Math.floor(Math.random() * (fighters.length - 1))); break;
    case 'help': help(); break;
    case 'settings': settings(); break;
    case 'stages': stagePicker(); break;
    case 'sound': prefs.sound = !prefs.sound; savePrefs(); sound.play('ui'); break;
    case 'fullscreen': fullscreen(); break;
    case 'guard': match.guard = !match.guard; updateTraining(); break;
    case 'reset': match.reset(); view.clear(); clearKeys(); break;
  }
}
document.addEventListener('fullscreenchange', () => {
  $('[data-act=fullscreen]').innerHTML = icon(document.fullscreenElement ? 'shrink' : 'expand');
});
document.addEventListener('pointerdown', () => sound.unlock());
document.addEventListener('click', event => {
  const btn = event.target.closest('button');
  if (!btn || loading || btn.dataset.key) return;
  const d = btn.dataset;
  if (d.index !== undefined) { choose(+d.index); return; }
  if (d.act !== 'sound') sound.play('ui');
  if (d.act) act(d.act);
  else if (d.side !== undefined) changeSide(+d.side);
  else if (d.mode !== undefined) { mode = +d.mode; side = 0; updateSelection(); }
  else if (d.stage) { stage = (stage + +d.stage + stages.length) % stages.length; updateSelection(); }
  else if (d.pick !== undefined) { stage = +d.pick; updateSelection(); back(); }
  else if (d.level) { prefs.level = (prefs.level + +d.level + 3) % 3; savePrefs(); updateSelection(); }
  else if (d.setting) {
    prefs[d.setting] = JSON.parse(d.value);
    savePrefs();
    btn.parentElement.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button === btn)));
  }
});
$('#cards').addEventListener('contextmenu', event => {
  const el = event.target.closest('.card');
  if (!el || loading) return;
  event.preventDefault();
  choose(+el.dataset.index, 1);
});
modal.addEventListener('input', e => {
  const el = e.target;
  if (!el.dataset.volume) return;
  prefs[el.dataset.volume] = +el.value;
  el.nextElementSibling.value = el.value + '%';
  if (+el.value) prefs.sound = true;
  savePrefs();
});
modal.addEventListener('cancel', e => { e.preventDefault(); back(); });
modal.addEventListener('click', e => {
  if (e.target !== modal) return;
  const r = modal.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) back();
});

const codeOf = e => e.code.replace(/^Digit/, 'Numpad');
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || loading) return;
  sound.unlock();
  const code = codeOf(e);
  if (modal.open) {
    if (code === 'Escape') { e.preventDefault(); if (!e.repeat) back(); }
    return;
  }
  if (code === 'KeyM' || code === 'KeyF') {
    if (!e.repeat) act(code === 'KeyM' ? 'sound' : 'fullscreen');
    return;
  }
  if (match) {
      // 阻止同一次 Esc 先打开暂停菜单，又触发浏览器的默认弹窗关闭操作。
      if (code === 'Escape' || code === 'KeyP') { e.preventDefault(); if (!e.repeat) pause(); return; }
    if (code === 'KeyH') { if (!e.repeat) help(); return; }
    if (mode === 2 && (code === 'KeyR' || code === 'KeyG')) {
      if (!e.repeat) act(code === 'KeyR' ? 'reset' : 'guard');
      return;
    }
    if (binds.some(bind => Object.values(bind).includes(code))) {
      e.preventDefault();
      if (!e.repeat) { tapped.add(code); keys.add(code); }
    }
    return;
  }
  const controls = {
    Tab: 'swap', KeyH: 'help', KeyR: 'random', Enter: 'start', Space: 'start',
    ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1, ArrowDown: 5, ArrowUp: -5
  };
  if (code in controls) {
    e.preventDefault();
    const command = controls[code];
    if (typeof command === 'number') choose(selected[side] + command);
    else if (!e.repeat) act(command);
  }
});
document.addEventListener('keyup', e => keys.delete(codeOf(e)));
window.addEventListener('blur', () => { clearKeys(); pause(); });
document.addEventListener('visibilitychange', () => {
  sound.volume();
  if (document.hidden) { clearKeys(); pause(); }
});
init();
