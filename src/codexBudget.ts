import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, openSync, closeSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './data.js';

export function boundedCodexBody(value:unknown){
  if(!value||typeof value!=='object')throw new Error('Invalid Codex request');
  const body={...(value as Record<string,any>)};
  if(body.model!=='gpt-5.4-mini'||body.previous_response_id||body.conversation)throw new Error('Unpriced model or hidden context');
  if(/input_image|input_audio/.test(JSON.stringify(body.input)))throw new Error('Text-only coding task');
  if((body.tools??[]).some((t:{type:string})=>!['function','custom','local_shell'].includes(t.type)))throw new Error('Unsupported hosted tool');
  body.max_output_tokens=1200;body.service_tier='default';body.store=false;
  const encoded=JSON.stringify(body);
  if(Buffer.byteLength(encoded)>44000)throw new Error('Codex context exceeds bounded request size');
  return encoded;
}

// Dedicated proxy owns the real API key; the coding subprocess receives a dummy key.
// Unknown/failed usage stays reserved. This is a per-run guard, not billing reconciliation.
export async function withCodexBudget<T>(task:(baseUrl:string)=>Promise<T>):Promise<T>{
  const key=process.env.OPENAI_API_KEY;
  if(!key)throw new Error('OpenAI API credential required');
  const ledgerPath=path.join(ROOT,'evals/live/budget.json');
  const lockDir=path.join(ROOT,'.runtime');mkdirSync(lockDir,{recursive:true});
  const lockPath=path.join(ROOT,'evals/live/.application-budget.lock');
  const lock=openSync(lockPath,'wx');
  let forwarded=0;
  const server=createServer(async(req,res)=>{
    try{
      if(req.method!=='POST'||req.url!=='/v1/responses')throw new Error('Unsupported coding API route');
      const chunks:Buffer[]=[];let size=0;
      for await(const chunk of req){size+=chunk.length;if(size>44000)throw new Error('Coding request too large');chunks.push(chunk);}
      const encoded=boundedCodexBody(JSON.parse(Buffer.concat(chunks).toString()));
      if(forwarded>=4)throw new Error('Coding request limit reached');
      const ledger=JSON.parse(readFileSync(ledgerPath,'utf8'));
      if(!Number.isFinite(ledger.priorEstimatedUsd)||!Number.isFinite(ledger.reservedUsd)||ledger.priorEstimatedUsd<0||ledger.reservedUsd<0||!Number.isFinite(ledger.limitUsd))throw new Error('Invalid budget ledger');
      if(ledger.priorEstimatedUsd+ledger.reservedUsd+0.04>Math.min(ledger.limitUsd,1.8))throw new Error('Project coding budget exhausted');
      ledger.reservedUsd+=0.04;(ledger.codexReservations??=[]).push({at:new Date().toISOString(),usd:0.04,source:'application proxy'});
      writeFileSync(ledgerPath,JSON.stringify(ledger,null,2));forwarded++;
      const upstream=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:encoded,redirect:'error',signal:AbortSignal.timeout(45000)});
      res.writeHead(upstream.status,{'Content-Type':upstream.headers.get('content-type')??'application/json'});
      if(upstream.body)for await(const chunk of upstream.body)res.write(chunk);
      res.end();
    }catch{if(!res.headersSent)res.writeHead(400,{'Content-Type':'application/json'});res.end(JSON.stringify({error:{message:'Coding request blocked by host budget or tool policy',type:'budget_guard'}}));}
  });
  try{
    await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
    const address=server.address();if(!address||typeof address==='string')throw new Error('Coding proxy failed to bind');
    return await task(`http://127.0.0.1:${address.port}/v1`);
  }finally{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));closeSync(lock);unlinkSync(lockPath);}
}
