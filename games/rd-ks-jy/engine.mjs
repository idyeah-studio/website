export function createGame(names) {
  if (!Array.isArray(names) || names.length < 2 || names.length > 4) throw new Error('Choose 2–4 teams.');
  return {version: 1, teams: names.map((name, i) => ({id: `team-${i+1}`, name: String(name).trim().slice(0,32) || `Team ${i+1}`})), awards: {}, history: [], active: null, revealed: false, final: null};
}
export function scores(game, clues) {
  const totals = Object.fromEntries(game.teams.map(t => [t.id, 0]));
  for (const [id, teams] of Object.entries(game.awards)) {
    const clue = clues.find(c => c.id === id);
    if (clue) for (const team of new Set(teams)) if (team in totals) totals[team] += clue.value;
  }
  if (game.final) for (const t of game.teams) totals[t.id] += game.final.correct.includes(t.id) ? game.final.wagers[t.id] : -game.final.wagers[t.id];
  return totals;
}
export function award(game, clueId, winners, clues) {
  if (!clues.some(c => c.id === clueId)) throw new Error('Unknown clue.');
  const ids = new Set(game.teams.map(t => t.id));
  if (!Array.isArray(winners) || winners.some(id => !ids.has(id))) throw new Error('Unknown team.');
  const next = structuredClone(game);
  next.history.push({awards: structuredClone(game.awards), final: structuredClone(game.final)});
  next.awards[clueId] = [...new Set(winners)];
  next.active = null; next.revealed = false;
  return next;
}
export function undo(game) {
  if (!game.history.length) return game;
  const next = structuredClone(game), previous = next.history.pop();
  next.awards = previous.awards; next.final = previous.final; next.active = null; next.revealed = false;
  return next;
}
export function settleFinal(game, wagers, correct, clues) {
  if (game.final) throw new Error('Final round already scored. Undo it to make a correction.');
  const totals=scores(game,clues), ids=game.teams.map(t=>t.id);
  for(const id of ids) if(!Number.isInteger(wagers[id]) || wagers[id]<0 || wagers[id]>Math.max(0,totals[id])) throw new Error('Wagers must be whole dollars within each team’s score.');
  if(correct.some(id=>!ids.includes(id))) throw new Error('Unknown team.');
  const next=structuredClone(game);next.history.push({awards:structuredClone(game.awards),final:null});
  next.final={wagers:structuredClone(wagers),correct:[...new Set(correct)]};return next;
}
export function restoreGame(raw, clues) {
  try {
    const g=JSON.parse(raw);
    if(g?.version!==1 || !Array.isArray(g.teams) || g.teams.length<2 || g.teams.length>4) return null;
    const base=createGame(g.teams.map(t=>t.name));
    if(g.teams.some((t,i)=>t.id!==base.teams[i].id)) return null;
    const valid=new Set(clues.map(c=>c.id)), ids=new Set(base.teams.map(t=>t.id));
    const validAwards=a=>a && typeof a==='object' && !Array.isArray(a) && Object.entries(a).every(([c,ts])=>valid.has(c)&&Array.isArray(ts)&&ts.every(t=>ids.has(t)));
    const validFinal=f=>f===null || (f && f.wagers && Array.isArray(f.correct) && f.correct.every(t=>ids.has(t)) && [...ids].every(t=>Number.isInteger(f.wagers[t])&&f.wagers[t]>=0));
    if(!validAwards(g.awards)||!Array.isArray(g.history)||!g.history.every(h=>h&&validAwards(h.awards)&&validFinal(h.final))||!validFinal(g.final)) return null;
    return {...base,awards:g.awards,history:g.history,active:valid.has(g.active)?g.active:null,revealed:!!g.revealed,final:g.final};
  } catch { return null; }
}
