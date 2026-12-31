import { expect,it } from 'vitest';
import { loadSave,persist } from '../src/store';
import { draw,remaining,pool } from '../src/economy';
import { THEMES } from '../src/data';

function fresh(raw:string|null=null) {
  const db=new Map<string,string>();
  if(raw) db.set('loop-arcade-save-v2',raw);
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:(key:string)=>db.get(key)??null,setItem:(key:string,v:string)=>db.set(key,v)
  }});
  return loadSave([]);
}
it('keeps old saves open and gates new saves by unique stages, not repeat wins',()=>{
  const old=fresh('{"version":2,"theme":"rhythm","owned":["rhythm:1"]}');
  persist(old);expect(remaining(loadSave([]),'rhythm')).toBe(0);
  const s=fresh();expect(pool(s)).toHaveLength(6);expect(remaining(s,'tower')).toBe(2);
  s.themeWins.maze=20;expect(remaining(s,'tower')).toBe(2);
  for(const n of [1,2])s.records[n]={stars:2,bestScore:5,bestTime:20};
  expect(remaining(s,'tower')).toBe(0);expect(remaining(s,'rhythm',true)).toBe(0);
  expect(remaining(s,'rhythm')).toBe(63);
});
it('persists daily eligibility, never duplicates, never charges for an empty pool',()=>{
  let s=fresh();s.coins=600;
  for(let i=0;i<6;i++){
    const r=draw(s,'2026-12-31',false,()=>0)!;expect(r.price).toBe(i?120:0);
    persist(r.next);s=loadSave([]);
  }
  expect(new Set(s.owned).size).toBe(6);expect(s.coins).toBe(0);
  expect(draw(s,'2027-01-01')).toBeNull();
  expect(draw(s,'2026-12-31',true)).toBeNull();
  expect(draw(s,'2027-01-01',true)?.price).toBe(0);
  expect(THEMES.every(t=>!remaining(s,t.id,true))).toBe(true);
});

import { isEarned, recordMastery, unlockText } from '../src/cosmetics';

it('tracks unique stages, difficulty and best stars separately for each theme', () => {
  const s = fresh();
  for (let i = 0; i < 20; i++) recordMastery(s, 'maze', 1, 3);
  expect(isEarned(s, 'maze', 3)).toBe(false);
  for (const n of [2, 40, 41, 42, 43, 44]) recordMastery(s, 'maze', n, 2);
  expect(isEarned(s, 'maze', 3)).toBe(true);
  recordMastery(s, 'maze', 45, 1);
  expect(isEarned(s, 'maze', 4)).toBe(false);
  recordMastery(s, 'maze', 45, 2);
  expect(isEarned(s, 'maze', 4)).toBe(true);
  for (const n of [60, 61, 80]) recordMastery(s, 'maze', n, 3);
  recordMastery(s, 'maze', 80, 1);
  recordMastery(s, 'maze', 81, 2);
  expect(unlockText(s, 'maze', 5)).toBe('達人 ★3 0/1問');
  recordMastery(s, 'maze', 100, 3);
  persist(s);
  const saved = loadSave([]);
  expect(isEarned(saved, 'maze', 5)).toBe(true);
  expect(isEarned(saved, 'lcd', 3)).toBe(false);
});

it('keeps legacy rewards without allowing future repeated clears to bypass missions', () => {
  const s = fresh('{"version":2,"themeWins":{"maze":15,"lcd":2},"themePerfects":{"maze":10}}');
  expect([3,4,5].every(v => isEarned(s, 'maze', v))).toBe(true);
  s.themeWins.lcd = 20;
  persist(s);
  expect(isEarned(loadSave([]), 'lcd', 3)).toBe(false);
});

import { OUTFIT_NAMES, rarity, UNLOCKS } from '../src/cosmetics';

it('offers ten unique looks per theme, with play rewards excluded from the draw', () => {
  expect(UNLOCKS).toHaveLength(10);
  expect(rarity).toHaveLength(10);
  for (const t of THEMES) expect(new Set(OUTFIT_NAMES[t.id]).size).toBe(10);
  expect(pool(fresh(), true).every(({ v }) => UNLOCKS[v].kind === 'coins')).toBe(true);
});

it('distinguishes combo, no-hint, all difficulty and master goals across saves', () => {
  const s = fresh();
  for (const n of [41,42,43]) recordMastery(s,'maze',n,2,14,1);
  expect(isEarned(s,'maze',6)).toBe(false);
  for (const n of [41,42,43]) recordMastery(s,'maze',n,2,15,1);
  expect(isEarned(s,'maze',6)).toBe(true);
  for (let n=1; n<=7; n++) recordMastery(s,'maze',n,1,0,0);
  expect(isEarned(s,'maze',7)).toBe(false);
  recordMastery(s,'maze',8,1,0,0);
  persist(s);
  const a=loadSave([]);
  expect(isEarned(a,'maze',7)).toBe(true);
  expect(isEarned(a,'maze',6)).toBe(true);
  for (const n of [1,2,21,22,41,42,61,62,81]) recordMastery(a,'maze',n,3);
  expect(isEarned(a,'maze',8)).toBe(false);
  for (let n=82;n<=89;n++) recordMastery(a,'maze',n,3);
  expect(isEarned(a,'maze',8)).toBe(true);
  expect(isEarned(a,'maze',9)).toBe(false);
  recordMastery(a,'maze',90,3);
  expect(isEarned(a,'maze',9)).toBe(true);
});
