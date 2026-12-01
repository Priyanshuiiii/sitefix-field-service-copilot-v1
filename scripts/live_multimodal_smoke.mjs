import OpenAI,{toFile} from 'openai';
import {readFileSync,writeFileSync} from 'node:fs';
const ledgerPath='evals/live/budget.json';
function reserve(stage){const d=JSON.parse(readFileSync(ledgerPath));if(d.priorEstimatedUsd+d.reservedUsd+0.15>0.75)throw Error('Budget guard stopped '+stage);d.reservedUsd+=0.15;(d.multimodalReservations??=[]).push({stage,usd:0.15});writeFileSync(ledgerPath,JSON.stringify(d,null,2));}
const client=new OpenAI({maxRetries:0,timeout:30000});
const evidence={generatedAt:new Date().toISOString(),scope:'SDK connectivity checks using public reference image and synthetic speech; not browser or microphone QA',checks:{}};
try{
 reserve('vision');
 const image=readFileSync('data/photos/equipment-11.jpg');
 const r=await client.responses.create({model:'gpt-5.4-mini',store:false,max_output_tokens:512,reasoning:{effort:'low'},input:[{role:'user',content:[{type:'input_text',text:'Describe this reference equipment and read its visible manufacturer. Do not recommend repairs.'},{type:'input_image',image_url:'data:image/jpeg;base64,'+image.toString('base64'),detail:'low'}]}]});
 evidence.checks.vision={passed:/D.Link/i.test(r.output_text),description:r.output_text,usage:r.usage};
 reserve('tts');
 const speech=await client.audio.speech.create({model:'gpt-4o-mini-tts',voice:'coral',input:'The router WiFi disconnects.',response_format:'wav'});
 const wav=Buffer.from(await speech.arrayBuffer());
 writeFileSync('tmp/live-smoke.wav',wav);
 evidence.checks.tts={passed:wav.length>44,bytes:wav.length,synthetic:true};
 if(wav.length>1000000)throw Error('Audio fixture exceeds transcription limit');
 reserve('stt');
 const transcript=await client.audio.transcriptions.create({model:'gpt-4o-mini-transcribe',file:await toFile(wav,'synthetic.wav',{type:'audio/wav'}),language:'en'});
 evidence.checks.stt={passed:/wi[ -]?fi/i.test(transcript.text),text:transcript.text,usage:transcript.usage??null};
}catch(e){evidence.error={category:e.status?`HTTP ${e.status}`:e.name};}
finally{writeFileSync('evals/live/multimodal_smoke.json',JSON.stringify(evidence,null,2));console.log(JSON.stringify(evidence,null,2));}
