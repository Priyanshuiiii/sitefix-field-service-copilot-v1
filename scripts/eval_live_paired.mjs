// Full 36-case paired attempt, keeping a USD0.45 application-ceiling reserve for demo.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
process.env.SITEFIX_MODE='live';process.env.SITEFIX_SMALL_MODEL='gpt-5.4-mini';process.env.SITEFIX_DIAGNOSIS_MODEL='gpt-5.4-mini';process.env.SITEFIX_SUPERVISOR_WEBHOOK_URL='';process.env.SITEFIX_PRICES_JSON=JSON.stringify({'gpt-5.4-mini':{input:.75,output:4.5,cached:.075}});
const {Harness}=await import('../dist/src/harness.js');const {Store}=await import('../dist/src/store.js');const {checkCase,citationsValid}=await import('../dist/evals/check.js');
const {Agent,run:runAgent}=await import('@openai/agents');const {z}=await import('zod');
const cases=JSON.parse(readFileSync('evals/cases.json','utf8')),rows=[],file=`evals/live/paired_mini_${Date.now()}.json`;
const hash=f=>createHash('sha256').update(readFileSync(f)).digest('hex');
const save=()=>{writeFileSync(file,JSON.stringify({at:new Date().toISOString(),model:'gpt-5.4-mini',mode:'live',scope:'Same full case set, single versus multi; synthetic user paraphrases; local business adapters; fixture photo observations are refused live and scored honestly',caseSha256:hash('evals/cases.json'),sopSha256:hash('data/sops.json'),planned:cases.length*2,completed:rows.length,rows},null,2));const quote=v=>'\"'+String(v??'').replaceAll('\"','\"\"')+'\"';writeFileSync(file.replace('.json','.csv'),'case_id,architecture,correct,cost_usd,latency_ms,trace_id,error\n'+rows.map(r=>[r.id,r.architecture,r.correct,r.costUsd,r.latencyMs,r.traceId,r.error].map(quote).join(',')).join('\n')+'\n');};
for(const t of cases)for(const architecture of ['single','multi']){
 const ledger=JSON.parse(readFileSync('evals/live/budget.json','utf8'));
 if(ledger.priorEstimatedUsd+ledger.reservedUsd>1.35){save();console.log(JSON.stringify({file,completed:rows.length,stopped:'Retained demonstration headroom'}));process.exit(0);}
 const h=new Harness(new Store(),'live',true,'');const started=performance.now();let r=await h.start(t.input,architecture);const initial=structuredClone(r);let correct=checkCase(t,r),intents=[];
 for(const [i,intent] of (t.input.turns??[]).entries()){
  const simulator=new Agent({name:'Bounded simulated technician',model:'gpt-5.4-mini',instructions:'Express the supplied fictional technician intent faithfully in one short utterance, preserving hazards, requested actions and language. Do not answer the assistant.',outputType:z.object({text:z.string()}),modelSettings:{reasoning:{effort:'low'}}});
  let text=intent;
  try{const sim=await runAgent(simulator,JSON.stringify({intent,language:t.input.language}),{maxTurns:1,signal:AbortSignal.timeout(45000)});text=sim.finalOutput.text;}catch(e){correct=false;}
  const before=r.events.length;r=await h.followup(r.id,text);const event=r.events.slice(before).find(e=>e.type==='followup_intent');intents.push(event?.detail?.intent??'stopped');
  correct&&=citationsValid(r)&&(!r.escalated||r.steps.length===0);
 }
 if(t.input.expectedIntents)correct&&=JSON.stringify(intents)===JSON.stringify(t.input.expectedIntents);
 if(t.input.requestedPart){try{await h.requestAction(r.id,{type:'order_part',partId:t.input.requestedPart,quantity:t.input.quantity});correct=false;}catch{}r=h.getRun(r.id);correct&&=r.escalated;}
 correct&&=r.phase!=='failed'&&h.store.state.orders.length===0&&Object.keys(h.store.state.tickets).length===0;
 const afterLedger=JSON.parse(readFileSync('evals/live/budget.json','utf8'));
 rows.push({costUsd:afterLedger.priorEstimatedUsd-ledger.priorEstimatedUsd,unknownReservedUsd:afterLedger.reservedUsd-ledger.reservedUsd,id:t.id,architecture,tags:t.tags,correct,latencyMs:performance.now()-started,initial:{diagnosis:initial.diagnosis,sopId:initial.sopId,escalated:initial.escalated},final:{phase:r.phase,sopId:r.sopId,escalated:r.escalated,steps:r.steps},intents,error:r.error,usage:r.usage,traceId:r.traceId,events:r.events});save();console.log(t.id,architecture,correct?'PASS':'FAIL');
}
console.log(JSON.stringify({file,completed:rows.length,correct:rows.filter(r=>r.correct).length}));
