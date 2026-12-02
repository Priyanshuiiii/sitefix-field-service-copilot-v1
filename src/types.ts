import { z } from 'zod';

export const diagnosisSchema = z.enum(['fibre','power','wifi','ethernet','dns','fan','seal','battery','voltage','label','cover','lock','display','firmware','unknown','escalate']);
export type Diagnosis = z.infer<typeof diagnosisSchema>;
export const inputSchema = z.object({
  text: z.string().trim().min(1).max(6000),
  siteId: z.string().regex(/^\d{4}$/),
  model: z.string().min(1).max(60),
  language: z.enum(['en','hi','auto']).default('auto'),
  photo: z.string().max(8_000_000).regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/).optional(),
  documentId: z.string().max(60).optional(),
});
export type FaultInput = z.infer<typeof inputSchema> & { photoObservation?: string };
export interface Sop { id:string; model:string; symptom:string; language:string; title:string; steps:string[]; reviewStatus:string }
export interface Site { id:string; name:string; zone:string; model:string; synthetic:boolean; sourceDevice:string; history:{id:string; date:string; failure:number; summary:string}[] }
export interface Part { id:string; name:string; unitCost:number; currency:string; van:number; store:number }
export interface Step { sopId:string; step:number; text:string; citation:string }
export interface Event { at:string; type:string; detail:unknown }
export interface Usage { model:string; inputTokens:number; outputTokens:number; costUsd:number|null; cachedInputTokens:number; stage:string }
export interface RunState {
  id:string; traceId:string; mode:'demo'|'live'; architecture:'single'|'multi'; createdAt:string; updatedAt:string;
  phase:string; input:FaultInput; messages:{role:string; text:string}[]; summary:string;
  conversation?:{role:'user'|'assistant';text:string;kind?:'photo'|'procedure'|'handover'|'response';sopId?:string}[];
  diagnosis:Diagnosis; escalated:boolean; reason?:string; sopId?:string; steps:Step[];
  events:Event[]; usage:Usage[]; latencyMs:number; error?:string; currentStep?:number;
  inventory?:Part[]; photoAnalysis?:string; responseText:string;
}
export const actionSchema=z.discriminatedUnion('type',[
  z.object({type:z.literal('order_part'),partId:z.string().max(60),quantity:z.number().int().min(1).max(100)}),
  z.object({type:z.literal('update_ticket'),note:z.string().min(1).max(2000)}),
  z.object({type:z.literal('propose_config_change'),template:z.enum(['LW-R100','LW-R200']),channel:z.number().int().min(1).max(11)}),
  z.object({type:z.literal('apply_config_change'),proposalId:z.string().max(100)})
]);
export type Action = z.infer<typeof actionSchema>;
export interface Approval { id:string; runId:string; action:Action; hash:string; status:'pending'|'approved'|'rejected'|'revoked'|'blocked'; createdAt:string; decidedAt?:string; reviewer?:string; result?:unknown; reason?:string }
export interface Snapshot { runs:Record<string,RunState>; approvals:Record<string,Approval>; orders:{approvalId:string; partId:string; quantity:number; siteId:string}[]; tickets:Record<string,{approvalId:string; note:string; sopId?:string; photo?:string}[]>; inventory:Part[]; notifications:Notification[]; configs:Record<string,string> }
export interface Notification { id:string; runId:string; traceId:string; reason:string; at:string; delivery:'local-supervisor-queue'; external?:{status:'not-configured'|'pending'|'sending'|'accepted'|'delivered'|'failed'; attempts:number; lastError?:string; deliveredAt?:string} }
