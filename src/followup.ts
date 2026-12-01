import type { Action, RunState } from './types.js';

export const followupIntents=['next_step','check_inventory','order_part','update_ticket','propose_config_change','new_fault','none'] as const;
export type FollowupIntent=typeof followupIntents[number];

export type FollowupEffect =
  | {kind:'next_step'} | {kind:'check_inventory'} | {kind:'new_fault'} | {kind:'none'}
  | {kind:'action'; action:Action};

// Deterministic demo-mode classifier. Live mode uses the follow-up agent instead.
export function demoFollowupIntent(text:string):FollowupIntent{
  if(/^(done\b|next\b|continue\b|step\s+\d+\s+(complete|done)|हो गया|अगला|पूरा)/i.test(text.trim()))return 'next_step';
  if(/inventory|available|उपलब्ध/i.test(text))return 'check_inventory';
  if(/ticket|टिकट/i.test(text))return 'update_ticket';
  if(/config|configuration|कॉन्फ़िगरेशन/i.test(text))return 'propose_config_change';
  if(/order|patch cord|पुर्जा/i.test(text))return 'order_part';
  return 'new_fault';
}

// Maps an intent to a harness effect. Only the harness builds actions here, so the
// model never supplies part IDs, quantities or templates.
export function followupEffect(intent:FollowupIntent,run:Pick<RunState,'input'|'diagnosis'|'sopId'>,text:string):FollowupEffect{
  switch(intent){
    case 'next_step':return {kind:'next_step'};
    case 'check_inventory':return {kind:'check_inventory'};
    case 'new_fault':return {kind:'new_fault'};
    case 'update_ticket':return {kind:'action',action:{type:'update_ticket',note:`Job assessment: ${run.diagnosis}; evidence ${run.sopId}. Technician follow-up: ${text}`}};
    case 'propose_config_change':
      if(run.input.model==='LW-R100'||run.input.model==='LW-R200')return {kind:'action',action:{type:'propose_config_change',template:run.input.model,channel:6}};
      return {kind:'none'};
    case 'order_part':return {kind:'action',action:{type:'order_part',partId:run.input.model==='LW-R200'?'PATCH-LC':'PATCH-SC',quantity:1}};
    case 'none':return {kind:'none'};
  }
}
