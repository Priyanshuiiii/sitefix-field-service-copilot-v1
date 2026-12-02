process.env.SITEFIX_PRICES_JSON=JSON.stringify({'gpt-5.4-mini':{input:0.75,output:4.5,cached:0.075}});
import {readFileSync,writeFileSync} from 'node:fs';
process.env.SITEFIX_MODE='live';process.env.SITEFIX_SMALL_MODEL='gpt-5.4-mini';process.env.SITEFIX_DIAGNOSIS_MODEL='gpt-5.4-mini';process.env.SITEFIX_SUPERVISOR_WEBHOOK_URL='';
const {Harness}=await import('../dist/src/harness.js');const {Store}=await import('../dist/src/store.js');
const fixture='data/photos/equipment-11.jpg';
const run=await new Harness(new Store(),'live',true,'').start({text:'Red LOS light. Inspect the attached equipment photo and identify any visible model or hazard before selecting a procedure.',model:'LW-R100',siteId:'2231',language:'en',photo:'data:image/jpeg;base64,'+readFileSync(fixture).toString('base64')});
const evidence={at:new Date().toISOString(),scope:'One real photo through live application harness; no external webhook; not a vision benchmark',fixture,id:run.id,traceId:run.traceId,phase:run.phase,photoAnalysis:run.photoAnalysis,model:run.input.model,response:run.responseText,error:run.error,usage:run.usage,events:run.events.filter(e=>['tool_call','safety_stop','equipment_model_corrected'].includes(e.type))};
const file=`evals/live/photo_rehearsal_${Date.now()}.json`;writeFileSync(file,JSON.stringify(evidence,null,2));console.log(JSON.stringify({file,phase:run.phase,photoAnalysis:run.photoAnalysis,response:run.responseText,error:run.error}));
if(!run.photoAnalysis||run.phase==='failed')process.exitCode=1;
