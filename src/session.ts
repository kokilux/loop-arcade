import { allEdges, edgeKey, hasLine, newGame, recomputeAuto, requiredLines, solutionHas, totalLines, type Edge, type Game } from './logic';
import type { Puzzle } from './data';
import type { Vertex } from './board';

export const sessionKey = 'loop-session-v1';
export function snapshot(g: Game, head: Vertex|null, hint: Edge|null, now=Date.now()) {
  if (g.over) return null;
  return JSON.stringify({ n:g.puzzle.number, daily:g.dailyDate, challenge:g.challenge,
    lines:allEdges(g.puzzle).filter(e=>hasLine(g,e)).map(edgeKey), manual:[...g.manual], earned:[...g.earned],
    mistakes:g.mistakes, score:g.score, combo:g.combo, maxCombo:g.maxCombo, hints:g.hintsUsed,
    ms:Math.max(0,now-g.started), head, hint });
}
export function restore(raw:string|null, puzzles:Puzzle[], now=Date.now()) {
  if (!raw) return null;
  try {
    const s=JSON.parse(raw);
    const p=puzzles[s.n-1];
    if (!p || p.number!==s.n || ![s.ms,s.mistakes,s.combo,s.maxCombo,s.score,s.hints].every(x=>Number.isSafeInteger(x)&&x>=0)
      || s.mistakes>2 || s.combo>s.maxCombo || (s.daily!==undefined && !/^\d{4}-\d{2}-\d{2}$/.test(s.daily))) return null;
    const g=newGame(p,s.daily,!!s.challenge);
    const edges=new Map(allEdges(p).map(e=>[edgeKey(e),e]));
    for (const k of s.earned) {
      const e=edges.get(k); if(!e||!solutionHas(g,e)) return null;
      g.earned.add(k);
    }
    for(const k of s.lines) {
      const e=edges.get(k); if(!e||!g.earned.has(k)) return null;
      (e.axis==='h'?g.h:g.v)[e.r][e.c]=1;
      g.lastEdge=e;
    }
    if(totalLines(g)>=requiredLines(p)) return null;
    for(const k of s.manual) {
      const e=edges.get(k); if(!e||hasLine(g,e)) return null;
      g.manual.add(k);
    }
    Object.assign(g,{started:now-s.ms,lives:3-s.mistakes,mistakes:s.mistakes,score:s.score,combo:s.combo,maxCombo:s.maxCombo,hintsUsed:s.hints});
    recomputeAuto(g);
    const head=s.head && [s.head.r,s.head.c].every(x=>Number.isInteger(x)&&x>=0&&x<=p.size) ? {r:Number(s.head.r),c:Number(s.head.c)} : null;
    const e=s.hint && edges.get(edgeKey(s.hint));
    return {game:g,head,hint:e&&solutionHas(g,e)&&!hasLine(g,e)?e as Edge:null};
  } catch { return null; }
}
