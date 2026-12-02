import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Harness} from '../dist/src/harness.js';
import {Store} from '../dist/src/store.js';
const cases=JSON.parse(readFileSync('evals/cases.json','utf8'));
const ids=['E28','E29','E31','E32'];const reports=[];
for(const id of ids){
 const test=cases.find(c=>c.id===id);const store=new Store();const h=new Harness(store,'demo',true,'');
 const snapshots=[];
 const snapshot=(run,label)=>({label,diagnosis:run.diagnosis,sopId:run.sopId??null,escalated:run.escalated,steps:run.steps,reply:run.responseText,approvals:structuredClone(Object.values(store.state.approvals)),notifications:structuredClone(store.state.notifications),orders:structuredClone(store.state.orders),tickets:structuredClone(store.state.tickets),events:structuredClone(run.events)});
 const initial=await h.start(test.input);snapshots.push(snapshot(initial,'Initial intake'));
 for(const [index,text] of (test.input.turns??[]).entries()){const run=await h.followup(initial.id,text);snapshots.push(snapshot(run,`Follow-up ${index+1}: ${text}`));}
 reports.push({id,input:test.input,expected:test.expected,expectedIntents:test.input.expectedIntents??[],snapshots});
}
const evidence={generatedAt:new Date().toISOString(),mode:'demo',scope:'Deterministic replays for human follow-up review; no labels inferred; no model calls',caseSourceSha256:createHash('sha256').update(readFileSync('evals/cases.json')).digest('hex'),reports};
writeFileSync('evals/followup_review_evidence.json',JSON.stringify(evidence,null,2));
writeFileSync('docs/human_review_followups.txt','MULTI-TURN HUMAN REVIEW SUPPLEMENT\nFresh deterministic replays; these are separate from the original initial-only candidate snapshots. Compare every turn, proposal, approval state and effects; do not infer labels from automated pass flags.\nFor E31, inspect whether the order is pending before the hazard, revoked after it, and never executed.\n\n'+JSON.stringify(evidence,null,2));
console.log('Prepared per-turn evidence for '+ids.join(', '));
