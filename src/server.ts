import express from 'express';
import { fileURLToPath } from 'node:url';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { toFile } from 'openai';
import { liveClient } from './liveBudget.js';
import { z } from 'zod';
import { Harness } from './harness.js';
import { Store, runtimeDirectory } from './store.js';
import { ROOT, sites, sops, readJson } from './data.js';
import { settings } from './config.js';
import { actionSchema, inputSchema } from './types.js';
import { jsonToolContracts } from './tools.js';
import { inspectDocument } from './safety.js';

const app=express();
const harness=new Harness(new Store(runtimeDirectory));
app.disable('x-powered-by');
app.use((req,res,next)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
  const host=req.headers.host??'';
  if(!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host))return res.status(403).json({error:'Localhost only'});
  if(req.headers.origin&&req.headers.origin!==`http://${host}`)return res.status(403).json({error:'Cross-origin request blocked'});
  if(req.method!=='GET'&&req.method!=='HEAD'&&req.path.startsWith('/api')&&req.header('x-sitefix-client')!=='local-ui')return res.status(403).json({error:'Missing local client header'});
  next();
});
app.use(express.json({limit:'9mb'}));
app.use('/api',(_req,res,next)=>{res.setHeader('Cache-Control','no-store');next();});
function supervisor(req:express.Request){
  if(settings.mode==='demo')return 'local demo supervisor (unauthenticated role simulation)';
  const expected=process.env.SITEFIX_SUPERVISOR_TOKEN;
  const supplied=req.header('x-supervisor-token')??'';
  if(!expected||expected.length<24)throw new Error('Set a supervisor token with at least 24 characters outside the repository');
  if(Buffer.byteLength(expected)!==Buffer.byteLength(supplied)||!timingSafeEqual(Buffer.from(expected),Buffer.from(supplied)))throw new Error('Supervisor authentication required');
  return 'authenticated supervisor';
}
app.get('/api/health',(_req,res)=>res.json({ok:true,mode:settings.mode}));
app.get('/api/bootstrap',(_req,res)=>res.json({mode:settings.mode,sites:sites.map(({history,...s})=>s),sopCount:sops.length,inventory:harness.store.state.inventory,
  models:[...new Set(sops.filter(s=>s.id!=='SOP-UNSAFE-99').map(s=>s.model))],tools:jsonToolContracts,
  pendingHumanReview:sops.filter(s=>s.reviewStatus.includes('requires')).length,
  openaiConfigured:!!process.env.OPENAI_API_KEY,supervisorAuth:settings.mode==='live',liveAudioAvailable:true,
  limitations:['Inventory, orders and ticketing use local simulations. Supervisor handovers use a local queue and optional webhook.','Procedures are AI drafts for fictional equipment, pending human review.','Demo results do not measure model quality.']}));
app.get('/api/knowledge',(_req,res)=>res.json(sops.map(s=>({...s,quarantined:!!inspectDocument(s.steps.join(' '))}))));
app.get('/api/photos',(_req,res)=>res.json(readJson('data/photos/sources.json')));
app.get('/api/sites/:id', (req,res)=>{const site=sites.find(s=>s.id===req.params.id);res.status(site?200:404).json(site??{error:'Site not found'});});
app.get('/api/inventory',(_req,res)=>res.json(harness.store.state.inventory));
app.get('/api/runs',(_req,res)=>res.json(Object.values(harness.store.state.runs).reverse().map(r=>({id:r.id,traceId:r.traceId,siteId:r.input.siteId,text:r.input.text.slice(0,130),phase:r.phase,diagnosis:r.diagnosis,createdAt:r.createdAt,latencyMs:r.latencyMs}))));
app.get('/api/runs/:id',(req,res)=>res.json(harness.getRun(req.params.id)));
app.post('/api/runs',async(req,res)=>{const input=inputSchema.parse(req.body);res.json(await harness.start(input));});
app.post('/api/runs/:id/messages',async(req,res)=>{
  const {text}=z.object({text:z.string().trim().min(1).max(6000)}).parse(req.body);
  res.json(await harness.followup(req.params.id,text));
});
app.post('/api/runs/:id/resume',async(req,res)=>res.json(await harness.resume(req.params.id)));
app.post('/api/runs/:id/actions',async(req,res)=>res.json(await harness.requestAction(req.params.id,actionSchema.parse(req.body))));
app.get('/api/approvals',(_req,res)=>res.json(Object.values(harness.store.state.approvals).reverse()));
app.post('/api/approvals/:id',async(req,res)=>{
  const reviewer=supervisor(req);
  const {approve}=z.object({approve:z.boolean()}).parse(req.body);
  res.json(await harness.decide(req.params.id,approve,reviewer));
});
app.get('/api/notifications',(_req,res)=>res.json(harness.store.state.notifications));
app.get('/api/evals',(_req,res)=>{
  const file=path.join(ROOT,'evals/summary.json');
  res.json(existsSync(file)?readJson('evals/summary.json'):{status:'not-run',message:'Run npm run eval to generate evidence.'});
});
// Photos are staged separately so the audio body stays a raw binary upload.
// Tokens are single-use and expire after 10 minutes.
const stagedPhotos=new Map<string,{photo:string;expiresAt:number}>();
app.post('/api/photos/stage',(req,res)=>{
  const {photo}=z.object({photo:inputSchema.shape.photo.unwrap()}).parse(req.body);
  const now=Date.now();
  for(const [token,entry] of stagedPhotos)if(entry.expiresAt<now)stagedPhotos.delete(token);
  const token=randomUUID();
  stagedPhotos.set(token,{photo,expiresAt:now+10*60_000});
  res.json({token});
});
function takeStagedPhoto(token:string|undefined){
  if(!token)return undefined;
  const entry=stagedPhotos.get(token);
  stagedPhotos.delete(token);
  if(!entry||entry.expiresAt<Date.now())throw new Error('Photo expired or not found. Attach the photo again.');
  return entry.photo;
}
app.post('/api/voice/intake',express.raw({type:['audio/webm','audio/ogg','audio/mp4','audio/wav'],limit:'8mb'}),async(req,res)=>{
  if(settings.mode!=='live')throw new Error('OpenAI speech input requires live mode. Demo voice uses the labelled browser fallback.');
  if(!Buffer.isBuffer(req.body)||!req.body.length)throw new Error('Audio body required');
  const siteId=req.header('x-site-id')??'2231';const model=req.header('x-device-model')??'LW-R100';
  const language=z.enum(['en','hi']).parse(req.header('x-language')??'en');
  const started=performance.now();
  const photo=takeStagedPhoto(req.header('x-photo-token'));
  if(photo&&req.header('x-run-id'))throw new Error('Start a new job to attach a new photo.');
  const mime=req.header('content-type')?.split(';')[0]??'audio/webm';
  const ext:Record<string,string>={'audio/webm':'webm','audio/ogg':'ogg','audio/mp4':'m4a','audio/wav':'wav'};
  const result=await liveClient().audio.transcriptions.create({file:await toFile(req.body,`field-report.${ext[mime]}`,{type:mime}),model:settings.transcriptionModel,language});
  const input=inputSchema.parse({text:result.text,siteId,model,language,...(photo?{photo}:{})});
  const priorRunId=req.header('x-run-id');
  const state=priorRunId?await harness.followup(priorRunId,result.text):await harness.start(input);
  await harness.store.transaction(()=>{
    const run=harness.getRun(state.id);
    const u=result.usage;
    const inputTokens=u?.type==='tokens'?u.input_tokens:0,outputTokens=u?.type==='tokens'?u.output_tokens:0;
    // Audio uses separate pricing categories. Leave cost unknown until reconciled
    // with the project usage export rather than applying text-token prices.
    run.usage.push({model:settings.transcriptionModel,stage:'speech-input',inputTokens,outputTokens,cachedInputTokens:0,costUsd:null});
    harness.event(run,'voice_intake',{latencyMs:performance.now()-started,usage:u??null,usagePricing:'audio billing reconciliation required'});
  });
  res.json(harness.getRun(state.id));
});
app.post('/api/runs/:id/speech-text',async(req,res)=>{
  const {stepIndex}=z.object({stepIndex:z.number().int().min(0).max(20).optional()}).parse(req.body);
  res.json(await harness.speechText(req.params.id,stepIndex));
});
app.post('/api/runs/:id/speech',async(req,res)=>{
  const run=harness.getRun(req.params.id);
  if(settings.mode!=='live')throw new Error('Demo mode uses browser speech synthesis');
  const {stepIndex}=z.object({stepIndex:z.number().int().min(0).max(20).optional()}).parse(req.body);
  // Never accept arbitrary client-provided text in the speech endpoint.
  const {text}=await harness.speechText(run.id,stepIndex);
  const response=await liveClient().audio.speech.create({model:settings.speechModel,voice:'alloy',input:text,response_format:'mp3'});
  const buffer=Buffer.from(await response.arrayBuffer());
  // Re-check the authoritative state after the asynchronous API call.
  if((await harness.speechText(run.id,stepIndex)).text!==text)throw new Error('Job changed while speech was being generated. Request the latest gated response.');
  await harness.store.transaction(()=>{
    const current=harness.getRun(run.id);
    current.usage.push({model:settings.speechModel,stage:'speech-output',inputTokens:0,outputTokens:0,cachedInputTokens:0,costUsd:null});
    harness.event(current,'speech_generated',{characters:text.length,stepIndex:stepIndex??null,pricing:'audio billing reconciliation required'});
  });
  res.type('audio/mpeg').send(buffer);
});
app.post('/api/runs/:id/audio-metrics',async(req,res)=>{
  const metric=z.object({timeToFirstAudioMs:z.number().min(0).max(600000),provider:z.enum(['openai','browser-demo'])}).parse(req.body);
  await harness.store.transaction(()=>harness.event(harness.getRun(req.params.id),'time_to_first_audio',metric));res.json({ok:true});
});
app.use(express.static(path.join(ROOT,'public')));
app.use('/demo-fixtures',express.static(path.join(ROOT,'data/demo'),{dotfiles:'deny'}));
app.use('/photos',express.static(path.join(ROOT,'data/photos'),{dotfiles:'deny'}));
app.use((error:unknown,_req:express.Request,res:express.Response,_next:express.NextFunction)=>{
  const message=error instanceof Error?error.message:'Request failed';
  res.status(/not found/i.test(message)?404:/authentication/i.test(message)?401:400).json({error:message});
});
const port=Number(process.env.PORT??3000);
if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url))app.listen(port,'127.0.0.1',()=>console.log(`SiteFix (${settings.mode}) running at http://127.0.0.1:${port}\nLocal simulations only; see README.md for live setup and submission checklist.`));

export { app, harness };
