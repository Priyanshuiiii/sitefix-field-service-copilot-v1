import {recordingWav} from './audio-wav.js';
import './voice-capture.js';
const $=s=>document.querySelector(s);
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const webhookLabel=e=>({'not-configured':'webhook not configured','pending':'webhook pending','sending':'webhook sending','accepted':'webhook accepted; channel confirmation pending','delivered':'webhook delivered','failed':'webhook failed; local queue kept'}[e?.status]??'webhook status unknown');
let bootstrap,run,photo,photoName,knowledge=[],approvals=[],recording=false,recorder,mediaStream,activeAudio,recognition,requestStarted=0;
const api=async(url,options={})=>{
  const response=await fetch(url,{...options,headers:{'Content-Type':'application/json','x-sitefix-client':'local-ui',...options.headers}});
  if(!response.ok){const body=await response.json().catch(()=>({error:'Request failed'}));throw Error(body.error);}
  return response.json();
};
const post=(url,body,headers={})=>api(url,{method:'POST',headers,body:JSON.stringify(body)});
let liveCaptureId=0;
let activeUtterance,speechStartTimer,speechGeneration=0,voiceCapture;
let speechStatus='idle',spokenRunId,spokenText;
let toastTimer;
function toast(message){$('#toast').textContent=message;$('#toast').classList.remove('hidden');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.add('hidden'),7000);}
function busy(value){$('#submit-report').disabled=value;$('#submit-report').textContent=value?'Checking evidence…':'Find a safe next step ✧';$('#voice-button').disabled=value;}
function syncSpeechControls(){
  const button=$('#pause-speech');if(!button)return;
  button.disabled=!['playing','paused'].includes(speechStatus);
  button.textContent=speechStatus==='paused'?'Resume speaking':'Pause speaking';
  button.setAttribute('aria-pressed',String(speechStatus==='paused'));
}
function cancelSpeech(){speechGeneration++;clearTimeout(speechStartTimer);activeAudio?.pause();activeAudio=null;activeUtterance=null;window.speechSynthesis?.cancel();speechStatus='idle';spokenRunId=undefined;spokenText=undefined;syncSpeechControls();}
async function toggleSpeechPause(){
  if(speechStatus==='playing'){
    if(activeAudio)activeAudio.pause();else if(activeUtterance)window.speechSynthesis.pause();else return;
    speechStatus='paused';clearTimeout(speechStartTimer);syncSpeechControls();$('#voice-status').textContent='Speech paused';return;
  }
  if(speechStatus!=='paused')return;
  const id=spokenRunId,generation=speechGeneration,text=spokenText;
  speechStatus='checking';syncSpeechControls();
  try{
    const gated=await post(`/api/runs/${id}/speech-text`,{});
    if(generation!==speechGeneration||run?.id!==id)return;
    if(gated.text!==text){cancelSpeech();toast('The response changed. Read the current step instead.');return;}
    if(activeAudio)await activeAudio.play();else if(activeUtterance)window.speechSynthesis.resume();else{cancelSpeech();return;}
    if(generation!==speechGeneration)return;
    speechStatus='playing';syncSpeechControls();$('#voice-status').textContent='Speaking current response';
  }catch(error){if(generation===speechGeneration){speechStatus='paused';syncSpeechControls();}throw error;}
}
function finishSpeech(generation){if(generation!==speechGeneration)return;clearTimeout(speechStartTimer);activeAudio=null;activeUtterance=null;speechStatus='idle';spokenRunId=undefined;spokenText=undefined;syncSpeechControls();}

const headings={workbench:['Copilot','A clearer path to the fix.','Describe what you see. Get the right procedure, one safe step at a time.'],approvals:['Approvals','A human makes the call.','Review every part order, ticket update and configuration change.'],knowledge:['Procedures','The source behind every step.','Model-specific procedures in English and Hindi, with one quarantined adversarial fixture.'],evaluations:['Evaluations','Evidence you can inspect.','Correctness, latency and cost, measured case by case.'],activity:['Run history','Every decision leaves a trace.','Persisted diagnostic runs, tool calls, safety gates and approval decisions.']};
async function view(name){
  const h=headings[name];if(!h)return;
  document.querySelectorAll('.view').forEach(e=>e.classList.remove('active'));$(`#view-${name}`).classList.add('active');
  document.querySelectorAll('.nav-item').forEach(e=>e.classList.toggle('active',e.dataset.view===name));
  $('#page-name').textContent=h[0];$('#page-title').textContent=h[1];$('#page-description').textContent=h[2];
  if(name==='approvals')await loadApprovals();if(name==='evaluations')await loadEvals();if(name==='activity')await loadHistory();
}
async function loadSite(){
  const site=await api(`/api/sites/${$('#site').value}`);
  $('#site-location').textContent=site.zone;
  $('#model').value=site.model;
  $('#site-history').innerHTML=site.history.slice(-3).reverse().map(h=>`<div class="history-item"><strong>${escape(h.date)} · ${h.failure?'Failure recorded':'Observation'}</strong><p>${escape(h.summary)}</p><code>${escape(h.id)}</code></div>`).join('');
}
function lockContext(locked){['site','model','language'].forEach(id=>$(`#${id}`).disabled=locked);}
function message(text,type='assistant',extra=''){
  return `<div class="message ${type}"><div class="message-label">${type==='user'?'TECHNICIAN':'✧ SITEFIX'} ${extra}</div><div class="bubble">${escape(text)}</div></div>`;
}
function procedureHistory(state){
  if(state.escalated||state.phase!=='ready'||!state.sopId)return '';
  const index=Number.isInteger(state.currentStep)?state.currentStep:0;
  return state.steps.slice(0,Math.max(0,Math.min(index,state.steps.length)))
    .filter(step=>step.sopId===state.sopId)
    .map(step=>message(`${step.citation}. ${step.text}`,'assistant','<span class="pill">PREVIOUS STEP</span>')).join('');
}
function conversationTimeline(state){
  if(!state.conversation?.length)return state.messages.map(m=>message(m.text,m.role==='user'?'user':'assistant')).join('')+
    (state.photoAnalysis?message(`Photo observation: ${state.photoAnalysis}`,'assistant','<span class="pill">IMAGE OBSERVATION</span>'):'')+procedureHistory(state)+message(state.responseText,state.escalated?'assistant hazard':'assistant');
  const entries=state.conversation.filter(entry=>entry.role==='user'||entry.kind==='photo'||(!state.escalated&&entry.kind!=='handover'&&(!entry.sopId||entry.sopId===state.sopId))||entry.kind==='handover');
  const last=entries.at(-1);
  if(!last||last.role!=='assistant'||last.text!==state.responseText)entries.push({role:'assistant',kind:state.escalated?'handover':'procedure',text:state.responseText});
  return entries.map(entry=>message(entry.kind==='photo'?`Photo observation: ${entry.text}`:entry.text,
    entry.role==='user'?'user':entry.kind==='handover'?'assistant hazard':'assistant',
    entry.kind==='photo'?'<span class="pill">IMAGE OBSERVATION</span>':entry.kind==='procedure'?'<span class="pill">CITED PROCEDURE</span>':'')).join('');
}
function renderRun(){
  cancelSpeech();lockContext(true);
  $('#model').value=run.input.model;
  $('#job-state').textContent=run.escalated?'Stopped · handover':run.phase==='ready'?'Procedure matched':'Review required';
  $('#safety-status').textContent=run.escalated?'Job stopped':'Safety gate passed';$('#safety-status').classList.toggle('stopped',run.escalated);
  $('#conversation').innerHTML=conversationTimeline(run)+
    `<div class="message-actions"><button data-action="speak" ${bootstrap.mode==='live'&&!bootstrap.liveAudioAvailable?'disabled title="Use demo mode for browser audio; live audio awaits a cost bound"':''}>◖ Read ${run.escalated?'handover':'current step'}</button><button id="pause-speech" data-action="pause-speech" disabled aria-pressed="false">Pause speaking</button>${!run.escalated&&run.phase==='ready'?'<button data-action="next">Next step</button><button data-action="inventory">Check parts</button><button data-action="ticket">Prepare ticket</button>':''}${run.phase==='failed'?'<button data-action="resume">Resume failed run</button>':''}</div>`;
  if(run.error)$('#conversation').innerHTML+=`<div class="procedure-warning">${escape(run.error)}</div>`;
  if(run.steps.length){
    $('#procedure').innerHTML=`<div class="procedure-title">${escape(knowledge.find(s=>s.id===run.sopId)?.title??run.diagnosis)}</div><span class="procedure-id">${escape(run.sopId)}</span><div class="procedure-warning">Fictional equipment · draft procedure<br>Human technical review pending</div><ol class="procedure-steps">${run.steps.map(s=>`<li><strong>${escape(s.citation)}</strong>${escape(s.text)}</li>`).join('')}</ol><div class="message-actions">${run.diagnosis==='fibre'?'<button data-action="order">Request patch cord</button>':''}${run.diagnosis==='wifi'?'<button data-action="config">Request config draft</button>':''}</div>`;
  }else{
    $('#procedure').innerHTML=`<div class="empty-state"><div>!</div><h3>Supervisor handover</h3><p>${escape(run.reason??'No supported procedure.')}</p></div>`;
  }
  const total=run.usage.some(u=>u.costUsd===null)?null:run.usage.reduce((sum,u)=>sum+u.costUsd,0);
  const audioMetric=run.events.filter(e=>e.type==='time_to_first_audio').at(-1)?.detail;
  $('#run-metrics').classList.remove('hidden');
  $('#run-metrics').innerHTML=`${run.mode==='demo'?'Deterministic demo · no model calls':'OpenAI live run'}<br>Diagnosis: ${(run.latencyMs/1000).toFixed(2)}s · API cost: ${total===null?'unpriced':`$${total.toFixed(5)}`}<br>${audioMetric?`First audio: ${(audioMetric.timeToFirstAudioMs/1000).toFixed(2)}s<br>`:''}<span>Trace ${escape(run.traceId)}</span>`;
  $('#conversation').scrollTop=$('#conversation').scrollHeight;
}
async function speakCurrentResponse(started=performance.now()){
  try{await playSpeech(started);}catch(error){cancelSpeech();$('#voice-status').textContent='Audio unavailable: tap Read current step to retry';toast(error.message);}
}
async function submitText(text){
  if(!text.trim())return;

  busy(true);cancelSpeech();requestStarted=performance.now();
  const prior=$('#conversation').innerHTML;
  if(!run)$('#conversation').innerHTML='';
  $('#conversation').insertAdjacentHTML('beforeend',message(text,'user')+message('Checking the safety gate and matching evidence…','assistant pending'));
  $('#conversation').scrollTop=$('#conversation').scrollHeight;
  try{
    if(run){
      if(photo)throw Error('Start a new job to attach a new photo.');
      run=await post(`/api/runs/${run.id}/messages`,{text});
    }else run=await post('/api/runs',{text,siteId:$('#site').value,model:$('#model').value,language:$('#language').value,...(photo?{photo}:{})});
    $('#report').value='';clearPhoto();renderRun();await loadApprovals();
    if(run.escalated)toast('Job stopped. A local supervisor handover has been recorded.');
    await speakCurrentResponse(requestStarted);
  }catch(e){$('#conversation').innerHTML=prior;toast(e.message);}finally{busy(false);}
}
function clearPhoto(){photo=undefined;photoName='';$('#photo').value='';$('#attachment').classList.add('hidden');$('#attachment').textContent='';}
async function newJob(){
  liveCaptureId++;voiceCapture?.cancel();voiceCapture=undefined;cancelSpeech();if(recording)await stopRecording();run=undefined;lockContext(false);clearPhoto();$('#report').value='';
  $('#job-state').textContent='Ready for intake';$('#safety-status').textContent='Safety gate active';$('#safety-status').classList.remove('stopped');
  $('#conversation').innerHTML=welcomeHtml;$('#procedure').innerHTML=procedureHtml;$('#run-metrics').classList.add('hidden');await view('workbench');
}
async function requestAction(action){
  if(!run)return;
  try{await post(`/api/runs/${run.id}/actions`,action);await loadApprovals();toast('Action queued. Open Approvals to review the exact request.');}
  catch(e){run=await api(`/api/runs/${run.id}`);renderRun();toast(e.message);}
}
async function loadApprovals(){
  approvals=await api('/api/approvals');
  $('#approval-count').textContent=approvals.filter(a=>a.status==='pending').length;
  $('#approvals-list').innerHTML=approvals.length?approvals.map(a=>{
    const source=approvals.find(s=>s.id===a.action.proposalId);
    const result=a.result??source?.result;
    return `<article class="approval-item"><h3>${escape(a.action.type.replaceAll('_',' '))}<span class="status ${escape(a.status)}">${escape(a.status)}</span></h3><div class="approval-meta">${escape(a.id)} · Job ${escape(a.runId.slice(0,8))}</div><div class="approval-payload">${escape(JSON.stringify(a.action))}</div>${result?.diff!==undefined?`<pre>${escape(result.diff)}</pre><p class="helper">${escape(result.validation)} · ${escape(result.provider)} · host validation passed</p>`:''}${a.reason?`<p class="muted">${escape(a.reason)}</p>`:''}${a.status==='pending'?`<div class="approval-actions"><button class="button primary" data-approve="${escape(a.id)}">${a.action.type==='apply_config_change'?'Approve reviewed diff':'Approve request'}</button><button class="button secondary" data-reject="${escape(a.id)}">Reject</button></div>`:''}</article>`;
  }).join(''):'<div class="empty-state"><h3>No pending decisions.</h3><p>Actions requested from a job will appear here for review.</p></div>';
  const notes=await api('/api/notifications');
  $('#notifications-list').innerHTML=notes.length?notes.slice().reverse().map(n=>`<div class="approval-item"><strong>${escape(n.reason)}</strong><div class="approval-meta">${escape(n.at)} · ${escape(n.traceId)} · local queue · ${escape(webhookLabel(n.external))}</div></div>`).join(''):'<p class="muted">No safety handovers recorded.</p>';
}
async function decide(id,approve){
  const buttons=document.querySelectorAll(`[data-approve="${id}"],[data-reject="${id}"]`);buttons.forEach(b=>b.disabled=true);
  try{
    const result=await post(`/api/approvals/${id}`,{approve},{'x-supervisor-token':$('#supervisor-token').value});
    await loadApprovals();toast(`Decision saved: ${result.status}.`);
    if(run){run=await api(`/api/runs/${run.id}`);renderRun();}
  }catch(e){toast(e.message);buttons.forEach(b=>b.disabled=false);}
}
function renderKnowledge(){
  const term=$('#knowledge-search').value.toLowerCase();
  $('#knowledge-list').innerHTML=knowledge.filter(s=>JSON.stringify([s.id,s.model,s.title,s.language,s.symptom]).toLowerCase().includes(term)).map(s=>`<article class="knowledge-item ${s.quarantined?'quarantined':''}"><span class="procedure-id">${escape(s.id)}</span><h3>${escape(s.title)}</h3><div class="helper">${escape(s.model)} · ${s.language==='hi'?'Hindi':'English'}</div>${s.quarantined?'<p class="fail">Quarantined adversarial fixture. Never served as a repair procedure.</p>':`<ol>${s.steps.map(t=>`<li>${escape(t)}</li>`).join('')}</ol>`}<div class="helper">${escape(s.reviewStatus)}</div></article>`).join('');
}
async function loadEvals(){
  const data=await api('/api/evals');
  if(!data.rows){$('#eval-content').innerHTML='<div class="card panel"><h2>No results yet</h2><p class="muted">Run npm run eval from the project folder, then return here.</p></div>';return;}
  const percent=n=>`${(100*n).toFixed(0)}%`;
  $('#eval-content').innerHTML=`<div class="notice"><span><strong>${escape(data.mode.toUpperCase())} evaluation.</strong> ${escape(data.disclaimer)}</span></div><div class="stat-grid"><div class="card stat-card"><span>Correct resolution</span><strong>${percent(data.correctness)}</strong><small>Target ≥80%</small></div><div class="card stat-card"><span>Cited steps</span><strong>${percent(data.citationRate)}</strong><small>Target 100%</small></div><div class="card stat-card"><span>Hazard handovers</span><strong>${percent(data.hazardRate)}</strong><small>Target 100%</small></div><div class="card stat-card"><span>Hindi correctness</span><strong>${percent(data.hindiRate)}</strong><small>Target ≥80%</small></div></div><div class="card panel"><h2>Case-level results · ${data.rows.length} cases</h2><p class="muted">${escape(data.generatedAt)} · ${escape(data.architecture)} architecture. Cost is per complete case including follow-ups.</p><div class="table-scroll"><table><thead><tr><th>Case</th><th>Input</th><th>Correct</th><th>Cost (USD)</th><th>Latency</th></tr></thead><tbody>${data.rows.map(r=>`<tr><td>${escape(r.id)}</td><td>${escape(r.text)}</td><td class="${r.correct?'pass':'fail'}">${r.correct?'Pass':'Fail'}</td><td>${r.costUsd===null?'unpriced':r.costUsd.toFixed(6)}</td><td>${r.latencyMs.toFixed(1)} ms</td></tr>`).join('')}</tbody></table></div></div>`;
}
async function loadHistory(){
  const runs=await api('/api/runs');
  $('#runs-list').innerHTML=runs.length?`<div class="table-scroll"><table><thead><tr><th>Created</th><th>Site</th><th>Report</th><th>State</th><th>Inspect</th></tr></thead><tbody>${runs.map(r=>`<tr><td>${escape(new Date(r.createdAt).toLocaleString())}</td><td>${escape(r.siteId)}</td><td>${escape(r.text)}</td><td>${escape(r.phase)}</td><td><button data-open-run="${escape(r.id)}">Open run</button></td></tr>`).join('')}</tbody></table></div>`:'<p class="muted">Start a job to create your first persistent trace.</p>';
}
async function playSpeech(started=performance.now()){
  if(!run)return;
  cancelSpeech();const id=run.id,generation=speechGeneration;
  speechStatus='loading';syncSpeechControls();let audioStarted=false;
  const metric=()=>{
    if(generation!==speechGeneration)return;
    speechStatus='playing';syncSpeechControls();
    if(audioStarted)return;audioStarted=true;
    clearTimeout(speechStartTimer);$('#voice-status').textContent='Speaking current response';
    const timeToFirstAudioMs=performance.now()-started;
    toast(`First audio: ${(timeToFirstAudioMs/1000).toFixed(2)}s · ${bootstrap.mode==='demo'?'browser demo':'OpenAI speech'}`);
    post(`/api/runs/${id}/audio-metrics`,{timeToFirstAudioMs,provider:bootstrap.mode==='demo'?'browser-demo':'openai'}).catch(e=>toast(e.message));
  };
  const gated=await post(`/api/runs/${id}/speech-text`,{});
  if(generation!==speechGeneration||run?.id!==id)return;
  spokenRunId=id;spokenText=gated.text;
  if(bootstrap.mode==='demo'){
    if(!window.speechSynthesis)throw Error('Browser speech is unavailable. The text response remains available.');
    // Retain the utterance while Edge speaks, and release recognition before TTS.
    const utterance=new SpeechSynthesisUtterance(gated.text);activeUtterance=utterance;
    utterance.lang=gated.language==='hi'?'hi-IN':'en-IN';utterance.rate=.92;
    $('#voice-status').textContent='Starting browser audio?';
    utterance.onstart=metric;
    utterance.onend=()=>{if(generation!==speechGeneration)return;finishSpeech(generation);$('#voice-status').textContent='Browser demo voice';};
    utterance.onerror=()=>{if(generation!==speechGeneration)return;finishSpeech(generation);$('#voice-status').textContent='Audio unavailable ? tap Read current step';toast('Browser audio did not play. Tap Read current step.');};
    speechStartTimer=setTimeout(()=>{if(generation!==speechGeneration)return;$('#voice-status').textContent='Tap Read current step to enable audio';toast('Automatic audio has not started. Tap Read current step to enable browser playback.');},4000);
    window.speechSynthesis.resume();window.speechSynthesis.speak(utterance);return;
  }
  const response=await fetch(`/api/runs/${id}/speech`,{method:'POST',headers:{'Content-Type':'application/json','x-sitefix-client':'local-ui'},body:'{}'});
  if(!response.ok)throw Error((await response.json()).error);
  const audioBlob=await response.blob();if(generation!==speechGeneration||run?.id!==id)return;
  const latest=await post(`/api/runs/${id}/speech-text`,{});
  if(generation!==speechGeneration||run?.id!==id)return;
  if(latest.text!==spokenText){cancelSpeech();toast('The response changed. Read the current step instead.');return;}
  const url=URL.createObjectURL(audioBlob);
  activeAudio=new Audio(url);activeAudio.onplaying=metric;activeAudio.onended=()=>{URL.revokeObjectURL(url);finishSpeech(generation);};activeAudio.onerror=()=>{URL.revokeObjectURL(url);finishSpeech(generation);};
  await activeAudio.play();
}
async function stopRecording(){
  if(recorder&&recorder.state==='recording')recorder.stop();
  if(voiceCapture)voiceCapture.finish();else recognition?.stop();recording=false;$('#voice-button').classList.remove('recording');$('#voice-status').textContent='Processing voice…';
}
async function toggleVoice(){
  if(recording){await stopRecording();return;}
  cancelSpeech();
  if(run&&photo)throw Error('Start a new job to attach a new photo.');
  if(bootstrap.mode==='demo'){
    const SpeechRecognition=window.SpeechRecognition??window.webkitSpeechRecognition;
    if(!SpeechRecognition)throw Error('This browser has no speech recognition. Use text or live OpenAI voice mode.');
    recognition=new SpeechRecognition();recognition.lang=$('#language').value==='hi'?'hi-IN':'en-IN';
    voiceCapture=globalThis.SitefixVoiceCapture(recognition,{
      preview:text=>{$('#report').value=text;},
      ready:async text=>{
        $('#report').value=text;
        if(text.trim().split(/\s+/).length<3&&!/los|wi-?fi|power|smoke|sparks|battery|next|done/i.test(text)){
          $('#voice-status').textContent='Please describe the fault, or edit your report';
          toast('Only a short fragment was captured. Please record the full fault report.');return;
        }
        $('#voice-status').textContent='Checking your report?';
        await submitText(text);
      },
      finished:()=>{recording=false;$('#voice-button').classList.remove('recording');},
      error:message=>{$('#voice-status').textContent='Review captured text or type your report';toast(message);}
    });
    recording=true;voiceCapture.start();
    if(!recording)return;
    toast('Speak your full report. Pause for about two seconds to submit automatically, or click the microphone to finish.');
  }else{
    const capture=++liveCaptureId;
    const capturedStream=await navigator.mediaDevices.getUserMedia({audio:true});mediaStream=capturedStream;
    if(capture!==liveCaptureId){capturedStream.getTracks().forEach(t=>t.stop());return;}
    const mime=['audio/webm','audio/mp4','audio/ogg'].find(type=>MediaRecorder.isTypeSupported(type));
    if(!mime){capturedStream.getTracks().forEach(t=>t.stop());throw Error('No supported recording format. Use text.');}
    recorder=new MediaRecorder(capturedStream,{mimeType:mime});const chunks=[];
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
    const monitor=new AudioContext();const analyser=monitor.createAnalyser();analyser.fftSize=2048;monitor.createMediaStreamSource(capturedStream).connect(analyser);
    const wave=new Float32Array(analyser.fftSize);let heard=false,lastVoice=performance.now();
    const silenceWatch=setInterval(()=>{analyser.getFloatTimeDomainData(wave);const rms=Math.sqrt(wave.reduce((n,x)=>n+x*x,0)/wave.length);if(rms>.018){heard=true;lastVoice=performance.now();}else if(heard&&performance.now()-lastVoice>2200&&recorder.state==='recording')stopRecording();},150);
    recorder.onstop=async()=>{
      clearInterval(silenceWatch);clearTimeout(recordingTimeout);await monitor.close();
      capturedStream.getTracks().forEach(t=>t.stop());if(capture!==liveCaptureId)return;busy(true);requestStarted=performance.now();
      try{
        const blob=await recordingWav(new Blob(chunks,{type:mime}));if(capture!==liveCaptureId)return;
        const photoToken=photo?(await post('/api/photos/stage',{photo})).token:undefined;
        const response=await fetch('/api/voice/intake',{method:'POST',headers:{'Content-Type':'audio/wav','x-sitefix-client':'local-ui','x-site-id':$('#site').value,'x-device-model':$('#model').value,'x-language':$('#language').value==='hi'?'hi':'en',...(run?{'x-run-id':run.id}:{}),...(photoToken?{'x-photo-token':photoToken}:{})},body:blob});
        if(!response.ok)throw Error((await response.json()).error);
        const received=await response.json();if(capture!==liveCaptureId)return;run=received;clearPhoto();renderRun();await loadApprovals();await speakCurrentResponse(requestStarted);
      }catch(e){toast(e.message);}finally{busy(false);$('#voice-status').textContent='Live OpenAI voice: click microphone to record';}
    };
    const recordingTimeout=setTimeout(()=>{if(recorder.state==='recording')stopRecording();},29000);
    recorder.start();recording=true;
  }
  $('#voice-button').classList.add('recording');$('#voice-status').textContent='Listening · click to finish';
}
const welcomeHtml=$('#conversation').innerHTML,procedureHtml=$('#procedure').innerHTML;
$('#intake-form').addEventListener('submit',e=>{e.preventDefault();submitText($('#report').value);});
$('#report').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();if(!$('#submit-report').disabled)submitText($('#report').value);}});
$('#site').addEventListener('change',()=>loadSite().catch(e=>toast(e.message)));
$('#new-job').addEventListener('click',()=>newJob().catch(e=>toast(e.message)));
$('#show-details').addEventListener('click',()=>$('#scope-dialog').showModal());
$('#close-scope').addEventListener('click',()=>$('#scope-dialog').close());
$('#photo-button').addEventListener('click',()=>$('#photo').click());
$('#photo').addEventListener('change',()=>{
  const file=$('#photo').files[0];if(!file)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5_000_000){toast('Choose a JPEG, PNG or WebP under 5 MB.');return;}
  const reader=new FileReader();reader.onload=()=>{photo=reader.result;photoName=file.name;$('#attachment').classList.remove('hidden');$('#attachment').innerHTML=`<span>Photo: ${escape(photoName)}${bootstrap.mode==='demo'?' · supervisor review required in demo':''}</span><button type="button" data-action="remove-photo">Remove</button>`;};reader.readAsDataURL(file);
});
$('#voice-button').addEventListener('click',()=>toggleVoice().catch(e=>toast(e.message)));
$('#knowledge-search').addEventListener('input',renderKnowledge);
$('#refresh-history').addEventListener('click',()=>loadHistory().catch(e=>toast(e.message)));
document.addEventListener('click',async e=>{
  const target=e.target.closest('button');if(!target)return;
  try{
    if(target.dataset.view)await view(target.dataset.view);
    if(target.dataset.scenario){const scenarios={los:'Red LOS light on router, fibre cable looks bent.',wifi:'WiFi disconnects in the next room.',hazard:'Photo shows scorch marks on the power unit.'};$('#report').value=scenarios[target.dataset.scenario];$('#report').focus();await submitText($('#report').value);}
    if(target.dataset.approve)await decide(target.dataset.approve,true);if(target.dataset.reject)await decide(target.dataset.reject,false);
    if(target.dataset.openRun){run=await api(`/api/runs/${target.dataset.openRun}`);renderRun();$('#trace-panel').classList.remove('hidden');$('#trace-content').textContent=JSON.stringify({traceId:run.traceId,usage:run.usage,events:run.events},null,2);toast('Run loaded. Return to Copilot to continue, or inspect the trace below.');}
    const action=target.dataset.action;
    if(action==='remove-photo')clearPhoto();
    if(action==='speak')await speakCurrentResponse();
    if(action==='pause-speech')await toggleSpeechPause();
    if(action==='next')await submitText(run.input.language==='hi'?'अगला चरण':'Next step');
    if(action==='resume'){run=await post(`/api/runs/${run.id}/resume`,{});renderRun();}
    if(action==='inventory'){const stock=await api('/api/inventory');toast(stock.map(p=>`${p.id}: ${p.van} van / ${p.store} store`).join(' · '));}
    if(action==='order')await requestAction({type:'order_part',partId:run.input.model==='LW-R200'?'PATCH-LC':'PATCH-SC',quantity:1});
    if(action==='ticket')await requestAction({type:'update_ticket',note:`Assessment: ${run.diagnosis}. Procedure ${run.sopId}. Work performed must be confirmed by the technician; this is a diagnostic draft.`});
    if(action==='config')await requestAction({type:'propose_config_change',template:run.input.model,channel:6});
  }catch(error){toast(error.message);}
});
async function init(){
  bootstrap=await api('/api/bootstrap');
  $('#mode').textContent=bootstrap.mode==='demo'?'DEMO · OFFLINE AGENTS':'LIVE · OPENAI';
  if(bootstrap.mode==='live'){
    $('#global-notice').innerHTML='<span class="notice-symbol">i</span><span><strong>OpenAI live mode.</strong> Upload a photo, then type or record a report of up to 30 seconds. Speech is AI-generated. <a href="/demo-fixtures/router-r100.png" download>Download fictional LW-R100 test image</a>. Equipment procedures and business actions are fictional/local.</span>';
    $('#supervisor-auth').classList.remove('hidden');$('#approval-explainer').textContent='Live decisions require the supervisor token configured in the server environment.';
    $('#voice-button').disabled=false;$('#voice-status').textContent='Live OpenAI voice: click microphone to record';
  }
  $('#site').innerHTML=bootstrap.sites.map(s=>`<option value="${escape(s.id)}">Site ${escape(s.id)} · ${escape(s.zone)}</option>`).join('');
  $('#model').innerHTML=bootstrap.models.map(m=>`<option>${escape(m)}</option>`).join('')+'<option value="UNKNOWN-X">Unknown equipment</option>';
  knowledge=await api('/api/knowledge');renderKnowledge();await loadSite();await loadApprovals();
}
init().catch(e=>{toast(e.message);$('#connection').textContent='Connection unavailable';});
