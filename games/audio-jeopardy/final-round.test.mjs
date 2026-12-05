import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {createGame, award, scores, undo} from './engine.mjs';
import {mainRoundComplete, finalVideosFrom, finalSlidesFrom, restoreMainGame, createFinalPlayer} from './final-round.mjs';

const main = Array.from({length:30},(_,i)=>({id:`main-${i}`,value:200}));
const config = {finalRound:{enabled:true,type:'video',backingAudio:{src:'backing.mp3'},videos:['A','B','C','D'].map(id=>({
  id:`final-${id}`,actor:`Actor ${id}`,answer:`Song ${id}`,questionClip:`${id}-question.mp4`,answerClip:`${id}-answer.mp4`,
}))}};
const tracks = finalVideosFrom(config);
function completed() {return main.reduce((game,c)=>award(game,c.id,[],main),createGame(['A','B','C']));}
class Media extends EventTarget {
  constructor(src=''){super();this.src=src;this.paused=true;this.muted=false;this.volume=1;this.currentTime=0;this.loop=false;}
  getAttribute(name){return name==='src'?this.src:null;}
  load(){this.currentTime=0;}
  play(){this.paused=false;this.dispatchEvent(new Event('play'));return Promise.resolve();}
  pause(){this.paused=true;this.dispatchEvent(new Event('pause'));}
}
function player(){const videos=tracks.map(t=>new Media(t.questionClip)),backing=new Media('backing.mp3');return {videos,backing,controller:createFinalPlayer(videos,backing,tracks)};}

test('Final Round stays locked until all 30 main clues are completed',()=>{
  const game=completed();
  assert.equal(mainRoundComplete(game,main),true);
  assert.equal(mainRoundComplete(undo(game),main),false);
  assert.equal(mainRoundComplete(null,main),false);
  assert.equal(mainRoundComplete(game,[]),false);
  assert.throws(()=>award(game,tracks[0].id,['team-1'],main),/Unknown clue/);
});
test('four silent videos play together with one backing song; Pause stops every element',async()=>{
  const {videos,backing,controller}=player();await controller.playAll();
  assert.ok(videos.every(v=>!v.paused&&v.muted&&v.loop));assert.equal(backing.paused,false);
  controller.pause();assert.ok([...videos,backing].every(v=>v.paused));assert.equal(controller.state.playing,false);
});
test('revealing a quadrant stops the backing song and plays only its original soundtrack',async()=>{
  const {videos,backing,controller}=player();await controller.playAll();await controller.reveal(2);
  assert.equal(backing.paused,true);assert.equal(videos[2].src,tracks[2].answerClip);
  assert.equal(videos[2].paused,false);assert.equal(videos[2].muted,false);assert.equal(videos[2].loop,false);
  assert.ok(videos.filter((_,i)=>i!==2).every(v=>v.paused&&v.muted));
  controller.setSound(true,.4);assert.equal(videos[2].muted,true);assert.equal(videos[2].volume,.4);
  controller.setSound(false,.7);assert.equal(videos[2].muted,false);
  await controller.reveal(0);assert.equal(videos[2].paused,true);assert.deepEqual(controller.state.revealed,[2,0]);
  await controller.playAll();assert.ok(videos.every((v,i)=>v.src===tracks[i].questionClip&&v.muted&&!v.paused));
  assert.deepEqual(controller.state.revealed,[]);assert.equal(backing.paused,false);
  controller.dispose();assert.ok([...videos,backing].every(v=>v.paused));
});
test('replay starts all clips and backing audio at zero without changing main scores',async()=>{
  const game=award(completed(),main[0].id,['team-1'],main),before=JSON.stringify(game);
  const {videos,backing,controller}=player();await controller.playAll();
  [...videos,backing].forEach(v=>v.currentTime=12);await controller.playAll(true);
  assert.ok([...videos,backing].every(v=>v.currentTime===0));assert.equal(JSON.stringify(game),before);
  assert.equal(scores(game,main)['team-1'],200);
});
test('previous local draft scores are removed while main progress and names survive',()=>{
  let game=award(completed(),main[0].id,['team-1'],main);
  game=award(game,'final-200',['team-2'],[...main,{id:'final-200',value:200}]);game.active='final-200';
  const restored=restoreMainGame(JSON.stringify(game),main);
  assert.ok(mainRoundComplete(restored,main));assert.equal(restored.active,null);
  assert.deepEqual(scores(restored,main),{'team-1':200,'team-2':0,'team-3':0});
  assert.deepEqual(restored.teams,game.teams);assert.equal(restoreMainGame('broken',main),null);
});
test('configuration requires four different actors and no dollar values',()=>{
  assert.equal(tracks.length,4);assert.deepEqual(finalVideosFrom({}),[]);
  for(const mutate of [r=>r.videos.pop(),r=>r.videos[1].actor=r.videos[0].actor,r=>r.videos[0].value=200,r=>r.videos[0].answerClip='']){
    const invalid=structuredClone(config);mutate(invalid.finalRound);assert.throws(()=>finalVideosFrom(invalid));
  }
});
test('each slide has four distinct actors and IDs cannot be reused across slides',()=>{
  const first=structuredClone(config.finalRound);
  const second=structuredClone(first);second.videos.forEach(v=>v.id+='-2');
  const configWithSlides={finalRound:{enabled:true,type:'video',slides:[first,second]}};
  assert.equal(finalSlidesFrom(configWithSlides).length,2);
  assert.equal(finalSlidesFrom(config).length,1);
  assert.deepEqual(finalSlidesFrom({}),[]);
  second.videos[0].id=first.videos[0].id;
  assert.throws(()=>finalSlidesFrom(configWithSlides),/unique across slides/);
});
test('leaving a slide stops every old video before the next slide starts',async()=>{
  const old=player();await old.controller.playAll();await old.controller.reveal(1);
  old.controller.dispose();
  const next=player();await next.controller.playAll();
  assert.ok([...old.videos,old.backing].every(v=>v.paused));
  assert.ok(next.videos.every(v=>!v.paused&&v.muted));assert.equal(next.backing.paused,false);
  assert.deepEqual(next.controller.state.revealed,[]);
  next.controller.dispose();
});
test('configured quadrant has four requested songs and an unused backing song with a different cast',()=>{
  const configured=JSON.parse(readFileSync(new URL('./config.json',import.meta.url)));
  const deck=JSON.parse(readFileSync(new URL('./deck.json',import.meta.url)));
  const {videos,backingAudio:backing}=finalSlidesFrom(configured)[0];
  assert.deepEqual(videos.map(v=>v.actor),['Akshay Kumar','Shah Rukh Khan','Aamir Khan','Govinda']);
  assert.deepEqual(videos.map(v=>v.answer),['Bholi Bhali Ladki','Is Pyar Se Meri Taraf Na Dekho','Tu Pyar Hai Kisi Aur Ka','Main Tujhko Bhaga Laya Hoon']);
  assert.ok(!backing.cast.some(actor=>videos.some(v=>v.actor===actor)));
  const used=deck.categories.flatMap(c=>c.clues).map(c=>configured.clueOverrides?.[c.id]?.answer||c.answer);
  assert.ok(!used.includes(backing.title));assert.ok(!videos.some(v=>v.answer===backing.title));
  assert.ok(existsSync(new URL(backing.src,import.meta.url)));
  for(const video of videos)for(const path of [video.questionClip,video.answerClip,video.poster])assert.ok(existsSync(new URL(path,import.meta.url)),path);
});
test('three configured screens include both requested videos and Aaine backing without actor overlap',()=>{
  const config=JSON.parse(readFileSync(new URL('./config.json',import.meta.url)));
  const slides=finalSlidesFrom(config),videos=slides.flatMap(s=>s.videos);
  assert.equal(slides.length,3);assert.equal(videos.length,12);
  assert.equal(new Set(videos.map(v=>v.answer)).size,12);
  for(const title of ['Barsaat Ke Mausam Mein','Rehne Ko Ghar Nahin'])assert.ok(videos.some(v=>v.answer===title));
  assert.ok(slides.some(s=>s.backingAudio.title==='Aaine Ke Sau Tukde'));
  for(const slide of slides){
    assert.equal(new Set(slide.videos.map(v=>v.actor)).size,4);
    assert.ok(!slide.backingAudio.cast.some(actor=>slide.videos.some(v=>v.actor===actor)));
    assert.ok(existsSync(new URL(slide.backingAudio.src,import.meta.url)));
    for(const video of slide.videos)for(const path of [video.questionClip,video.answerClip,video.poster])assert.ok(existsSync(new URL(path,import.meta.url)),path);
  }
});
