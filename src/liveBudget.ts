import OpenAI from 'openai';
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, openSync, closeSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './data.js';
import { settings } from './config.js';

export function boundLiveRequest(value:any, prices=settings.prices){
  const body=structuredClone(value);
  const price=prices[body.model];
  if(!price||![price.input,price.output].every(v=>Number.isFinite(v)&&v>0))throw Error('Live model has no approved price');
  if(body.stream||body.previous_response_id||body.conversation||body.background)throw Error('Unsupported live request context');
  if((body.tools??[]).some((t:any)=>t.type!=='function'))throw Error('Hosted tools are outside the photo demo budget');
  let images=0;
  const inspect=(v:any):any=>{
    if(Array.isArray(v))return v.map(inspect);
    if(v&&typeof v==='object'){
      if(v.type==='input_image'){
        images++;
        if(typeof v.image_url!=='string'||!/^data:image\/(jpeg|png|webp);base64,/.test(v.image_url)||v.image_url.length>12000000)throw Error('Only one bounded uploaded image is supported');
        return {...v,image_url:'[uploaded image]'};
      }
      if(v.type==='input_audio'||v.type==='input_file'||v.file_id)throw Error('Unsupported live input type');
      return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,inspect(x)]));
    }
    return v;
  };
  const textBytes=Buffer.byteLength(JSON.stringify(inspect(body)));
  if(images>1||textBytes>60000)throw Error('Live request exceeds demo context limit');
  body.max_output_tokens=1200;body.store=false;body.service_tier='default';
  // Two tokens per serialized byte plus overhead; image allowance deliberately
  // exceeds the patch/tile budget for the supported vision models.
  if(!['gpt-5.4-mini','gpt-5.4'].includes(body.model))throw Error('Model has no verified photo token bound');
  const inputBound=2*textBytes+4096+images*100000;
  const reservation=(inputBound*price.input+1200*price.output)/1e6;
  return {body,reservation,price,inputBound};
}

export function wavDuration(bytes:Uint8Array){
  const b=Buffer.from(bytes);
  if(b.length<46||b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WAVE'||b.toString('ascii',12,16)!=='fmt '||b.readUInt32LE(16)!==16||b.readUInt16LE(20)!==1||b.readUInt16LE(22)!==1||b.readUInt32LE(24)!==16000||b.readUInt32LE(28)!==32000||b.readUInt16LE(32)!==2||b.readUInt16LE(34)!==16||b.toString('ascii',36,40)!=='data'||b.readUInt32LE(40)!==b.length-44||b.readUInt32LE(4)!==b.length-8||(b.length-44)%2)throw Error('Use canonical mono 16kHz 16-bit WAV audio');
  const seconds=(b.length-44)/32000;
  if(seconds<=0||seconds>30)throw Error('Recording must be between 0 and 30 seconds');
  return seconds;
}
export function speechBound(body:any){
  if(body.model!=='tts-1'||typeof body.input!=='string'||!body.input.length||body.input.length>2500||body.instructions||body.speed&&body.speed!==1||!['mp3','wav'].includes(body.response_format??'mp3'))throw Error('Speech model or text exceeds bounded audio policy');
  return Math.max(.001,Buffer.byteLength(body.input,'utf8')*15/1e6);
}
export function budgetedFetch(ledgerPath=path.join(ROOT,'evals/live/budget.json'), upstream:typeof fetch=globalThis.fetch):typeof fetch{
  return async(url,init)=>{
    if(init?.method!=='POST')throw Error('Unsupported paid API method');
    const route=String(url);
    let body:any,reservation:number,price:any,inputBound=0,audio=false,wireBody=init.body;
    if(route==='https://api.openai.com/v1/responses'&&typeof init.body==='string'){
      ({body,reservation,price,inputBound}=boundLiveRequest(JSON.parse(init.body)));wireBody=JSON.stringify(body);
    }else if(route==='https://api.openai.com/v1/audio/speech'&&typeof init.body==='string'){
      body=JSON.parse(init.body);reservation=speechBound(body);audio=true;
    }else if(route==='https://api.openai.com/v1/audio/transcriptions'&&init.body instanceof FormData){
      const file=init.body.get('file');
      if(init.body.get('model')!=='whisper-1'||!(file instanceof Blob))throw Error('Unsupported transcription model/file');
      wavDuration(new Uint8Array(await file.arrayBuffer()));body={model:'whisper-1'};reservation=.006;audio=true;
    }else throw Error('Unsupported paid API route or unbounded audio');
    const lockPath=path.join(path.dirname(ledgerPath),'.application-budget.lock');
    mkdirSync(path.dirname(ledgerPath),{recursive:true});
    const lock=openSync(lockPath,'wx');
    try{
      const ledger=JSON.parse(readFileSync(ledgerPath,'utf8'));
      if(![ledger.limitUsd,ledger.priorEstimatedUsd,ledger.reservedUsd].every(v=>Number.isFinite(v)&&v>=0))throw Error('Invalid project budget ledger');
      if(ledger.priorEstimatedUsd+ledger.reservedUsd+reservation>Math.min(ledger.limitUsd,1.8))throw Error('Project photo demo budget exhausted; no request sent');
      const entry={id:randomUUID(),at:new Date().toISOString(),model:body.model,usd:reservation,reconciled:false} as any;
      ledger.reservedUsd+=reservation;(ledger.applicationReservations??=[]).push(entry);
      writeFileSync(ledgerPath,JSON.stringify(ledger,null,2)+'\n');
      const response=await upstream(url,{...init,body:wireBody,redirect:'error'});
      if(response.ok&&!audio){
        const result=await response.clone().json() as any;const u=result.usage;
        if(u&&Number.isInteger(u.input_tokens)&&Number.isInteger(u.output_tokens)&&u.input_tokens>=0&&u.output_tokens>=0){
          const cost=(u.input_tokens*price.input+u.output_tokens*price.output)/1e6;
          if(u.input_tokens>inputBound||u.output_tokens>1200||cost>reservation)throw Error('Provider usage exceeded conservative request bound; reservation retained');
          ledger.reservedUsd=Math.max(0,ledger.reservedUsd-reservation);ledger.priorEstimatedUsd+=cost;
          Object.assign(entry,{reconciled:true,actualEstimatedUsd:cost,responseId:result.id,usage:u});
          writeFileSync(ledgerPath,JSON.stringify(ledger,null,2)+'\n');
        }
      }
      return response;
    }finally{closeSync(lock);unlinkSync(lockPath);}
  };
}
export function liveClient(){return new OpenAI({baseURL:'https://api.openai.com/v1',maxRetries:0,timeout:60000,fetch:budgetedFetch(process.env.NODE_ENV==='test'&&process.env.SITEFIX_TEST_BUDGET_FILE?process.env.SITEFIX_TEST_BUDGET_FILE:undefined)});}
