import { THEMES, type ThemeId } from './data';
import { completed, type Save } from './store';
import { isEarned } from './cosmetics';

export const targets = [0,0,0,2,5,10,18,30,45,65];
export const cost = 120;
export function remaining(s:Save,id:ThemeId,pass=false) {
  const i=THEMES.findIndex(t=>t.id===id);
  if(i<0) return Infinity;
  return pass || s.legacyThemes ? 0 : Math.max(0,targets[i]-completed(s));
}
export function pool(s:Save,pass=false) {
  return THEMES.filter(t=>!remaining(s,t.id,pass)).flatMap(t=>
    [1,2].filter(v=>!isEarned(s,t.id,v)).map(v=>({t,v})));
}
export function draw(s:Save,day:string,pass=false,random=Math.random) {
  const items=pool(s,pass);
  const price=s.drawDate && s.drawDate>=day ? cost : 0;
  if(!items.length || s.coins<price) return null;
  const item=items[Math.floor(random()*items.length)];
  const next:Save={...s,coins:s.coins-price,drawDate:price?s.drawDate:day,
    owned:[...s.owned,item.t.id+':'+item.v]};
  return {next,item,price};
}
