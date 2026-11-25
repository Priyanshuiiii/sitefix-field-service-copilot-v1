import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { inventorySeed, ROOT } from './data.js';
import type { Snapshot } from './types.js';

// One process owns this local store. All mutations commit as one atomic snapshot.
// Production: use a transactional database, row locks and an outbox.
export class Store {
  state:Snapshot;
  private file?:string;
  private tail:Promise<unknown>=Promise.resolve();
  constructor(directory?:string){
    if(directory){mkdirSync(directory,{recursive:true});this.file=path.join(directory,'state.json');}
    this.state=this.file&&existsSync(this.file)?JSON.parse(readFileSync(this.file,'utf8')):{runs:{},approvals:{},orders:[],tickets:{},inventory:structuredClone(inventorySeed),notifications:[],configs:{}};
  }
  save(){
    if(!this.file)return;
    writeFileSync(this.file+'.tmp',JSON.stringify(this.state,null,2),{mode:0o600});
    renameSync(this.file+'.tmp',this.file);
  }
  async transaction<T>(fn:()=>T|Promise<T>):Promise<T>{
    const next=this.tail.then(async()=>{
      const backup=structuredClone(this.state);
      try{const value=await fn();this.save();return value;}catch(e){this.state=backup;this.save();throw e;}
    });
    this.tail=next.catch(()=>{});return next;
  }
}
export const runtimeDirectory=process.env.SITEFIX_STATE_DIR??path.join(ROOT,'.runtime','harness');
