// Canonical PCM allows the server to verify duration before a paid STT call.
export function pcmWav(samples){
  if(!samples.length||samples.length>480000)throw Error('Keep recordings under 30 seconds');
  const bytes=new ArrayBuffer(44+samples.length*2),v=new DataView(bytes);
  const tag=(at,s)=>{for(let i=0;i<s.length;i++)v.setUint8(at+i,s.charCodeAt(i));};
  tag(0,'RIFF');v.setUint32(4,bytes.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,16000,true);v.setUint32(28,32000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);tag(36,'data');v.setUint32(40,samples.length*2,true);
  for(let i=0;i<samples.length;i++){const x=Math.max(-1,Math.min(1,samples[i]));v.setInt16(44+i*2,x<0?x*32768:x*32767,true);}
  return new Blob([bytes],{type:'audio/wav'});
}
export async function recordingWav(blob){
  const ctx=new AudioContext();
  try{
    const decoded=await ctx.decodeAudioData(await blob.arrayBuffer());
    if(decoded.duration>30||decoded.duration<=0)throw Error('Keep recordings under 30 seconds');
    const out=new OfflineAudioContext(1,Math.ceil(decoded.duration*16000),16000);
    const source=out.createBufferSource();source.buffer=decoded;source.connect(out.destination);source.start();
    return pcmWav((await out.startRendering()).getChannelData(0));
  }finally{await ctx.close();}
}
