import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace(/init\(\)\.catch[^\n]+/,'');
function browser(mode){
 const elements=new Map(),listeners={},spoken=[],requests=[];let nextState;
 const el=()=>({value:'',innerHTML:'',textContent:'',disabled:false,scrollTop:0,scrollHeight:0,classList:{add(){},remove(){},toggle(){}},addEventListener(){},focus(){},insertAdjacentHTML(_where,s){this.innerHTML+=s;}});
 const get=key=>{if(!elements.has(key))elements.set(key,el());return elements.get(key);};
 const context=vm.createContext({document:{querySelector:get,querySelectorAll:()=>[],addEventListener:(event,fn)=>listeners[event]=fn},window:{speechSynthesis:{cancel(){}}},performance:{now:()=>1},setTimeout:()=>1,clearTimeout(){},fetch:async(url,options)=>{assert.ok(url.startsWith('/api/'));requests.push({url,body:JSON.parse(options.body)});return {ok:true,json:async()=>structuredClone(nextState)};}});
 vm.runInContext(source+`
bootstrap={mode:${JSON.stringify(mode)}};renderRun=()=>{document.querySelector('#conversation').innerHTML=run.responseText;};loadApprovals=async()=>{};playSpeech=async()=>{globalThis.recordSpeech({id:run.id,text:run.responseText});};globalThis.driver={submitText,setRun:r=>{run=r;},setSpeechFailure:()=>{playSpeech=async()=>{throw Error('Autoplay blocked');};}};`,context);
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
