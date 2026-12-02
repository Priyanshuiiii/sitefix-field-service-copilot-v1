export const settings={
  mode:(process.env.SITEFIX_MODE==='live'?'live':'demo') as 'demo'|'live',
  smallModel:process.env.SITEFIX_SMALL_MODEL??'gpt-5.4-mini',
  diagnosisModel:process.env.SITEFIX_DIAGNOSIS_MODEL??'gpt-5.4',
  transcriptionModel:process.env.SITEFIX_STT_MODEL??'gpt-4o-mini-transcribe',
  speechModel:process.env.SITEFIX_TTS_MODEL??'gpt-4o-mini-tts',
  graderModel:process.env.SITEFIX_GRADER_MODEL??'gpt-5.4',
  supervisorWebhookFormat:(process.env.SITEFIX_SUPERVISOR_WEBHOOK_FORMAT==='teams'?'teams':'json') as 'teams'|'json',
  supervisorWebhookUrl:process.env.SITEFIX_SUPERVISOR_WEBHOOK_URL??'',
  // Prices must be configured from the project's current price sheet. Missing
  // prices produce null costs, never invented zero-dollar live runs.
  prices:JSON.parse(process.env.SITEFIX_PRICES_JSON??'{}') as Record<string,{input:number;output:number;cached?:number}>,
};
export function modelOptions(model:string,effort:'low'|'medium'){
  return /^(gpt-[56]|o[134])/.test(model)?{reasoning:{effort}}:{temperature:0};
}
export function estimateCost(model:string,input:number,output:number,cached=0):number|null {
  const price=settings.prices[model];
  return price?((input-cached)*price.input+cached*(price.cached??price.input)+output*price.output)/1e6:null;
}
