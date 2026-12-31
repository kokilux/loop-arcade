import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
export const ios = Capacitor.getPlatform()==='ios';
interface State { unlocked:boolean; price?:string; status?:string }
export const shop=registerPlugin<{
  state(options?:{catalog:boolean}):Promise<State>;
  purchase():Promise<State>;
  restore():Promise<State>;
  addListener(event:'changed', handler:()=>void):Promise<PluginListenerHandle>;
}>('ArcadeShop');
