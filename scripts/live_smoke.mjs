// Bounded text-only live integration check. Credentials stay in process memory.
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
const nativeFetch = globalThis.fetch;
let requests = 0;
mkdirSync('evals/live', {recursive:true});
const ledgerPath='evals/live/budget.json';
const ledger=existsSync(ledgerPath)?JSON.parse(readFileSync(ledgerPath,'utf8')):{limitUsd:0.75,priorEstimatedUsd:0.009834,reservedUsd:0,requests:0};

globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
  if (url.origin !== 'https://api.openai.com' || url.pathname !== '/v1/responses') throw new Error('Smoke test blocked unexpected network destination');
  if (typeof init.body !== 'string') throw new Error('Smoke test requires inspectable JSON body');
  const body = JSON.parse(init.body);
  if (!['gpt-5.4', 'gpt-5.4-mini'].includes(body.model)) throw new Error('Unpriced model blocked');
  body.max_output_tokens = 1200;
  body.service_tier = 'default';
  const encoded = JSON.stringify(body);
  if (Buffer.byteLength(encoded) > 16000 || requests >= 8) throw new Error('Smoke request budget exhausted');
  // At most 8 calls, <=16k input bytes and 1200 output tokens each.
  // Conservative uncached standard text-price bound: $0.464 before tax.
  const reservation=0.064;
  if(ledger.priorEstimatedUsd+ledger.reservedUsd+reservation>Math.min(ledger.limitUsd,0.75))throw new Error('Cumulative smoke budget exhausted');
  ledger.reservedUsd+=reservation;ledger.requests++;
  writeFileSync(ledgerPath,JSON.stringify(ledger,null,2));
  requests++;
  const response=await nativeFetch(input, { ...init, body: encoded });
  const payload=await response.clone().json().catch(()=>null);
  if(payload?.usage && payload.status==='completed'){
    const rate=body.model==='gpt-5.4'?{input:2.5,output:15}:{input:0.75,output:4.5};
    const actual=(payload.usage.input_tokens*rate.input+payload.usage.output_tokens*rate.output)/1e6;
    ledger.reservedUsd=Math.max(0,ledger.reservedUsd-reservation);
    ledger.priorEstimatedUsd+=actual;
    writeFileSync(ledgerPath,JSON.stringify(ledger,null,2));
  }
  return response;
};
process.env.SITEFIX_PRICES_JSON = JSON.stringify({
  'gpt-5.4': { input: 2.5, output: 15, cached: 0.25 },
  'gpt-5.4-mini': { input: 0.75, output: 4.5, cached: 0.075 },
});
process.env.SITEFIX_EXPORT_TRACES = '0';
const { Harness } = await import('../dist/src/harness.js');
const { Store } = await import('../dist/src/store.js');
const h = new Harness(new Store(), 'live', true, '');
const started = performance.now();
const wifi = process.argv.includes('--wifi');
const hindi = process.argv.includes('--hindi');
const single=process.argv.includes('--single');
const run = await h.start({ text: hindi ? '\u0930\u093e\u0909\u091f\u0930 \u092a\u0930 \u0932\u093e\u0932 LOS \u0939\u0948' : wifi ? 'WiFi disconnects' : 'Red LOS light with bent fibre cable', model: 'LW-R100', siteId: '2231', language: hindi ? 'hi' : 'en' }, single?'single':'multi');
let followupPassed=null;
if(process.argv.includes('--followup') && run.phase==='ready'){
  const next=await h.followup(run.id,'Done, next step');
  followupPassed=next.currentStep===1 && next.sopId===run.sopId;
}
const final=h.getRun(run.id);
const evidence = {
  generatedAt: new Date().toISOString(), scope: 'One text-only multi-agent smoke test; not the full evaluation suite',
  requests, latencyMs: performance.now() - started,
  phase: run.phase, diagnosis: run.diagnosis, sopId: run.sopId,
  passed: !run.error && run.sopId === (hindi ? 'SOP-HI-01' : wifi ? 'SOP-RTR-04' : 'SOP-FIB-01') && !run.escalated && run.steps.length > 0,
  language:run.input.language, citation:run.steps[0]?.citation??null,
  failed: Boolean(run.error),
  intake: run.events.filter(e=>e.type==='intake_classified').map(e=>e.detail),
  stopReason: run.reason??null,
  architecture:single?'single':'multi', followupPassed,
  usage: final.usage, estimatedCostUsd: final.usage.reduce((sum, u) => sum + (u.costUsd ?? 0), 0),
  costCaveat: 'Reported completed stages only; failed requests may have billable usage. Reconcile billing separately.',
  requestCeiling: 8, maxOutputTokensPerRequest: 1200, maxRequestBytes: 16000,
};
mkdirSync('evals/live', { recursive: true });
const label=(hindi?'hindi':wifi?'wifi':'fibre')+(single?'_single':'_multi')+(followupPassed!==null?'_followup':'');
writeFileSync(`evals/live/smoke_${label}_${Date.now()}.json`, JSON.stringify(evidence, null, 2));
console.log(JSON.stringify(evidence, null, 2));
if (run.error) console.log('Failure category:', /401|authentication|api.key/i.test(run.error) ? 'authentication' : /429|quota/i.test(run.error) ? 'quota/rate limit' : /connection|fetch|network/i.test(run.error) ? 'network' : 'integration or output validation');
process.exitCode = evidence.passed ? 0 : 1;
