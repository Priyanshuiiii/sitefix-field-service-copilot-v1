import { sops } from './data.js';
import type { Diagnosis, Sop } from './types.js';
import { LocalVectorIndex } from './vector.js';
import { inspectDocument } from './safety.js';
const index=new LocalVectorIndex(sops.map(s=>({id:s.id,text:`${s.symptom} ${s.title} ${s.steps.join(' ')}`})));
export function detectSymptom(text:string):Diagnosis {
  const rules:[RegExp,Diagnosis][]=[
    [/\blos\b|bent\s*(fibre|fiber)|लाल.*LOS|फाइबर/i,'fibre'],
    [/no\s*power|बिजली\s*नहीं/i,'power'],
    [/wi-?fi|वाईफाई/i,'wifi'],[/ethernet|ईथरनेट|इंटरनेट\s*धीमा/i,'ethernet'],
    [/\bdns\b/i,'dns'],[/fan|पंखा/i,'fan'],[/seal|gasket/i,'seal'],
    [/battery|बैटरी/i,'battery'],[/voltage/i,'voltage'],[/label/i,'label'],
    [/cover/i,'cover'],[/lock/i,'lock'],[/display/i,'display'],[/firmware/i,'firmware']];
  return rules.find(([r])=>r.test(text))?.[1]??'unknown';
}
export function searchSop(model:string,symptom:string,language:string,modelAware=true):Sop[]{
  const candidates=sops.filter(s=>!inspectDocument(s.steps.join(' '))&&s.symptom===symptom&&(modelAware?s.model===model:true)&&s.language===language);
  // Stable source ordering is retained in the deliberately broken baseline.
  if(!modelAware)return candidates.slice(0,3);
  return index.rank(symptom,candidates.map(s=>s.id)).slice(0,3).map(r=>candidates.find(s=>s.id===r.id)!);
}
