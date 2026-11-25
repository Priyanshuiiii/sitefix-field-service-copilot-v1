import { Codex } from '@openai/codex-sdk';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { parse, stringify } from 'yaml';
import { ROOT } from './data.js';

export function templateText(model:string,channel=1){
  if(!['LW-R100','LW-R200'].includes(model))throw new Error('Unsupported template model');
  const template=parse(readFileSync(path.join(ROOT,'configs',`${model}.yaml`),'utf8'));
  if(template.model!==model||template.network.management_access!=='restricted'||template.safety.power_isolation_required!==true)throw new Error('Trusted template violates required safety invariants');
  template.network.wifi_channel=channel;return stringify(template);
}
export function validateTemplate(text:string,model:string,channel:number){
  const value=parse(text);
  const expected=parse(templateText(model,channel));
  // Only a single channel value can change, including when Codex modifies its own validator.
  if(JSON.stringify(value)!==JSON.stringify(expected))throw new Error('Host validation rejected unexpected template changes.');
  return value;
}
export async function draftConfig(model:string,channel:number,mode:'demo'|'live',base?:string){
  const before=base??templateText(model);
  const dir=await mkdtemp(path.join(os.tmpdir(),'sitefix-config-'));
  const validator=`import fs from 'node:fs';\nconst s=fs.readFileSync('template.yaml','utf8');\nif(!s.includes('power_isolation_required: true')||!s.includes('management_access: restricted'))process.exit(1);\nconsole.log('Safety invariants present');\n`;
  let sdkUsage:unknown=null;
  try{
    await writeFile(path.join(dir,'template.yaml'),before);
    await writeFile(path.join(dir,'validate.mjs'),validator);
    if(mode==='live'){
      if(process.env.SITEFIX_ENABLE_CODEX!=='1')throw new Error('Set SITEFIX_ENABLE_CODEX=1 after confirming local Codex sandbox support.');
      const env:Record<string,string>={};
      for(const key of ['PATH','Path','SystemRoot','TEMP','TMP','USERPROFILE','HOME','CODEX_HOME'])if(process.env[key])env[key]=process.env[key]!;
      const client=new Codex({apiKey:process.env.OPENAI_API_KEY,env,config:{shell_environment_policy:{inherit:'none'}}});
      const thread=client.startThread({workingDirectory:dir,skipGitRepoCheck:true,sandboxMode:'workspace-write',approvalPolicy:'never',networkAccessEnabled:false,webSearchEnabled:false,model:process.env.SITEFIX_CODEX_MODEL,modelReasoningEffort:'low'});
      const result=await thread.run(`In this fictional configuration exercise, edit only template.yaml. Set network.wifi_channel to ${channel}. Preserve all other values. Run node validate.mjs. Do not access other files or paths. Return a short summary.`,{signal:AbortSignal.timeout(120000)});
      sdkUsage=result.usage;
    }else{
      await writeFile(path.join(dir,'template.yaml'),templateText(model,channel));
    }
    const after=await readFile(path.join(dir,'template.yaml'),'utf8');
    validateTemplate(after,model,channel);
    // Restore our original validator so the candidate cannot substitute its check.
    await writeFile(path.join(dir,'validate.mjs'),validator);
    const validation=execFileSync(process.execPath,['validate.mjs'],{cwd:dir,encoding:'utf8',env:{},timeout:5000}).trim();
    const oldChannel=parse(before).network.wifi_channel;
    return {kind:'config-draft',template:model,channel,before,after,
      diff:oldChannel===channel?'No change.':`--- a/${model}.yaml\n+++ b/${model}.yaml\n@@ -1,5 +1,5 @@\n model: ${model}\n network:\n-  wifi_channel: ${oldChannel}\n+  wifi_channel: ${channel}\n   management_access: restricted\n safety:\n`,
      validation,hostValidated:true,sdkUsage,provider:mode==='live'?'Codex SDK':'deterministic demo fixture'};
  }finally{await rm(dir,{recursive:true,force:true});}
}
