import {THEMES, type ThemeId, type Puzzle, tokyoDate} from './data';

export type RecordScore={stars:number;bestTime:number;bestScore:number};
export type Save={version:2;theme:ThemeId;outfits:Record<string,number>;owned:string[];records:Record<string,RecordScore>;themeWins:Record<string,number>;themePerfects:Record<string,number>;coins:number;hintTokens:number;sound:boolean;reduceMotion:boolean;lastLogin:string;loginDay:number;claimedDate:string;dailyDone:Record<string,boolean>;visits:number;tutorialDone:boolean};
const KEY='loop-arcade-save-v2';
const blank=():Save=>({version:2,theme:'maze',outfits:{},owned:[],records:{},themeWins:{},themePerfects:{},coins:120,hintTokens:2,sound:true,reduceMotion:false,lastLogin:'',loginDay:0,claimedDate:'',dailyDone:{},visits:0,tutorialDone:false});

function importOld(save:Save,puzzles:Puzzle[]){
  try {
    const old=JSON.parse(localStorage.getItem('fuunokan-save2')||'null');if(!old)return save;
    const oldThemeIds=['yuru_yokai','yomatsuri','okashi','park','uchu','umi','halloween','xmas','neon_circuit','pixel'];
    const oldTheme=oldThemeIds.indexOf(old.theme);if(oldTheme>=0)save.theme=THEMES[oldTheme].id;
    for(const p of puzzles){
      const d=p.level,n=(p.number-1)%20;
      const keys=[p.legacyId,...oldThemeIds.map(id=>`${id}-${d}-${String(n+1).padStart(3,'0')}`)];
      if(!keys.some(key=>old.cleared?.[key]))continue;
      const stars=Math.max(1,...keys.map(key=>Number(old.stars?.[key]||0)));
      const times=keys.map(key=>Number(old.best?.[key]||0)).filter(Boolean);
      save.records[p.number]={stars,bestTime:times.length?Math.min(...times):0,bestScore:Math.max(0,...keys.map(key=>Number(old.bestScore?.[key]||0)))};
    }
    save.coins=Math.max(0,Number(old.coins??save.coins));
    save.hintTokens=Math.max(0,Number(old.tickets??save.hintTokens));
    save.sound=old.sound!==false;
    save.tutorialDone=!!old.tutDone;
    return save;
  }catch{return save;}
}
export function loadSave(puzzles:Puzzle[]):Save{
  try {const raw=localStorage.getItem(KEY);if(raw){const parsed=JSON.parse(raw) as Save;return {...blank(),...parsed,records:parsed.records||{},owned:parsed.owned||[],outfits:parsed.outfits||{},themeWins:parsed.themeWins||{},themePerfects:parsed.themePerfects||{},dailyDone:parsed.dailyDone||{}};}}catch{}
  const state=importOld(blank(),puzzles);persist(state);return state;
}
export function persist(save:Save){try{localStorage.setItem(KEY,JSON.stringify(save));}catch{}}
export function loginStatus(save:Save){
  const today=tokyoDate();if(save.claimedDate===today)return {canClaim:false,day:save.loginDay};
  const prev=new Date(today+'T00:00:00+09:00');prev.setUTCDate(prev.getUTCDate()-1);
  const yesterday=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(prev);
  return {canClaim:true,day:save.lastLogin===yesterday?save.loginDay%7+1:1};
}
export function claimLogin(save:Save){
  const status=loginStatus(save);if(!status.canClaim)return null;
  const day=status.day;const coins=[20,30,40,0,60,80,120][day-1];const hints=day===4?2:day===7?1:0;
  save.coins+=coins;save.hintTokens+=hints;save.loginDay=day;save.claimedDate=save.lastLogin=tokyoDate();persist(save);
  return {day,coins,hints};
}
export const completed=(save:Save)=>Object.keys(save.records).length;
