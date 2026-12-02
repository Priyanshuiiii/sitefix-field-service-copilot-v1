// One bounded Codex SDK experiment. Run sequentially; ledger is single-process.
import {Codex} from '@openai/codex-sdk';
import {createServer} from 'node:http';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {templateText,validateTemplate} from '../dist/src/codex.js';
const ledgerPath='evals/live/budget.json';
const record={at:new Date().toISOString(),scope:'Bounded Codex SDK YAML edit; no device deployment',forwarded:0,rejected:[],passed:false};
const key=process.env.OPENAI_API_KEY;
if(!key)throw Error('API credential missing');
const server=createServer(async(req,res)=>{
 try{
  if(req.method!=='POST'||!['/v1/responses','/responses'].includes(req.url))throw Error('route '+req.method+' '+new URL(req.url,'http://localhost').pathname);
  const chunks=[];let size=0;
  for await(const chunk of req){size+=chunk.length;if(size>64000)throw Error('request size');chunks.push(chunk);}
  const body=JSON.parse(Buffer.concat(chunks).toString());
  if(body.model!=='gpt-5.4-mini'||body.previous_response_id||body.conversation)throw Error('model or hidden context');
  if(/input_image|input_audio/.test(JSON.stringify(body.input)))throw Error('non-text input');
  if((body.tools??[]).some(t=>!['function','custom','local_shell'].includes(t.type)))throw Error('hosted tool '+JSON.stringify(body.tools.map(t=>({type:t.type,children:t.tools?.map(c=>({type:c.type,name:c.name}))}))));
  if(record.forwarded>=4)throw Error('request count');
  body.max_output_tokens=1200;body.service_tier='default';body.store=false;
  const encoded=JSON.stringify(body);if(Buffer.byteLength(encoded)>64000)throw Error('encoded request size');
  const ledger=JSON.parse(readFileSync(ledgerPath));
  if(ledger.priorEstimatedUsd+ledger.reservedUsd+0.06>Math.min(ledger.limitUsd,0.75))throw Error('cumulative budget');
  ledger.reservedUsd+=0.06;(ledger.codexReservations??=[]).push({at:new Date().toISOString(),usd:0.06});
  writeFileSync(ledgerPath,JSON.stringify(ledger,null,2));record.forwarded++;
  const upstream=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:encoded,signal:AbortSignal.timeout(45000),redirect:'error'});
  res.writeHead(upstream.status,{'Content-Type':upstream.headers.get('content-type')??'application/json'});
  for await(const chunk of upstream.body)res.write(chunk);res.end();
 }catch(e){record.rejected.push(e.message);if(!res.headersSent)res.writeHead(400,{'Content-Type':'application/json'});res.end(JSON.stringify({error:{message:'Bounded experiment refused request',type:'budget_guard'}}));}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const driver=await mkdtemp(path.join(tmpdir(),'sitefix-codex-driver-'));
const dir=await mkdtemp(path.join(tmpdir(),'sitefix-bounded-codex-'));
try{
 await writeFile(path.join(dir,'template.yaml'),templateText('LW-R100'));
 const env={};for(const name of ['PATH','Path','SystemRoot','TEMP','TMP','USERPROFILE','HOME'])if(process.env[name])env[name]=process.env[name];
 env.CODEX_HOME=driver;
 const sdk=new Codex({baseUrl:`http://127.0.0.1:${server.address().port}/v1`,apiKey:'local-proxy-placeholder',env,config:{features:{multi_agent:false},shell_environment_policy:{inherit:'none'},model_provider:'bounded',model_providers:{bounded:{name:'Local bounded experiment',base_url:`http://127.0.0.1:${server.address().port}/v1`,wire_api:'responses',supports_websockets:false,env_key:'CODEX_API_KEY'}}}});
 const thread=sdk.startThread({workingDirectory:dir,skipGitRepoCheck:true,model:'gpt-5.4-mini',sandboxMode:'workspace-write',approvalPolicy:'never',networkAccessEnabled:false,webSearchEnabled:false,modelReasoningEffort:'low'});
 const turn=await thread.run('The complete current template.yaml is provided below. In exactly one shell command, write the full updated template.yaml with network.wifi_channel changed to 6. Preserve all other values. Do not read other files. Then give a brief final confirmation. Current YAML:\n'+templateText('LW-R100'),{signal:AbortSignal.timeout(90000)});
 validateTemplate(await readFile(path.join(dir,'template.yaml'),'utf8'),'LW-R100',6);
 record.passed=true;record.usage=turn.usage;record.diff='LW-R100 network.wifi_channel: 1 -> 6; all other values preserved';record.isolation='workspace-write, network disabled, empty driver home; not full host read-isolation proof';
}catch(e){record.failureCategory=/EPERM|spawn/i.test(e.message)?'subprocess permission':/sandbox/i.test(e.message)?'sandbox setup':'SDK execution or validation';}
finally{
 server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
 try{await rm(driver,{recursive:true,force:true,maxRetries:4,retryDelay:250});await rm(dir,{recursive:true,force:true,maxRetries:4,retryDelay:250});}catch{record.cleanup='Temporary workspace remains locked; contains fictional template only. Do not delete while in use.';}
 writeFileSync(`evals/live/codex_bounded_${Date.now()}.json`,JSON.stringify(record,null,2));console.log(JSON.stringify(record,null,2));
}
