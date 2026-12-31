import {it,expect} from 'vitest';
import puzzles from '../public/data/puzzles.json';
import {newGame,allEdges,solutionHas,drawLine,edgeKey,useHint,hasLine,eraseLine} from '../src/logic';
import {snapshot,restore} from '../src/session';
it('restores play without charging offline time or awarding the same edge twice',()=>{
  const p=puzzles[0],g=newGame(p,'2026-12-31',true);
  const correct=allEdges(p).find(e=>solutionHas(g,e))!;
  const wrong=allEdges(p).find(e=>!solutionHas(g,e))!;
  drawLine(g,correct);drawLine(g,wrong);
  const hint=useHint(g);
  const r=restore(snapshot(g,null,hint,g.started+2300),puzzles,999999)!;
  expect(r.game.started).toBe(997699);
  expect(r.game.lives).toBe(2);
  expect(r.game.manual.has(edgeKey(wrong))).toBe(true);
  expect(r.hint).toEqual(hint);
  expect(r.game.dailyDate).toBe(g.dailyDate);
  expect(hasLine(r.game,correct)).toBe(true);
  eraseLine(r.game,correct);drawLine(r.game,correct);expect(r.game.score).toBe(g.score);
});
it('rejects invalid saves and retires finished sessions',()=>{
  expect(restore('{',puzzles)).toBeNull();
  const g=newGame(puzzles[0]);
  for(const e of allEdges(g.puzzle)) if(solutionHas(g,e)) drawLine(g,e);
  expect(g.won).toBe(true);expect(snapshot(g,null,null)).toBeNull();
});
