export type HandoverPayload={event:string;id:string;runId:string;traceId:string;reason:string;at:string};
export function supervisorPayload(payload:HandoverPayload,format:'json'|'teams',context:{mode:'demo'|'live';siteId?:string;model?:string}){
 if(format==='json')return payload;
 return {type:'message',attachments:[{contentType:'application/vnd.microsoft.card.adaptive',contentUrl:null,content:{$schema:'http://adaptivecards.io/schemas/adaptive-card.json',type:'AdaptiveCard',version:'1.2',body:[
  {type:'TextBlock',text:context.mode==='demo'?'SiteFix TEST - supervisor handover':'SiteFix - supervisor handover',weight:'Bolder',size:'Medium',wrap:true},
  {type:'TextBlock',text:context.mode==='demo'?'Synthetic demo alert. No physical incident is being reported.':'Job stopped. Supervisor review is required before work continues.',wrap:true},
  {type:'FactSet',facts:[{title:'Reason',value:payload.reason},{title:'Site',value:context.siteId??'unknown'},{title:'Model',value:context.model??'unknown'},{title:'Time (UTC)',value:payload.at},{title:'Trace',value:payload.traceId},{title:'Alert ID',value:payload.id}]}
 ]}}]};
}
