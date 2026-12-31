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
