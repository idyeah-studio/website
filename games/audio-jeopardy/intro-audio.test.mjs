import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {mainRoundComplete, finalSlidesFrom, restoreMainGame, createFinalPlayer} from './final-round.mjs';

const base = new URL('./', import.meta.url);
const source = readFileSync(new URL('game.js', base), 'utf8')
  .replace(/^import .*\n/gm, '')
  .replaceAll('import.meta.url', JSON.stringify(new URL('game.js', base).href));
const deck = JSON.parse(readFileSync(new URL('deck.json', base)));
const config = JSON.parse(readFileSync(new URL('config.json', base)));

function element() {
  return {
    textContent: '', innerHTML: '', dataset: {}, style: {setProperty() {}},
    classList: {toggle() {}, remove() {}},
    addEventListener() {}, setAttribute() {}, focus() {}, append() {},
  };
}

async function start({playing = false, storedPause = false, rejectPlay = false} = {}) {
  const audio = Object.assign(element(), {
    src: new URL(deck.intro.src, base).href,
    paused: !playing, autoplay: true, currentTime: playing ? 3 : 0,
    duration: deck.intro.duration, readyState: 4, muted: false, volume: 1,
    plays: 0, pauses: 0, loads: 0,
    getAttribute(name) { return name === 'src' ? this.src : null; },
    removeAttribute(name) { if (name === 'src') this.src = ''; },
    async play() {
      this.plays++;
      if (rejectPlay) throw Object.assign(new Error('Playback denied'), {name: 'NotAllowedError'});
      this.paused = false;
    },
    pause() { this.pauses++; this.paused = true; },
    load() { this.loads++; this.currentTime = 0; },
  });
  const elements = new Map([['#audio', audio]]);
  const document = {
    querySelector(selector) {
      if (selector === '#final-video') return null;
      if (!elements.has(selector)) elements.set(selector, element());
      return elements.get(selector);
    },
    querySelectorAll() {return [];}, createElement: element, addEventListener() {}, body: element(),
  };
  const storage = {getItem() { return null; }, setItem() {}};
  const context = vm.createContext({
    document, URL, Intl, console, mainRoundComplete, finalSlidesFrom, restoreMainGame, createFinalPlayer,
    localStorage: storage,
    // A pause saved by an earlier version must not suppress a new visit.
    sessionStorage: {getItem() { return storedPause ? 'true' : null; }, setItem() {}},
    fetch: async url => ({ok: true, json: async () => structuredClone(url.pathname.endsWith('deck.json') ? deck : config)}),
    restoreGame() { return null; },
  });
  const app = await vm.runInContext(`(async()=>{${source}\nreturn {pause, changeScreen, stop, setMedia, get needsGesture(){return introNeedsGesture;}};})()`, context);
  return {audio, app, elements};
}

test('intro is declared for native autoplay before the game module loads', () => {
  const html = readFileSync(new URL('index.html', base), 'utf8');
  const audioTag = html.match(/<audio\b[^>]*>/)[0];
  assert.match(audioTag, /\bautoplay\b/);
  assert.match(audioTag, new RegExp(`src="${deck.intro.src}"`));
  assert.ok(html.indexOf(audioTag) < html.indexOf('<script type="module"'));
});

test('initial render preserves an intro that started while game data loaded', async () => {
  const {audio} = await start({playing: true});
  assert.equal(audio.paused, false);
  assert.equal(audio.currentTime, 3);
  assert.equal(audio.loads, 0);
  assert.equal(audio.pauses, 0);
  assert.equal(audio.plays, 0);
});

test('a pause stored by an older visit does not suppress fresh-load playback', async () => {
  const {audio} = await start({storedPause: true});
  assert.equal(audio.plays, 1);
  assert.equal(audio.paused, false);
  assert.equal(audio.loads, 0);
});

test('setup and cover preserve the same running intro without restarting it', async () => {
  const {audio, app} = await start({playing: true});
  app.changeScreen('setup');
  app.changeScreen('intro');
  assert.equal(audio.currentTime, 3);
  assert.equal(audio.paused, false);
  assert.equal(audio.loads, 0);
  assert.equal(audio.pauses, 0);
});

test('explicit Pause cancels native autoplay and stays paused across cover/setup', async () => {
  const {audio, app} = await start({playing: true});
  app.pause();
  app.changeScreen('setup');
  app.changeScreen('intro');
  assert.equal(audio.paused, true);
  assert.equal(audio.autoplay, false);
  assert.equal(audio.plays, 0);
});

test('switching to question audio disables intro autoplay', async () => {
  const {audio, app} = await start({playing: true});
  app.stop();
  app.setMedia(deck.categories[0].clues[0].answerAudio);
  assert.equal(audio.autoplay, false);
  assert.equal(audio.paused, true);
  assert.equal(audio.plays, 0);
});

test('a rejected autoplay attempt stays paused and exposes a manual fallback', async () => {
  const {audio, app, elements} = await start({rejectPlay: true});
  assert.equal(audio.paused, true);
  assert.equal(app.needsGesture, true);
  assert.equal(elements.get('#intro-audio-hint').hidden, false);
});
