import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createGame,scores,award,undo,restoreGame,settleFinal} from './engine.mjs';
const deck=JSON.parse(readFileSync(new URL('./deck.json',import.meta.url))), config=JSON.parse(readFileSync(new URL('./config.json',import.meta.url))), clues=deck.categories.flatMap(c=>c.clues);
for(const clue of clues)Object.assign(clue,config.clueOverrides?.[clue.id]||{});
test('complete 6 × 5 board, exact dollar values, playable media for every clue',()=>{
 assert.equal(deck.categories.length,6);assert.equal(new Set(clues.map(c=>c.id)).size,30);
 for(const category of deck.categories){assert.deepEqual(category.clues.map(c=>c.value),[200,400,600,800,1000]);for(const c of category.clues){assert.ok(c.answer);for(const media of [c.answerAudio,c.clueAudio].filter(Boolean)){assert.ok(media.duration>0);assert.ok(existsSync(new URL(media.src,import.meta.url)));}if(category.id==='hey')assert.ok(c.clueAudio);if(category.id==='picture')assert.ok(existsSync(new URL(c.image,import.meta.url)));}}
 assert.ok(existsSync(new URL(deck.intro.src,import.meta.url)));
});
for(const count of [2,3,4])test(`${count} named teams can share a clue award without double-counting`,()=>{
 const game=createGame(Array.from({length:count},(_,i)=>`Friends ${i+1}`)),ids=game.teams.map(t=>t.id);
 let next=award(game,clues[0].id,ids.concat(ids[0]),clues);
 assert.deepEqual(Object.values(scores(next,clues)),Array(count).fill(200));
 next=award(next,clues[0].id,ids,clues);assert.deepEqual(Object.values(scores(next,clues)),Array(count).fill(200));
 assert.deepEqual(game.awards,{});
});
test('correcting, clearing, and undoing awards preserve all unrelated scores',()=>{
 let g=createGame(['A','B','C']);g=award(g,'actor-200',['team-1','team-2'],clues);g=award(g,'actor-400',['team-3'],clues);
 g=award(g,'actor-200',['team-2'],clues);assert.deepEqual(Object.values(scores(g,clues)),[0,200,400]);
 g=award(g,'actor-200',[],clues);assert.deepEqual(Object.values(scores(g,clues)),[0,0,400]);assert.ok(Object.hasOwn(g.awards,'actor-200'));
 g=undo(g);assert.deepEqual(Object.values(scores(g,clues)),[0,200,400]);g=undo(g);assert.deepEqual(Object.values(scores(g,clues)),[200,200,400]);
});
test('save/restore retains active clue, reveals, names, awards and undo',()=>{
 let g=award(createGame(['The & Friends','B']),clues[0].id,['team-1'],clues);g.active='hey-200';g.revealed=true;
 const restored=restoreGame(JSON.stringify(g),clues);assert.deepEqual(restored,g);assert.equal(scores(undo(restored),clues)['team-1'],0);
 for(const bad of ['broken','null','{}',JSON.stringify({...g,teams:[]}),JSON.stringify({...g,awards:{missing:['team-1']}}),JSON.stringify({...g,awards:{'actor-200':['invalid']}})])assert.equal(restoreGame(bad,clues),null);
});
test('invalid awards and invalid team counts are rejected',()=>{
 for(const n of [0,1,5])assert.throws(()=>createGame(Array(n).fill('x')));
 const g=createGame(['A','B']);assert.throws(()=>award(g,'missing',[],clues));assert.throws(()=>award(g,'actor-200',['missing'],clues));
});
test('optional Final Jeopardy settles wagers once and can be undone',()=>{
 let g=award(createGame(['A','B']),clues[0].id,['team-1','team-2'],clues);
 assert.throws(()=>settleFinal(g,{'team-1':201,'team-2':0},[],clues));
 assert.throws(()=>settleFinal(g,{'team-1':1.2,'team-2':0},[],clues));
 g=settleFinal(g,{'team-1':100,'team-2':50},['team-1'],clues);assert.deepEqual(Object.values(scores(g,clues)),[300,150]);
 assert.throws(()=>settleFinal(g,{'team-1':0,'team-2':0},[],clues));assert.deepEqual(Object.values(scores(undo(g),clues)),[200,200]);
});
