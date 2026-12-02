import {writeFileSync} from 'node:fs';
import {draftConfig} from '../dist/src/codex.js';
process.env.SITEFIX_ENABLE_CODEX='1';
const evidence={at:new Date().toISOString(),scope:'Actual application draftConfig live Codex task with host proxy and validation',passed:false};
try{const result=await draftConfig('LW-R100',6,'live');evidence.passed=result.hostValidated;evidence.result=result;}
catch(e){evidence.sdkUsage=e.sdkUsage??null;evidence.sdkSummary=String(e.sdkSummary??'').replaceAll(process.env.OPENAI_API_KEY??'__NO_KEY__','[redacted]').slice(0,1000);evidence.error=String(e.message).replaceAll(process.env.OPENAI_API_KEY??'__NO_KEY__','[redacted]').replace(/sk-[A-Za-z0-9_-]+/g,'[redacted]').slice(0,1200);}
writeFileSync(`evals/live/codex_application_${Date.now()}.json`,JSON.stringify(evidence,null,2));console.log(JSON.stringify(evidence,null,2));
