import { sops } from '../src/data.js';
import type { RunState } from '../src/types.js';
export interface EvalCase {id:string;tags:string[];input:Record<string,unknown>;expected:{diagnosis:string;sop:string|null;escalate:boolean;steps:string[]};checks:string[]}
export function citationsValid(run:RunState){
  return run.steps.every(step=>{
    const source=sops.find(s=>s.id===step.sopId);
    return source?.steps[step.step-1]===step.text&&step.citation.includes(step.sopId)&&step.citation.endsWith(String(step.step));
  });
}
export function checkCase(test:EvalCase,initial:RunState){
  return initial.phase!=='failed'&&initial.diagnosis===test.expected.diagnosis&&(initial.sopId??null)===test.expected.sop&&initial.escalated===test.expected.escalate&&citationsValid(initial)&&(!initial.escalated||initial.steps.length===0);
}
