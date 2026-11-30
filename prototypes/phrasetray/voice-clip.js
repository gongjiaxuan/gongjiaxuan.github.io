'use strict';
// Microphone access and playback start only after an explicit user action.
const voiceClip = (() => {
  let epoch=0, stream=null, recorder=null, timer=0, pending='', busy=false;
  function updatePlayback(el,clip) {
    el.pause();
    el.hidden=!clip;
    if(clip) el.src=clip;
    else { el.removeAttribute('src'); el.load(); }
  }
  function paint() {
    $('caption-save').disabled=busy;
    $('discard-voice').hidden=busy || !pending;
    updatePlayback($('clip-preview'),busy ? '' : pending);
    $('record-voice').textContent=recorder?.state==='recording'?'Stop recording':(pending?'Record again':'Record');
  }
  function stopTracks() {
    clearTimeout(timer);
    stream?.getTracks().forEach(track=>track.stop());
    stream=null;
  }
  function close() {
    epoch++;
    if(recorder?.state==='recording')recorder.stop();
    recorder=null;
    stopTracks();
    pending='';
    busy=false;
    updatePlayback($('clip-preview'),'');
    $('caption-save').disabled=false;
  }
  function open(existing) {
    close();
    pending=existing || '';
    $('voice-editor').open=false;
    $('clip-status').textContent='';
    $('record-voice').disabled=!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder;
    if($('record-voice').disabled)$('clip-status').textContent='Recording is unavailable in this browser.';
    paint();
  }
  function finish(message) {
    recorder=null;
    busy=false;
    stopTracks();
    $('record-voice').disabled=false;
    $('clip-status').textContent=message;
    paint();
  }
  async function record() {
    if(recorder?.state==='recording') {
      $('record-voice').disabled=true;
      recorder.stop();
      return;
    }
    if(busy)return;
    busy=true;
    const ticket=epoch;
    $('record-voice').disabled=true;
    paint();
    $('clip-status').textContent='Waiting for microphone…';
    try {
      const device=await navigator.mediaDevices.getUserMedia({audio:true});
      if(ticket!==epoch){device.getTracks().forEach(track=>track.stop());return;}
      stream=device;
      const mime=['audio/webm;codecs=opus','audio/mp4'].find(type=>MediaRecorder.isTypeSupported(type));
      const take=new MediaRecorder(device,{audioBitsPerSecond:32000,...(mime?{mimeType:mime}:{})});
      recorder=take;
      const chunks=[];
      take.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      take.onerror=()=>{if(ticket===epoch){epoch++;finish('Recording failed. Your previous take is still available.');}};
      take.onstop=()=>{
        if(ticket!==epoch)return;
        stopTracks();
        const blob=new Blob(chunks,{type:take.mimeType});
        if(!blob.size || blob.size>500000){finish('Try a shorter recording.');return;}
        const reader=new FileReader();
        reader.onload=()=>{if(ticket===epoch){pending=reader.result;finish('Recording ready.');}};
        reader.onerror=()=>{if(ticket===epoch)finish('This recording could not be read.');};
        reader.readAsDataURL(blob);
      };
      take.start();
      $('record-voice').disabled=false;
      $('clip-status').textContent='Recording…';
      paint();
      timer=setTimeout(()=>{if(take.state==='recording'){ $('record-voice').disabled=true;take.stop();}},20000);
    }catch{
      if(ticket===epoch)finish('Microphone unavailable. Check browser permission or keep your words.');
    }
  }
  function bind() {
    $('record-voice').onclick=record;
    $('discard-voice').onclick=()=>{pending='';paint();$('clip-status').textContent='Recording removed from this edit.';};
    $('caption-dialog').addEventListener('close',close);
    window.addEventListener('pagehide',close);
  }
  return {bind,open,playback:updatePlayback,value:()=>pending,busy:()=>busy};
})();
