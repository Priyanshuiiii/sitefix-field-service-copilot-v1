process.env.SITEFIX_PRICES_JSON=JSON.stringify({'gpt-5.4-mini':{input:0.75,output:4.5,cached:0.075}});
// A separate live photo workspace; the ordinary npm start default stays demo.
process.env.SITEFIX_MODE='live';
process.env.SITEFIX_SMALL_MODEL='gpt-5.4-mini';
process.env.SITEFIX_DIAGNOSIS_MODEL='gpt-5.4-mini';
process.env.SITEFIX_STATE_DIR='.runtime/photo-demo';
process.env.PORT='3001';
process.env.SITEFIX_STT_MODEL='whisper-1';process.env.SITEFIX_TTS_MODEL='tts-1';
const {app}=await import('../dist/src/server.js');
app.listen(3001,'127.0.0.1',()=>console.log('Bounded LIVE photo demo: http://127.0.0.1:3001 (bounded live photo + voice)'));
