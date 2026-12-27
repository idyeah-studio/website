import {createGame, scores, award, undo} from './engine.mjs';
import {mainRoundComplete, finalSlidesFrom, restoreMainGame, createFinalPlayer} from './final-round.mjs';
const $ = s => document.querySelector(s);
const main=$('#main'), scoreboard=$('#scoreboard'), audio=$('#audio'), dialog=$('#dialog');
const KEY='hai-hukku-game-v1';
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
const time=n=>`${Math.floor((n||0)/60)}:${String(Math.floor((n||0)%60)).padStart(2,'0')}`;
const colors=['#e7c88b','#9ebbd5','#c6b6d4','#a4c3b1'];
let deck, config, mainClues=[], finalSlides=[], finalSlide=0, finalVideos=[], clues=[], game=null, screen='intro', setupNames=[], setupCount=3, selected=new Set(), currentMedia=null, mute=false;
try { mute=localStorage.getItem('hai-hukku-muted')==='true'; } catch {}
let volume=1, soundSession=null, finalPlayer=null;
// A new page load should try the intro again; Pause applies to this visit only.
let introPaused=false, introNeedsGesture=false;
try { const saved=Number(localStorage.getItem('hai-hukku-volume') ?? 1); if(Number.isFinite(saved))volume=Math.max(0,Math.min(1,saved)); } catch {}
audio.muted=mute;audio.volume=volume;
function notify(message){$('#status').textContent=message;}
function save(){try{localStorage.setItem(KEY,JSON.stringify(game));}catch{notify('This browser cannot save progress. Keep this tab open to finish your game.');}}
function stop(){audio.autoplay=false;audio.pause();audio.removeAttribute('src');audio.load();currentMedia=null;document.body.classList.remove('is-playing');}
function rememberIntroPause(paused){introPaused=paused;}
function isIntroMusic(){return !!deck&&currentMedia?.src===deck.intro.src;}
function pause(){if(isIntroMusic()){rememberIntroPause(true);introNeedsGesture=false;}audio.autoplay=false;audio.pause();syncAudio();}
function setText(selector,text){const element=$(selector);if(element&&element.textContent!==text)element.textContent=text;}
function renderScores(){
  scoreboard.hidden=!game || ['intro','setup','final'].includes(screen);
  if(scoreboard.hidden)return;
  const totals=scores(game,clues), high=Math.max(...Object.values(totals));
  scoreboard.style.setProperty('--teams',game.teams.length);scoreboard.classList.toggle('four',game.teams.length===4);
  scoreboard.innerHTML=game.teams.map((t,i)=>`<div class="scorecard ${totals[t.id]===high&&high>0?'leading':''}" style="--team-color:${colors[i]}"><div class="team-name" title="${escape(t.name)}">${escape(t.name)}</div><div class="score" aria-label="${escape(t.name)}: ${money(totals[t.id])}">${money(totals[t.id])}</div></div>`).join('');
}
function intro(){
  const done=game?Object.keys(game.awards).length:0;
  return `<section class="intro"><div class="hero"><div class="hero-copy"><p class="eyebrow">27 years. One beautiful duet.</p><h1 class="hero-title"><span>Hai hukku,</span><span><em>hai hukku..</em></span><span class="host-line"><small>with</small> Raji-Dharmesh</span></h1><p class="description">A night of timeless songs, shared memories,<br>and a little friendly competition.</p><div class="actions">${game&&done?`<button class="primary" data-action="resume">Resume celebration</button><button class="quiet" data-action="setup">New game</button>`:`<button class="primary" data-action="setup">Enter celebration</button>`}<button class="quiet" data-action="intro-audio" id="intro-audio">♫ Play Hai Hukku</button></div><p class="intro-audio-hint" id="intro-audio-hint" role="status" hidden>Click anywhere on the cover to start the music.</p></div><div class="hero-art"><div class="halo" aria-hidden="true"></div><div class="couple-glow" aria-hidden="true"></div><span class="sparkle s1" aria-hidden="true">✦</span><span class="sparkle s2" aria-hidden="true">✧</span><span class="sparkle s3" aria-hidden="true">✦</span><svg class="cover-heart heart-1" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg><svg class="cover-heart heart-2" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg><svg class="cover-heart heart-3" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg><div class="anniversary-seal" aria-label="27 years together"><strong>27</strong><span>YEARS TOGETHER</span></div><img class="couple-avatar" src="media/raji-dharmesh-dance.png" alt="Raji and Dharmesh dancing in burgundy and camel winter outfits"></div></div><footer class="intro-footer"><div class="jeopardy-note"><b>JEOPARDY</b><span>A musical celebration · Kumar Sanu edition</span></div><span class="edition">SIX CATEGORIES · THIRTY MEMORIES</span></footer></section>`;
}
function setup(){return `<section class="setup"><div class="steps" aria-label="Step 2 of 3"><span></span><span class="active"></span><span></span></div><p class="eyebrow">THE GUEST LIST</p><h1>A little friendly competition.</h1><p class="description">Choose two, three or four teams, then give them names of their own.</p><form id="setup-form"><div class="setup-card"><fieldset class="team-count"><legend>Number of teams</legend><div class="choices">${[2,3,4].map(n=>`<button type="button" data-count="${n}" aria-pressed="${n===setupCount}">${n} teams</button>`).join('')}</div></fieldset><div class="name-grid">${Array.from({length:setupCount},(_,i)=>`<div class="name-field"><label for="name-${i}">TEAM ${i+1}</label><input id="name-${i}" name="team-${i}" maxlength="32" value="${escape(setupNames[i]||`Team ${i+1}`)}" autocomplete="off" required></div>`).join('')}</div></div><p class="description">The host can award each clue to more than one team. Scores stay visible throughout the game.</p><div class="actions"><button type="button" data-action="home">Back</button><button class="primary" type="submit">Let the music begin</button></div></form></section>`;}
function board(){
  const done=mainClues.filter(c=>Object.hasOwn(game.awards,c.id)).length;
  return `<section><div class="board-head"><div><p class="eyebrow">RAJI & DHARMESH · MUSICAL JEOPARDY</p><h1>The stage is yours.</h1></div><span class="round-count">${done} / ${mainClues.length} CLUES PLAYED</span></div><div class="board" aria-label="Jeopardy board">${deck.categories.map(c=>`<div class="category">${escape(c.title)}</div>`).join('')}${[0,1,2,3,4].map(row=>deck.categories.map(cat=>{const c=cat.clues[row],used=Object.hasOwn(game.awards,c.id);return `<button class="tile ${used?'used':''}" data-clue="${c.id}" aria-label="${escape(cat.title)}, ${money(c.value)}${used?', played — review award':''}" title="${escape(cat.title)} · ${money(c.value)}${used?' · Review award':''}">${used?'✓':money(c.value)}</button>`;}).join('')).join('')}</div><div class="board-tools"><p>${done===mainClues.length?'The board is complete. Time to celebrate.':'Played clues stay available to review or correct.'}</p><div class="actions"><button class="quiet" data-action="undo" ${game.history.length?'':'disabled'}>↶ Undo last award</button><button class="quiet" data-action="names">Team names</button>${finalVideos.length?`<button class="${mainRoundComplete(game,mainClues)?'primary':'quiet'}" data-action="final" ${mainRoundComplete(game,mainClues)?'':'disabled'} title="Complete all ${mainClues.length} main-board clues to unlock">${mainRoundComplete(game,mainClues)?'Final Round →':'Final Round · '+done+'/'+mainClues.length}</button>`:''}<button class="${done===mainClues.length?'primary':'quiet'}" data-action="results">${clues.every(c=>Object.hasOwn(game.awards,c.id))?'See the winners':'View scores'}</button></div></div></section>`;
}
function wave(){return `<div class="wave" aria-hidden="true">${[18,31,45,26,54,35,48,22,40,52,29,18].map((h,i)=>`<i style="--h:${h}px;--delay:${i*.06}s"></i>`).join('')}</div>`;}
function player(){return `<div class="player"><div class="player-main"><button id="play" data-action="play" aria-label="Play audio">▶ Play</button><button data-action="replay" aria-label="Replay from the beginning">↺</button><input id="seek" type="range" min="0" max="100" step="0.1" value="0" aria-label="Audio position"><span id="audio-time" class="time">0:00 / 0:00</span><button class="loop" data-action="loop" aria-pressed="false">Loop</button></div><div class="player-footer"><span class="playback-state" id="playback-state" role="status">Ready to play</span><a id="open-audio" target="_blank" rel="noopener">Open audio separately</a></div></div>`;}
function picks(){return `<div class="team-choices">${game.teams.map(t=>`<label class="team-pick"><input type="checkbox" name="winner" value="${t.id}" ${selected.has(t.id)?'checked':''}><span>${escape(t.name)}</span></label>`).join('')}</div>`;}
function clueView(){
  const c=clues.find(c=>c.id===game.active),cat=deck.categories.find(cat=>cat.clues.some(x=>x.id===c.id));
  const used=Object.hasOwn(game.awards,c.id),revealed=game.revealed;
  const visual=c.image?`<img class="clue-picture${c.imageFit==='cover'?' cover':''}" src="${c.image}" alt="Song picture clue">`:c.prompt?`<h2 class="clue-prompt">${escape(c.prompt)}</h2>`:wave();
  const answer=revealed?`<p class="answer-label">THE SONG</p><p class="answer-name">${escape(c.answer)}</p>`:'';
  return `<section><div class="clue-top"><button class="quiet" data-action="board">Back to board</button><p>${used?'REVIEWING A PLAYED CLUE':'A SONG. A MEMORY. YOUR MOMENT.'}</p></div><div class="clue-layout"><div><article class="clue-card ${c.image?'picture-card':''} ${revealed?'is-revealed':''}"><header class="clue-heading"><h1>– ${escape(cat.title)} –</h1><div class="clue-value">${money(c.value)}</div></header><div class="clue-body ${c.image?'picture':''}">${visual}${answer}</div>${(revealed?c.answerAudio:c.clueAudio)?player():''}</article><div class="reveal-row">${revealed?`${c.clueAudio?'<button data-action="clue-again">Replay short clue</button>':''}${c.answerAudio?'<button data-action="answer-again">♫ Replay song</button>':c.answerLink?`<a class="song-source-link" href="${escape(c.answerLink)}" target="_blank" rel="noopener">Play song on YouTube ↗</a><span class="audio-pending">Audio clip to be added</span>`:''}`:`<button class="primary" data-action="reveal">${c.clueAudio?'Reveal & play full clip':c.answerAudio?'Reveal & play song':'Reveal song'}</button>`}</div></div><aside class="award-panel"><h2>Who got it right?</h2><p class="description">Select all correct teams. Each team earns <strong>${money(c.value)}</strong>.</p>${picks()}<div class="actions"><button class="primary" id="award" data-action="award" ${selected.size?'':'disabled'}>${used?'Update award':'Award '+money(c.value)}</button><button data-action="no-winners">${used?'Clear this award':'No correct teams'}</button></div><p class="description" style="margin:15px 0 0">${used?'Updating replaces the previous award.':'Awarding returns you to the board.'}</p></aside></div></section>`;
}
function results(){
  const totals=scores(game,clues),rank=[...game.teams].sort((a,b)=>totals[b.id]-totals[a.id]);const best=totals[rank[0].id],leaders=rank.filter(t=>totals[t.id]===best);
  return `<section class="results"><p class="eyebrow">${clues.every(c=>Object.hasOwn(game.awards,c.id))?'THE FINAL SCORES':'THE SCORES SO FAR'}</p><h1>A night to remember.</h1><p class="winner">${leaders.map(t=>escape(t.name)).join(' & ')} ${leaders.length>1?'are tied':'leads'} with ${money(best)}</p><div class="result-list">${rank.map((t,i)=>`<div class="rank"><span>${i+1}. ${escape(t.name)}</span><strong>${money(totals[t.id])}</strong></div>`).join('')}</div><div class="actions"><button class="primary" data-action="board">Back to board</button><button data-action="setup">New game</button></div></section>`;
}
function finalView(){
  return `<section class="final-lobby"><div class="final-head"><h1>Final Round <span class="final-page">${finalSlide+1} / ${finalSlides.length}</span></h1><div class="actions"><nav class="final-navigation" aria-label="Final Round slides"><button class="quiet" data-final-step="-1" aria-label="Previous Final Round slide" ${finalSlide===0?'disabled':''}>← Previous</button><button class="quiet" data-final-step="1" aria-label="Next Final Round slide" ${finalSlide===finalSlides.length-1?'disabled':''}>Next →</button></nav><button class="quiet" data-action="board">Main board</button><button class="quiet" data-action="final-restart">↺ Replay all</button><button class="primary" id="wall-play" data-action="final-wall-play">▶ Play all videos</button></div></div><div class="final-grid-videos">${finalVideos.map((c,i)=>`<article class="final-tile" id="final-tile-${i}"><video class="wall-video" src="${escape(c.questionClip)}" ${c.poster?`poster="${escape(c.poster)}"`:''} muted playsinline loop preload="auto" aria-label="Video ${'ABCD'[i]}"></video><button class="final-tile-caption" data-final-reveal="${i}" aria-label="Reveal video ${'ABCD'[i]}"><span>${'ABCD'[i]}</span><strong id="final-title-${i}">Reveal &amp; play</strong><span class="final-reveal-icon" aria-hidden="true">♫</span></button></article>`).join('')}</div></section>`;
}
function syncFinalControls(state){
  setText('#wall-play',state.playing?'Ⅱ Pause':'▶ Play all videos');
  finalVideos.forEach((track,index)=>{
    const revealed=state.revealed.includes(index),letter='ABCD'[index];
    setText(`#final-title-${index}`,revealed?track.answer:'Reveal & play');
    $(`#final-tile-${index}`)?.classList.toggle('is-revealed',state.active===index);
    $(`[data-final-reveal="${index}"]`)?.setAttribute('aria-label',revealed?`Replay original song ${letter}`:`Reveal video ${letter}`);
  });
}
function pauseFinalMedia(){finalPlayer?.pause();}
function syncVideoSound(){finalPlayer?.setSound(mute,volume);}
async function playFinalWall(restart=false){
  try{await finalPlayer?.playAll(restart);}catch(error){notify(error.name==='NotAllowedError'?'Press Play all videos to start.':'A video could not start. Try Play all videos again.');}
}
async function revealFinalVideo(index){
  try{await finalPlayer?.reveal(index);}catch(error){notify('The original song could not start. Press its reveal button to try again.');}
}

function render(){
  finalPlayer?.dispose();finalPlayer=null;
  if(screen==='final'&&!mainRoundComplete(game,mainClues))screen='board';
  // Keep the intro on the same audio element through cover and team setup.
  const keepIntro=['intro','setup'].includes(screen)&&isIntroMusic();
  if(!keepIntro)stop();
  document.body.dataset.screen=screen;main.innerHTML=({intro,setup,board,clue:clueView,results,final:finalView}[screen])();renderScores();main.focus({preventScroll:true});updateSound();
  if(screen==='intro'){if(!keepIntro)setMedia(deck.intro);if(!introPaused&&audio.paused)void play({autoplay:true});}
  if(screen==='setup'&&isIntroMusic()){
    const button=document.createElement('button');button.type='button';button.className='quiet';button.dataset.action='intro-audio';button.id='intro-audio';
    $('#setup-form .actions').append(button);
  }
  if(screen==='clue'){const c=clues.find(c=>c.id===game.active);setMedia(game.revealed?c.answerAudio:c.clueAudio);}
  if(screen==='final'){
    setMedia(finalSlides[finalSlide].backingAudio);
    const videos=[...document.querySelectorAll('.wall-video')];
    finalPlayer=createFinalPlayer(videos,audio,finalVideos,syncFinalControls);syncVideoSound();
    videos.forEach(video=>video.addEventListener('error',()=>notify('A video could not load. Reload the page to try again.')));
  }
  syncAudio();
}
function setMedia(media){
  if(!media)return;
  currentMedia=media;audio.src=new URL(media.src,import.meta.url).href;audio.loop=!!media.loop;audio.muted=mute;audio.volume=volume;audio.load();syncAudio();
}
async function play({autoplay=false}={}){
  if(!audio.getAttribute('src'))return;
  if(isIntroMusic()&&!autoplay)rememberIntroPause(false);
  try{await audio.play();if(isIntroMusic())introNeedsGesture=false;if($('#intro-audio-hint'))$('#intro-audio-hint').hidden=true;syncAudio();if(mute||volume===0)notify('Playback is muted. Use Check sound to turn the volume up.');}
  catch(e){if(e.name==='AbortError')return;if(autoplay&&e.name==='NotAllowedError'&&isIntroMusic()){introNeedsGesture=!introPaused;if($('#intro-audio-hint'))$('#intro-audio-hint').hidden=false;syncAudio();return;}const message=e.name==='NotAllowedError'?'Press Play to allow audio in this browser.':'Audio could not start. Use Open audio separately to try the clip directly.';notify(message);if($('#playback-state'))$('#playback-state').textContent=message;}
}
function syncAudio(){
  $('#play')?.setAttribute('aria-label',audio.paused?'Play audio':'Pause audio');setText('#play',audio.paused?'▶ Play':'Ⅱ Pause');
  if($('#audio-time'))$('#audio-time').textContent=`${time(audio.currentTime)} / ${time(Number.isFinite(audio.duration)?audio.duration:currentMedia?.duration)}`;
  if($('#seek'))$('#seek').value=audio.duration?String(100*audio.currentTime/audio.duration):'0';
  $('[data-action="loop"]')?.setAttribute('aria-pressed',String(audio.loop));
  setText('#intro-audio',audio.paused?'♫ Play Hai Hukku':'Ⅱ Pause Hai Hukku');
  $('#intro-audio')?.setAttribute('aria-pressed',String(!audio.paused));
  const state=mute||volume===0?'Muted — use Check sound':audio.error?'Audio unavailable':audio.ended?'Clip finished':audio.paused?'Ready to play':audio.readyState<3?'Loading audio…':`Playing · volume ${Math.round(volume*100)}%`;
  if($('#playback-state'))$('#playback-state').textContent=state;
  if($('#sound-state'))$('#sound-state').textContent=state;
  if($('#open-audio')&&currentMedia)$('#open-audio').href=new URL(currentMedia.src,import.meta.url).href;
  setText('#sound-test',soundSession?.tested&&!audio.paused?'Pause test song':'Test question audio');
  document.body.classList.toggle('is-playing',!audio.paused);
  document.body.classList.toggle('intro-dancing',isIntroMusic()&&!audio.paused&&!audio.ended&&!mute&&volume>0);
}
function updateSound(){$('#sound').textContent=mute?'Unmute':'Mute';$('#sound').setAttribute('aria-pressed',String(mute));$('#sound').setAttribute('aria-label',mute?'Unmute audio':'Mute audio');}
function saveSound(){audio.muted=mute;audio.volume=volume;if($('#volume'))$('#volume').value=String(mute?0:Math.round(volume*100));if($('#volume-label'))$('#volume-label').textContent=`${mute?0:Math.round(volume*100)}%`;try{localStorage.setItem('hai-hukku-muted',String(mute));localStorage.setItem('hai-hukku-volume',String(volume));}catch{}updateSound();syncAudio();syncVideoSound();}
function checkSound(){
  pauseFinalMedia();
  soundSession={media:currentMedia,time:audio.currentTime,tested:false};
  const src=currentMedia?.src||clues[0].answerAudio.src;
  showDialog(`<h2>Let’s hear the music.</h2><p class="description">Test a song before the celebration begins.</p><div class="volume-row"><label for="volume">Volume</label><input id="volume" type="range" min="0" max="100" step="1" value="${mute?0:Math.round(volume*100)}"><output id="volume-label">${mute?0:Math.round(volume*100)}%</output></div><button class="primary audio-test" id="sound-test" data-action="sound-test">Test question audio</button><p id="sound-state" class="sound-help" role="status">${mute?'Sound is muted. Raise the volume to hear the test.':'This plays the same audio used for the Actor $200 answer.'}</p><p class="sound-help">If you can see the timer moving but hear nothing, try the clip directly or open this game in Chrome or Safari.</p><div class="sound-links"><a href="${escape(new URL(src,import.meta.url).href)}" target="_blank" rel="noopener">Open current clip directly</a><a href="${escape(new URL('./',import.meta.url).href)}" target="_blank" rel="noopener">Open game in a new tab</a></div><div class="actions"><button data-action="close">Back to the celebration</button></div>`);
}
function changeScreen(next){screen=next;notify('');render();}
function showDialog(html){dialog.innerHTML=html;dialog.showModal();}
function beginNew(){finalSlide=0;finalVideos=finalSlides[0]?.videos||[];game=createGame(setupNames.slice(0,setupCount));save();changeScreen('board');}
function doAward(winners){const c=clues.find(c=>c.id===game.active);if(!c)return;game=award(game,c.id,winners,clues);save();changeScreen('board');notify(winners.length?`${money(c.value)} awarded to ${game.teams.filter(t=>winners.includes(t.id)).map(t=>t.name).join(', ')}.`:'Clue marked played. No dollars awarded.');}
main.addEventListener('click',async e=>{
  const button=e.target.closest('button');if(!button)return;
  if(button.dataset.count){setupNames=Array.from({length:setupCount},(_,i)=>$(`#name-${i}`).value).concat(setupNames.slice(setupCount));setupCount=Number(button.dataset.count);render();return;}
  if(button.dataset.finalStep!==undefined){
    const next=finalSlide+Number(button.dataset.finalStep);
    if(screen==='final'&&mainRoundComplete(game,mainClues)&&next>=0&&next<finalSlides.length){finalSlide=next;finalVideos=finalSlides[finalSlide].videos;render();await playFinalWall();}
    return;
  }
  if(button.dataset.finalReveal!==undefined){if(mainRoundComplete(game,mainClues))await revealFinalVideo(Number(button.dataset.finalReveal));return;}
  if(button.dataset.clue){game.active=button.dataset.clue;game.revealed=Object.hasOwn(game.awards,game.active);selected=new Set(game.awards[game.active]||[]);save();changeScreen('clue');if(clues.find(c=>c.id===game.active).clueAudio&&!game.revealed)await play();return;}
  const action=button.dataset.action;
  if(action==='setup'){if(screen==='intro'&&!introPaused&&audio.paused)void play({autoplay:true});setupCount=config.defaultTeamCount;setupNames=[...config.defaultTeamNames];changeScreen('setup');}
  if(action==='home')changeScreen('intro');
  if(action==='resume'){selected=new Set(game.awards[game.active]||[]);changeScreen(game.active?'clue':finalVideos.length&&mainRoundComplete(game,mainClues)?'final':'board');if(screen==='final')await playFinalWall();}
  if(action==='board'){game.active=null;game.revealed=false;save();changeScreen('board');}
  if(action==='results')changeScreen('results');
  if(action==='intro-audio'){if(!currentMedia)setMedia(deck.intro);audio.paused?await play():pause();}
  if(action==='play')audio.paused?await play():pause();
  if(action==='replay'){audio.currentTime=0;await play();}
  if(action==='loop'){audio.loop=!audio.loop;syncAudio();}
  if(action==='reveal'){game.revealed=true;save();render();await play();}
  if(action==='answer-again'||action==='clue-again'){stop();const c=clues.find(c=>c.id===game.active);setMedia(action==='answer-again'?c.answerAudio:c.clueAudio);await play();}
  if(action==='award')doAward([...selected]);
  if(action==='no-winners')doAward([]);
  if(action==='undo'){game=undo(game);save();changeScreen('board');notify('Last award undone.');}
  if(action==='names'){showDialog(`<h2>Team names</h2><form id="names-form"><div class="name-grid">${game.teams.map(t=>`<div class="name-field"><label for="edit-${t.id}">${t.id.replace('-',' ').toUpperCase()}</label><input id="edit-${t.id}" name="${t.id}" value="${escape(t.name)}" required maxlength="32"></div>`).join('')}</div><div class="actions"><button type="button" data-action="close">Cancel</button><button class="primary" type="submit">Save names</button></div></form>`);}
  if(action==='final'){if(!mainRoundComplete(game,mainClues)){notify('Complete every main-board clue to unlock the Final Round.');return;}game.active=null;game.revealed=false;selected=new Set();save();changeScreen('final');await playFinalWall();}
  if(action==='final-wall-play'){finalPlayer?.state.playing?pauseFinalMedia():await playFinalWall();}
  if(action==='final-restart')await playFinalWall(true);
});
main.addEventListener('change',e=>{if(e.target.name==='winner'){e.target.checked?selected.add(e.target.value):selected.delete(e.target.value);if($('#award'))$('#award').disabled=!selected.size;}});
main.addEventListener('input',e=>{if(e.target.id==='seek'&&Number.isFinite(audio.duration))audio.currentTime=Number(e.target.value)/100*audio.duration;});
main.addEventListener('submit',e=>{
  e.preventDefault();
  if(e.target.id==='setup-form'){
    setupNames=Array.from({length:setupCount},(_,i)=>$(`#name-${i}`).value.trim()||`Team ${i+1}`);
    if(game&&Object.keys(game.awards).length)showDialog('<h2>Start a fresh game?</h2><p class="description">This replaces the saved board and scores in this browser.</p><div class="actions"><button data-action="close">Keep current game</button><button class="primary" data-action="new-confirm">Start new game</button></div>');else beginNew();
  }

});
dialog.addEventListener('click',async e=>{const action=e.target.closest('button')?.dataset.action;if(action==='close')dialog.close();if(action==='new-confirm'){dialog.close();beginNew();}if(action==='sound-test'){if(soundSession.tested&&!audio.paused){audio.pause();return;}mute=false;if(volume===0)volume=1;saveSound();if(!soundSession.tested){soundSession.tested=true;stop();setMedia(clues[0].answerAudio);}audio.currentTime=0;await play();}});
dialog.addEventListener('input',e=>{if(e.target.id==='volume'){volume=Number(e.target.value)/100;mute=volume===0;$('#volume-label').textContent=`${Math.round(volume*100)}%`;saveSound();}});
dialog.addEventListener('close',()=>{if(soundSession?.tested){const previous=soundSession;stop();if(previous.media){setMedia(previous.media);audio.currentTime=previous.time;}}soundSession=null;});
document.addEventListener('click',e=>{if(e.target.closest('a[target="_blank"]')){audio.pause();pauseFinalMedia();}});
document.addEventListener('click',e=>{
  if(screen==='intro'&&introNeedsGesture&&!introPaused&&!dialog.open&&!e.target.closest('button,a,input,select,textarea'))void play({autoplay:true});
});
dialog.addEventListener('submit',e=>{e.preventDefault();if(e.target.id==='names-form'){game.teams.forEach(t=>t.name=e.target.elements[t.id].value.trim().slice(0,32)||t.name);save();dialog.close();render();notify('Team names updated.');}});
$('#home').addEventListener('click',e=>{e.preventDefault();if(deck)changeScreen('intro');});
$('#sound').addEventListener('click',()=>{mute=!mute;if(!mute&&volume===0)volume=1;saveSound();});
$('#sound-check').addEventListener('click',checkSound);
$('#fullscreen').addEventListener('click',async()=>{try{document.fullscreenElement?await document.exitFullscreen():await document.documentElement.requestFullscreen();}catch{notify('Use your browser’s full-screen command to fill the display.');}});
document.addEventListener('fullscreenchange',()=>$('#fullscreen').textContent=document.fullscreenElement?'Exit full screen':'Full screen');
for(const event of ['play','pause','timeupdate','loadedmetadata','ended','volumechange','waiting','playing'])audio.addEventListener(event,syncAudio);
audio.addEventListener('error',()=>{syncAudio();if(audio.getAttribute('src'))notify('This clip could not load. Try Open audio separately; your scores are saved.');});
document.addEventListener('keydown',e=>{if(dialog.open||/INPUT|TEXTAREA|BUTTON|SELECT|VIDEO/.test(e.target.tagName))return;if(screen==='final'&&e.code==='Space'){e.preventDefault();if(!e.repeat){finalPlayer?.state.playing?pauseFinalMedia():void playFinalWall();}return;}if(e.code==='Space'&&currentMedia){e.preventDefault();if(!e.repeat)audio.paused?play():pause();}if(e.key==='Escape'&&screen==='clue'){game.active=null;game.revealed=false;save();changeScreen('board');}});

try{
  [deck,config]=await Promise.all(['deck.json','config.json'].map(async p=>{const r=await fetch(new URL(p,import.meta.url));if(!r.ok)throw new Error('Game files could not load.');return r.json();}));
  mainClues=deck.categories.flatMap(c=>c.clues);
  for(const clue of mainClues)Object.assign(clue,config.clueOverrides?.[clue.id]||{});
  finalSlides=finalSlidesFrom(config);finalVideos=finalSlides[0]?.videos||[];clues=mainClues;
  if(new Set(clues.map(c=>c.id)).size!==clues.length)throw new Error('Every clue needs a unique ID.');
  if(![2,3,4].includes(config.defaultTeamCount))config.defaultTeamCount=3;
  config.defaultTeamNames=Array.from({length:4},(_,i)=>config.defaultTeamNames?.[i]||`Team ${i+1}`);
  try{game=restoreMainGame(localStorage.getItem(KEY),clues);}catch{}
  // Adopt the native intro player instead of pausing/reloading it on first render.
  // This also preserves playback that began while the question data was loading.
  if(audio.getAttribute('src')&&audio.src===new URL(deck.intro.src,import.meta.url).href){currentMedia=deck.intro;audio.loop=!!deck.intro.loop;}
  setupCount=config.defaultTeamCount;setupNames=[...config.defaultTeamNames];render();
}catch(e){stop();main.innerHTML=`<div class="error"><h1>The game couldn’t open.</h1><p>${escape(e.message)}</p><p>Reload this page to try again.</p></div>`;}
