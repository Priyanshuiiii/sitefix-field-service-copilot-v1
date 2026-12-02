import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace(/init\(\)\.catch[^\n]+/,'');
function browser(mode,realRender=false){
 const elements=new Map(),listeners={},spoken=[],requests=[];let nextState;
 const el=()=>({value:'',innerHTML:'',textContent:'',disabled:false,scrollTop:0,scrollHeight:0,classList:{add(){},remove(){},toggle(){}},addEventListener(){},focus(){},insertAdjacentHTML(_where,s){this.innerHTML+=s;}});
 const get=key=>{if(!elements.has(key))elements.set(key,el());return elements.get(key);};
 const context=vm.createContext({document:{querySelector:get,querySelectorAll:()=>[],addEventListener:(event,fn)=>listeners[event]=fn},window:{speechSynthesis:{cancel(){}}},performance:{now:()=>1},setTimeout:()=>1,clearTimeout(){},fetch:async(url,options)=>{assert.ok(url.startsWith('/api/'));requests.push({url,body:JSON.parse(options.body)});return {ok:true,json:async()=>structuredClone(nextState)};}});
 vm.runInContext(source+`
bootstrap={mode:${JSON.stringify(mode)},liveAudioAvailable:true};${realRender?'':"renderRun=()=>{document.querySelector('#conversation').innerHTML=run.responseText;};"}loadApprovals=async()=>{};playSpeech=async()=>{globalThis.recordSpeech({id:run.id,text:run.responseText});};globalThis.driver={submitText,newJob,setRun:r=>{run=r;},setSpeechFailure:()=>{playSpeech=async()=>{throw Error('Autoplay blocked');};}};`,context);
 context.recordSpeech=x=>spoken.push(x);
 return {elements,get,spoken,requests,driver:context.driver,respond:r=>nextState=r,click:async dataset=>listeners.click({target:{closest:()=>({dataset})}})};
}
for(const mode of ['demo','live'])test(`${mode}: suggestion and next step automatically read the new gated response`,async()=>{
 const b=browser(mode);b.respond({id:'job',responseText:'SOP-FIB-01, step 1',escalated:false,input:{language:'en'}});
 await b.click({scenario:'los'});assert.equal(b.requests[0].url,'/api/runs');assert.match(b.requests[0].body.text,/LOS/);assert.equal(b.spoken.length,1);assert.match(b.spoken[0].text,/step 1/);
 b.respond({id:'job',responseText:'SOP-FIB-01, step 2',escalated:false,input:{language:'en'}});
 await b.click({action:'next'});assert.equal(b.requests[1].url,'/api/runs/job/messages');assert.equal(b.requests[1].body.text,'Next step');assert.equal(b.spoken.length,2);assert.match(b.spoken[1].text,/step 2/);
});
test('automatic output reads a hazard handover returned by the gate instead of a stale repair step',async()=>{
 const b=browser('demo');b.driver.setRun({id:'job',input:{language:'en'},responseText:'Old repair step'});b.respond({id:'job',input:{language:'en'},responseText:'Stop work. Supervisor handover.',escalated:true});
 await b.click({action:'next'});assert.match(b.spoken[0].text,/Stop work/);
});
test('blocked autoplay retains the successful response and offers manual retry',async()=>{
 const b=browser('live');b.driver.setSpeechFailure();b.respond({id:'job',input:{language:'en'},responseText:'SOP-FIB-01, step 1',escalated:false});
 await b.driver.submitText('Red LOS light');assert.equal(b.get('#conversation').innerHTML,'SOP-FIB-01, step 1');assert.match(b.get('#voice-status').textContent,/Read current step/);
});

const steps=[{sopId:'SOP-FIB-01',step:1,citation:'SOP-FIB-01, step 1',text:'Confirm the model label.'},{sopId:'SOP-FIB-01',step:2,citation:'SOP-FIB-01, step 2',text:'Keep the enclosure closed.'}];
const state=(index=0)=>({id:'job',phase:'ready',input:{model:'LW-R100',language:'en'},steps,currentStep:index,sopId:'SOP-FIB-01',diagnosis:'fibre',responseText:index<2?steps[index].citation+'. '+steps[index].text:'The listed guidance is complete.',escalated:false,messages:[{role:'user',text:'Red LOS light'}],usage:[],events:[],latencyMs:1,traceId:'trace_fixture'});
for(const mode of ['demo','live'])test(`${mode}: real conversation rendering retains earlier steps, speaks only the current response and clears on hazard`,async()=>{
 const b=browser(mode,true);b.respond(state());await b.click({scenario:'los'});
 assert.match(b.get('#conversation').innerHTML,/Confirm the model label/);assert.equal(b.spoken.length,1);
 b.respond(state(1));await b.click({action:'next'});
 let html=b.get('#conversation').innerHTML;assert.match(html,/Confirm the model label/);assert.match(html,/Keep the enclosure closed/);assert.ok(html.indexOf('Confirm the model label')<html.indexOf('Keep the enclosure closed'));
 assert.equal(html.match(/SOP-FIB-01, step 1/g).length,1);assert.equal(html.match(/SOP-FIB-01, step 2/g).length,1);assert.equal(b.spoken.length,2);assert.match(b.spoken[1].text,/step 2/);assert.doesNotMatch(b.spoken[1].text,/step 1/);
 b.respond(state(2));await b.click({action:'next'});html=b.get('#conversation').innerHTML;assert.match(html,/Confirm the model label/);assert.match(html,/Keep the enclosure closed/);assert.match(b.spoken[2].text,/guidance is complete/);
 b.respond({...state(),phase:'stopped',escalated:true,steps:[],sopId:undefined,responseText:'Stop work. Supervisor handover.',reason:'Hazard'});await b.driver.submitText('Exposed wires');
 html=b.get('#conversation').innerHTML;assert.match(html,/Stop work/);assert.doesNotMatch(html,/Confirm the model label|Keep the enclosure closed/);assert.match(b.spoken[3].text,/Stop work/);
 await b.driver.newJob();b.respond({...state(),id:'new-job',sopId:'SOP-RTR-04',currentStep:0,steps:[{sopId:'SOP-RTR-04',step:1,citation:'SOP-RTR-04, step 1',text:'Check WiFi status.'}],responseText:'SOP-RTR-04, step 1. Check WiFi status.'});await b.click({scenario:'wifi'});
 assert.doesNotMatch(b.get('#conversation').innerHTML,/Confirm the model label|Keep the enclosure closed/);assert.equal(b.spoken.at(-1).id,'new-job');
});

for(const mode of ['demo','live'])test(`${mode}: persisted conversation displays each command immediately before its response`,async()=>{
 const b=browser(mode,true);const first=state();first.photoAnalysis='Labelled fictional router';first.conversation=[{role:'user',text:'Original fault report'},{role:'assistant',kind:'photo',text:first.photoAnalysis},{role:'assistant',kind:'procedure',sopId:first.sopId,text:first.responseText}];
 b.respond(first);await b.click({scenario:'los'});
 const next={...state(1),photoAnalysis:first.photoAnalysis,conversation:[...first.conversation,{role:'user',text:'Next step'},{role:'assistant',kind:'procedure',sopId:first.sopId,text:state(1).responseText}]};
 b.respond(next);await b.click({action:'next'});const html=b.get('#conversation').innerHTML;
 const positions=['Original fault report','Photo observation:','SOP-FIB-01, step 1','Next step','SOP-FIB-01, step 2'].map(text=>html.indexOf(text));
 assert.ok(positions.every(i=>i>=0));assert.deepEqual(positions,[...positions].sort((a,b)=>a-b));assert.equal(html.match(/SOP-FIB-01, step 1/g).length,1);assert.match(b.spoken.at(-1).text,/step 2/);
});
