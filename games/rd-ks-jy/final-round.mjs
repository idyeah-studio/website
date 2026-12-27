import {restoreGame} from './engine.mjs';

export function mainRoundComplete(game, mainClues) {
  return !!game && mainClues.length > 0 && mainClues.every(clue => Object.hasOwn(game.awards, clue.id));
}

export function finalVideosFrom(config) {
  const round = config.finalRound;
  if (!round?.enabled || round.type !== 'video') return [];
  if (!Array.isArray(round.videos) || round.videos.length !== 4 || !round.backingAudio?.src) throw new Error('The Final Round needs four videos and a backing song.');
  const ids = new Set(), actors = new Set();
  return round.videos.map(video => {
    if (!video.id || ids.has(video.id) || !video.actor || actors.has(video.actor) || !video.answer?.trim() || !video.questionClip || !video.answerClip || video.value !== undefined) throw new Error('The Final Round needs four different actors and no scoring.');
    ids.add(video.id); actors.add(video.actor);
    return {...video};
  });
}

export function finalSlidesFrom(config) {
  const round = config.finalRound;
  if (!round?.enabled || round.type !== 'video') return [];
  const slides = round.slides ?? [round];
  if (!Array.isArray(slides) || !slides.length) throw new Error('The Final Round needs at least one slide.');
  const ids = new Set();
  return slides.map(slide => {
    const videos = finalVideosFrom({finalRound: {...slide, enabled: true, type: 'video'}});
    for (const video of videos) {
      if (ids.has(video.id)) throw new Error('Final Round video IDs must be unique across slides.');
      ids.add(video.id);
    }
    return {backingAudio: {...slide.backingAudio}, videos};
  });
}

// Keep main-board progress if a local tester scored the earlier five-video draft.
export function restoreMainGame(raw, mainClues) {
  try {
    const game = JSON.parse(raw), oldFinal = /^final-(200|400|600|800|1000)$/;
    const strip = awards => Object.fromEntries(Object.entries(awards).filter(([id]) => !oldFinal.test(id)));
    if (game?.awards && Array.isArray(game.history)) {
      game.awards = strip(game.awards);
      game.history = game.history.map(entry => ({...entry, awards: strip(entry.awards)}));
      if (oldFinal.test(game.active)) {game.active = null; game.revealed = false;}
    }
    return restoreGame(JSON.stringify(game), mainClues);
  } catch {return null;}
}

// Media-only controller: it never receives game state or changes any scores.
export function createFinalPlayer(videos, backing, tracks, onChange = () => {}) {
  let active = null, muted = false, volume = 1, generation = 0;
  const revealed = new Set();
  const state = () => ({active, revealed: [...revealed], playing: videos.some(v => !v.paused) || !backing.paused});
  const emit = () => onChange(state());
  const sound = () => videos.forEach((video, index) => {video.muted = index !== active || muted; video.volume = volume;});
  const pause = () => {generation++; videos.forEach(v => v.pause()); backing.pause(); emit();};
  const finish = async (operations, token) => {
    const outcomes = await Promise.allSettled(operations);
    if (token !== generation) return;
    emit();
    const failed = outcomes.find(r => r.status === 'rejected' && r.reason?.name !== 'AbortError');
    if (failed) throw failed.reason;
  };
  for (const media of [...videos, backing]) for (const event of ['play', 'pause', 'ended']) media.addEventListener(event, emit);
  return {
    get state() {return state();},
    pause,
    setSound(nextMuted, nextVolume) {muted = nextMuted; volume = nextVolume; sound();},
    async playAll(restart = false) {
      const reset = restart || active !== null;
      pause(); active = null; revealed.clear();
      videos.forEach((video, index) => {
        if (video.getAttribute('src') !== tracks[index].questionClip) {video.src = tracks[index].questionClip; video.load();}
        video.loop = true;
        if (reset) video.currentTime = 0;
      });
      if (reset) backing.currentTime = 0;
      sound(); emit();
      const token = generation;
      await finish([...videos.map(v => v.play()), backing.play()], token);
    },
    async reveal(index) {
      if (!videos[index]) return;
      pause(); active = index; revealed.add(index);
      const video = videos[index];
      video.loop = false;
      if (video.getAttribute('src') !== tracks[index].answerClip) {video.src = tracks[index].answerClip; video.load();}
      video.currentTime = 0; sound(); emit();
      await finish([video.play()], generation);
    },
    dispose() {
      pause();
      for (const media of [...videos, backing]) for (const event of ['play', 'pause', 'ended']) media.removeEventListener(event, emit);
    },
  };
}
