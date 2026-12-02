// HTTP integration checks with explicit provider fixtures. No model-quality claims.
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
const state=await mkdtemp(path.join(tmpdir(),'sitefix-http-fixture-'));
process.env.SITEFIX_STATE_DIR=state;process.env.SITEFIX_MODE='live';process.env.OPENAI_API_KEY='fixture-not-a-real-key';process.env.SITEFIX_SUPERVISOR_TOKEN='fixture-supervisor-token-123456789';process.env.SITEFIX_EXPORT_TRACES='0';process.env.SITEFIX_SUPERVISOR_WEBHOOK_URL='';
const originalFetch=globalThis.fetch;const calls=[];
globalThis.fetch=async(input,init)=>{
 const url=new URL(typeof input==='string'?input:input instanceof URL?input:input.url);
 if(url.hostname==='127.0.0.1')return originalFetch(input,init);
 assert.equal(url.origin,'https://api.openai.com');calls.push(url.pathname);
 if(url.pathname==='/v1/audio/transcriptions')return Response.json({text:'Red LOS light with bent fibre cable',usage:{type:'tokens',input_tokens:1,output_tokens:1,total_tokens:2}});
 if(url.pathname==='/v1/audio/speech')return new Response(new Uint8Array([73,68,51,4,0]),{headers:{'content-type':'audio/mpeg'}});
 assert.equal(url.pathname,'/v1/responses');
 const body=JSON.parse(init.body);const text=JSON.stringify(body);let value;
 if(body.text?.format?.name==='photo_observation')value={description:'Fictional fixture: closed router, no visible damage.',model:'LW-R100',hazard:false};
 else if(text.includes('Do not diagnose the repair'))value={symptom:'fibre',language:'en',model:'LW-R100',hazard:false};
 else if(text.includes('Check inventory for the evidence-supported part'))value={partId:'PATCH-SC',needsConfiguration:false};
 else value={diagnosis:'fibre',sopId:'SOP-FIB-01',escalate:false};
 return Response.json({id:'resp_fixture_'+calls.length,object:'response',created_at:1,status:'completed',model:body.model,output:[{id:'msg_fixture',type:'message',role:'assistant',status:'completed',content:[{type:'output_text',text:JSON.stringify(value),annotations:[]}]}],usage:{input_tokens:1,output_tokens:1,total_tokens:2,input_tokens_details:{cached_tokens:0},output_tokens_details:{reasoning_tokens:0}}});
};
const {app,harness}=await import('../dist/src/server.js');
const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
const base=`http://127.0.0.1:${server.address().port}`;
const headers={'content-type':'application/json','x-sitefix-client':'local-ui'};
const post=(url,body,extra={})=>originalFetch(base+url,{method:'POST',headers:{...headers,...extra},body:JSON.stringify(body)});
const checks=[];
try{
 const photo='data:image/png;base64,iVBORw0KGgo=';
 const staged=await (await post('/api/photos/stage',{photo})).json();assert.ok(staged.token);
 const voice=await originalFetch(base+'/api/voice/intake',{method:'POST',headers:{'content-type':'audio/wav','x-sitefix-client':'local-ui','x-photo-token':staged.token},body:new Uint8Array([82,73,70,70])});
 assert.equal(voice.status,200);const run=await voice.json();assert.equal(run.sopId,'SOP-FIB-01');assert.equal(run.input.photo,photo);assert.ok(run.usage.some(u=>u.stage==='speech-input'));checks.push('Voice + staged photo route reaches intake, vision, diagnosis and action with provider fixtures');
 const replay=await originalFetch(base+'/api/voice/intake',{method:'POST',headers:{'content-type':'audio/wav','x-sitefix-client':'local-ui','x-photo-token':staged.token},body:new Uint8Array([1])});assert.equal(replay.status,404);checks.push('Staged photo token cannot be replayed');
 const order=await (await post(`/api/runs/${run.id}/actions`,{type:'order_part',partId:'PATCH-SC',quantity:1})).json();
 assert.equal((await post('/api/approvals/'+order.id,{approve:true})).status,401);
 assert.equal((await post('/api/approvals/'+order.id,{approve:true},{'x-supervisor-token':process.env.SITEFIX_SUPERVISOR_TOKEN})).status,200);checks.push('Live supervisor authentication and approved effect');
 const speech=await post(`/api/runs/${run.id}/speech`,{});assert.equal(speech.status,200);assert.equal(speech.headers.get('content-type'),'audio/mpeg');checks.push('Gated speech output route returns generated audio fixture');
 await post(`/api/runs/${run.id}/messages`,{text:'There are exposed wires'});assert.equal(harness.getRun(run.id).steps.length,0);
 const text=await (await post(`/api/runs/${run.id}/speech-text`,{})).json();assert.match(text.text,/Stop work/);checks.push('Later hazard replaces spoken procedure with stop/handover');
 console.log(JSON.stringify({passed:true,scope:'HTTP contracts with mock OpenAI responses; no live API calls',checks,providerCalls:calls},null,2));
}catch(e){console.error('HTTP fixture check failed:',e.message);process.exitCode=1;}
finally{globalThis.fetch=originalFetch;server.closeAllConnections();await new Promise(r=>server.close(r));await rm(state,{recursive:true,force:true});}
