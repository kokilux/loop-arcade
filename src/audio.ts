import type {Theme} from './data';
import type {Save} from './store';
let ctx:AudioContext|null=null;
function tone(save:Save,t:Theme,hz:number,duration=.09,delay=0,volume=.07){
  if(!save.sound)return;
  try{ctx??=new AudioContext();if(ctx.state==='suspended')void ctx.resume();const when=ctx.currentTime+delay;const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=t.wave;osc.frequency.setValueAtTime(hz,when);gain.gain.setValueAtTime(volume,when);gain.gain.exponentialRampToValueAtTime(.0001,when+duration);osc.connect(gain).connect(ctx.destination);osc.start(when);osc.stop(when+duration+.02);}catch{}
}
export function sound(save:Save,t:Theme,type:'line'|'bad'|'mark'|'clear'|'button'|'reward',combo=0){
  const base=t.id==='lcd'?220:t.id==='vector'?330:392;
  if(type==='line'){
    tone(save,t,base*Math.pow(2,(t.melody[combo%t.melody.length]||0)/12),combo>=10?.17:.11,0,combo>=10?.09:.065);
    if(combo>=3&&combo%5===0)tone(save,t,base*2,.22,.06,.045);
  }
  if(type==='bad'){
    tone(save,t,220,.12,0,.1);tone(save,t,145,.18,.11,.09);tone(save,t,85,.2,.23,.08);
  }
  if(type==='mark')tone(save,t,base*.7,.05,0,.035);
  if(type==='button')tone(save,t,base*1.5,.045,0,.03);
  if(type==='clear'){
    [0,4,7,12,16,19].forEach((step,i)=>tone(save,t,base*Math.pow(2,step/12),.3,i*.085,.08));
    tone(save,t,base*.5,.45,.51,.055);
  }
  if(type==='reward')[0,4,7,12].forEach((step,i)=>tone(save,t,base*Math.pow(2,step/12),.25,i*.075,.07));
}
export function vibrate(pattern:number|number[]){if('vibrate' in navigator)navigator.vibrate(pattern);}
