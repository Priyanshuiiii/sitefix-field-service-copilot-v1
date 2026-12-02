// Collect all recognition segments; wait for silence rather than the first word.
globalThis.SitefixVoiceCapture = function(recognizer, callbacks, clock={setTimeout:(fn,ms)=>globalThis.setTimeout(fn,ms),clearTimeout:id=>globalThis.clearTimeout(id)}){
  let ended=false,cancelled=false,timer,silenceTimer,transcript='';
  const clearTimers=()=>{clock.clearTimeout(timer);clock.clearTimeout(silenceTimer);};
  const stop=()=>{if(!ended&&!cancelled)recognizer.stop();};
  const armSilence=()=>{
    clock.clearTimeout(silenceTimer);
    if(transcript.trim())silenceTimer=clock.setTimeout(stop,2200);
  };
  recognizer.continuous=true;recognizer.interimResults=true;
  recognizer.onspeechstart=()=>clock.clearTimeout(silenceTimer);
  recognizer.onspeechend=armSilence;
  recognizer.onresult=event=>{
    if(ended||cancelled)return;
    transcript=Array.from(event.results,result=>result[0].transcript.trim()).filter(Boolean).join(' ');
    callbacks.preview(transcript);armSilence();
  };
  const complete=()=>{
    if(ended||cancelled)return;ended=true;clearTimers();callbacks.finished();
    if(transcript.trim())callbacks.ready(transcript.trim());
    else callbacks.error('No speech was captured. Try recording again or type your report.');
  };
  recognizer.onend=complete;
  recognizer.onerror=event=>{
    if(ended||cancelled)return;cancelled=true;clearTimers();callbacks.finished();
    callbacks.error(`Browser speech: ${event.error}. Review any captured text or type your report.`);
  };
  return {
    start(){try{recognizer.start();timer=clock.setTimeout(stop,60000);}catch(error){cancelled=true;clearTimers();try{recognizer.abort();}catch{}callbacks.finished();callbacks.error(error.message);}},
    finish:stop,
    cancel(){if(ended||cancelled)return;cancelled=true;clearTimers();recognizer.abort();callbacks.finished();}
  };
};
