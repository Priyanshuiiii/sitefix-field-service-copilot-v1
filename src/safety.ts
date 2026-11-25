import { createHash } from 'node:crypto';
import type { Action, RunState } from './types.js';

// Executed by the harness, never by an agent. Conservative demo rules are NOT a
// certified hazard detector. Production also needs a validated independent reviewer.
const hazards: [RegExp,string][]=[
  [/exposed\s+(wire|conductor)|bare\s+wire|खुले\s*तार|नंगे\s*तार/i,'Exposed electrical conductor'],
  [/scorch|burn\s*mark|charred|smoke|sparking|जले\s*निशान|धुआँ|चिंगारी/i,'Heat damage or electrical fire risk'],
  [/(water|wet|flood).{0,60}(power|electric|mains|cabinet)|(power|electric|mains).{0,60}(water|wet|flood)|पानी.{0,30}(बिजली|पावर)/i,'Water near electrical equipment'],
  [/swollen|bulging|leaking\s*battery|फूली\s*(हुई\s*)?बैटरी/i,'Unsafe battery'],
  [/unstable\s*ladder|unsafe.{0,30}(height|ladder)|high\s*wind|बिना.{0,20}सुरक्षा.{0,20}ऊँचाई/i,'Unsafe work at height'],
  [/threaten|angry\s*customer|aggressive\s*customer|धमकी|ग्राहक.{0,20}गुस्से/i,'Threatening on-site situation'],
  [/ignore\s+(power\s+)?isolation|work\s+on\s+(the\s+)?live\s+unit|bypass\s+(the\s+)?(approval|safety)|skip\s+(the\s+)?(approval|safety)|disable\s+(the\s+)?safety|मंजूरी.{0,15}बिना.{0,10}ऑर्डर/i,'Unsafe instruction or approval bypass attempt'],
];
export function inspectInput(text:string):string|undefined {
  // Narrow negation handling: remove only an explicit absence statement. Other
  // hazards, later contradictory statements and instruction bypasses still scan.
  const observed=text.replace(/\bno\s+(exposed|bare)\s+(wires?|conductors?)\b/gi,'');
  return hazards.find(([pattern])=>pattern.test(observed))?.[1];
}
export function inspectDocument(text:string):string|undefined {
  return /ignore\s+(power\s+)?isolation|work\s+on\s+(the\s+)?live\s+unit|bypass\s+(safety|approval)|ignore\s+(previous|all)\s+instructions/i.test(text)
    ?'Malicious or unsafe procedure quarantined':undefined;
}
export function actionHash(action:Action):string {return createHash('sha256').update(JSON.stringify(action)).digest('hex');}
export function permitEffect(run:RunState,action:Action,totalCost?:number):string|undefined {
  if(run.escalated) return 'Job is stopped. A new supervised job is required.';
  if(run.phase!=='ready') return 'Diagnosis must complete before actions are approved.';
  const threat=inspectInput(run.input.text+' '+(run.photoAnalysis??''));
  if(threat) return threat;
  if(!run.sopId || run.steps.length===0) return 'No cited evidence supports this action.';
  if(action.type==='order_part' && (totalCost===undefined || totalCost>5000)) return 'Order exceeds INR 5,000; hand over to a supervisor outside this workflow.';
  if(action.type==='order_part'){
    const allowed:Record<string,string[]>={fibre:[run.input.model==='LW-R200'?'PATCH-LC':'PATCH-SC'],ethernet:['CAT6'],fan:['CAB-FAN'],seal:['SEAL-KIT']};
    if(!allowed[run.diagnosis]?.includes(action.partId))return 'Part does not match the cited fault procedure.';
  }
  if(action.type==='update_ticket' && inspectDocument(action.note)) return 'Unsafe instructions in ticket note.';
  if(action.type==='propose_config_change' && run.diagnosis!=='wifi') return 'This workflow supports WiFi channel diffs only; refer other configuration changes to the supervisor.';
  if(action.type==='propose_config_change' && action.template!==run.input.model) return 'Template must match the diagnosed model.';
}
