// Bounded integration rehearsal; generated speech is synthetic, not human mic QA.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
process.env.SITEFIX_STATE_DIR='.runtime/integrated-rehearsal';process.env.SITEFIX_MODE='live';process.env.SITEFIX_SMALL_MODEL='gpt-5.4-mini';process.env.SITEFIX_DIAGNOSIS_MODEL='gpt-5.4-mini';process.env.SITEFIX_STT_MODEL='whisper-1';process.env.SITEFIX_TTS_MODEL='tts-1';process.env.SITEFIX_SUPERVISOR_WEBHOOK_URL='';process.env.SITEFIX_PRICES_JSON=JSON.stringify({'gpt-5.4-mini':{input:.75,output:4.5,cached:.075}});
const {app}=await import('../dist/src/server.js');const {liveClient}=await import('../dist/src/liveBudget.js');
const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
const base=`http://127.0.0.1:${server.address().port}`,headers={'content-type':'application/json','x-sitefix-client':'local-ui'};
const post=async(route,data)=>{const response=await fetch(base+route,{method:'POST',headers,body:JSON.stringify(data)});const value=await response.json();if(!response.ok)throw Error(value.error);return value;};
const reports=[],file=`evals/live/integrated_demo_${Date.now()}.json`;
const save=()=>writeFileSync(file,JSON.stringify({at:new Date().toISOString(),scope:'Synthetic labelled diagrams + TTS-generated audio through real STT/vision/agents/TTS; not human microphone or visual field accuracy',reports},null,2));
try{
 mkdirSync('.runtime/audio-rehearsal',{recursive:true});
 const audio=await liveClient().audio.speech.create({model:'tts-1',voice:'alloy',input:'Router at site 2231 shows a red L O S light. Please find the next safe step.',response_format:'mp3'});
 writeFileSync('.runtime/audio-rehearsal/input.mp3',Buffer.from(await audio.arrayBuffer()));
 const result=spawnSync('ffmpeg',['-v','error','-y','-i','.runtime/audio-rehearsal/input.mp3','-ac','1','-ar','16000','-f','s16le','.runtime/audio-rehearsal/input.pcm'],{encoding:'utf8'});if(result.status!==0)throw Error('Trusted audio conversion failed');
 const pcm=readFileSync('.runtime/audio-rehearsal/input.pcm'),wav=Buffer.alloc(44+pcm.length);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVE',8);wav.write('fmt ',12);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(16000,24);wav.writeUInt32LE(32000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(pcm.length,40);pcm.copy(wav,44);
 const photo=model=>'data:image/png;base64,'+readFileSync(`data/demo/router-${model}.png`).toString('base64');
 const staged=await post('/api/photos/stage',{photo:photo('r100')});const started=performance.now();
 const response=await fetch(base+'/api/voice/intake',{method:'POST',headers:{'content-type':'audio/wav','x-sitefix-client':'local-ui','x-photo-token':staged.token,'x-site-id':'2231','x-device-model':'LW-R100','x-language':'en'},body:wav});
 const run=await response.json();reports.push({case:'supported-photo-voice',latencyMs:performance.now()-started,run});save();
 if(!response.ok||run.sopId!=='SOP-FIB-01'||run.escalated)throw Error('Supported photo/voice did not produce expected cited guidance; inspect saved evidence');
 const spoken=await fetch(base+`/api/runs/${run.id}/speech`,{method:'POST',headers,body:'{}'});const bytes=Buffer.from(await spoken.arrayBuffer());if(!spoken.ok||bytes.length<100)throw Error('Gated speech generation failed');reports.push({case:'gated-playback',audioBytes:bytes.length,contentType:spoken.headers.get('content-type')});save();
 for(const [name,image,text,expected] of [['near-miss','r200','Red LOS light.','SOP-FIB-02'],['hazard','r100','There are exposed wires.',null]]){
  const r=await post('/api/runs',{text,model:'LW-R100',siteId:'2231',language:'en',photo:photo(image)});reports.push({case:name,run:r});save();
  if(expected?r.sopId!==expected:!r.escalated||r.steps.length)throw Error('Near-miss/hazard expectation failed; evidence retained');
 }
 console.log(JSON.stringify({passed:true,file,cases:reports.map(r=>r.case)}));
}catch(e){save();console.log(JSON.stringify({passed:false,file,error:e.message}));process.exitCode=1;}
finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
