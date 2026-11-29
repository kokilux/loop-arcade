export type ThemeId = 'maze'|'lcd'|'defense'|'tower'|'ruins'|'highway'|'vector'|'arena'|'garden'|'rhythm';
export type Theme = { id:ThemeId; name:string; tag:string; actor:string; kind:string; image:string; primary:string; secondary:string; background:string; board:string; grid:string; melody:number[]; wave:OscillatorType };

export const THEMES:Theme[] = [
  {id:'maze',name:'迷光アーケード',tag:'光点が巡るCRTの迷路',actor:'ひかりの案内役',kind:'spark',image:'maze',primary:'#ffdb4d',secondary:'#21d5ff',background:'#09152d',board:'#101d39',grid:'#5d809d',melody:[0,4,7,12],wave:'square'},
  {id:'lcd',name:'ポケット液晶',tag:'四階調の液晶と残像',actor:'ドットの旅人',kind:'lcd',image:'lcd',primary:'#bfd170',secondary:'#263f2c',background:'#26362b',board:'#a5ba73',grid:'#526c42',melody:[0,2,5,7],wave:'square'},
  {id:'defense',name:'星空防衛線',tag:'固定画面を迫る星の隊列',actor:'迎撃艇ルクス',kind:'ship',image:'defense',primary:'#72f0ee',secondary:'#ff7594',background:'#07162b',board:'#112a45',grid:'#4c769a',melody:[0,1,6,7],wave:'sawtooth'},
  {id:'tower',name:'鉄骨タワー',tag:'夜の街を昇る昇降機',actor:'リベット・クロー',kind:'climber',image:'tower',primary:'#ff9d3b',secondary:'#72b3f5',background:'#0b1730',board:'#17273d',grid:'#697d92',melody:[0,3,7,9],wave:'square'},
  {id:'ruins',name:'緑の遺跡',tag:'水路と石板の見下ろし地図',actor:'石板の守り手',kind:'relic',image:'ruins',primary:'#e9c676',secondary:'#74d0b1',background:'#112b2b',board:'#1c3434',grid:'#779a8d',melody:[0,4,7,9],wave:'triangle'},
  {id:'highway',name:'サンセット・ハイウェイ',tag:'夕日へ伸びる疑似3D道路',actor:'ターボ・グライダー',kind:'racer',image:'highway',primary:'#ff9d72',secondary:'#6ee3f1',background:'#102b4e',board:'#1c405d',grid:'#6d99b5',melody:[0,4,7,11],wave:'sawtooth'},
  {id:'vector',name:'ベクター深層',tag:'奥へ吸い込まれる発光線',actor:'線光のコンパス',kind:'vector',image:'vector',primary:'#73ffad',secondary:'#67e7e5',background:'#041016',board:'#071c1c',grid:'#467c78',melody:[0,3,7,10],wave:'sine'},
  {id:'arena',name:'紅蒼アリーナ',tag:'夕暮れの対戦会場',actor:'スパーク・グローブ',kind:'fighter',image:'arena',primary:'#ff7862',secondary:'#60afff',background:'#211a32',board:'#2a203b',grid:'#957589',melody:[0,5,7,10],wave:'sawtooth'},
  {id:'garden',name:'疾走グリーン',tag:'多重スクロールの風の庭',actor:'風切りのリーフ',kind:'leaf',image:'garden',primary:'#81efbb',secondary:'#ffe071',background:'#10384c',board:'#20516b',grid:'#80afb2',melody:[0,4,7,11],wave:'triangle'},
  {id:'rhythm',name:'リズム回路',tag:'拍で揺れる光のステージ',actor:'ビート・コア',kind:'beat',image:'rhythm',primary:'#e8a5fa',secondary:'#7cebd2',background:'#1b1234',board:'#291b44',grid:'#9178af',melody:[0,2,7,9],wave:'sine'}
];
export const byTheme=(id:ThemeId)=>THEMES.find(t=>t.id===id)??THEMES[0];
export const difficulty=['入門','初級','中級','上級','達人'];
export type Puzzle={number:number;legacyId:string;size:number;level:number;clues:number[][];horizontal:number[][];vertical:number[][]};
export const tokyoDate=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function dailyNumber(date:string){let hash=2166136261;for(const ch of date){hash^=ch.charCodeAt(0);hash=Math.imul(hash,16777619);}return 1+(hash>>>0)%100;}
