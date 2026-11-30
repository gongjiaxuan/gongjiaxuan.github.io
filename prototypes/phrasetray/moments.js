'use strict';

// Each cue contains only the words the author chose for the listener.
// Crops point into the story's existing image and never duplicate the photo.
let moments = [];
let activeMoment = 0;
let removedMoment = null;
let tellingMoments=[];
let listenerIndex = 0;
let firstShared=0, lastShared=0, returnPlace=null;
let showingWhole = false;
const revealedPictures=new Set();
const revealedWords=new Set();
let listenerVoice = null;
let cropCenter = {x: 0.5, y: 0.5};
let cropSource = 'photo';
let wordingRequest = 0;
let comparisonWords=null;

function cue(picture = '', region = null, text = '') {
  return {id: crypto.randomUUID(), picture, region, text};
}
function exampleMoments(data) {
  if (data.photo === 'photo-strip.webp') {
    const frame = (x,y,size) => ({x:x/1100,y:y/733,w:size/1100,h:size/733});
    return [
      cue('photo',frame(50,291,242),'Mum’s bus pass.'),
      cue('',null,'One flash. Mum stood up. Then the countdown started again.'),
      cue('photo',frame(579,245,226),'Both laughing.'),
      cue('photo',null,'Four little frames, still warm.'),
      cue('',null,'Mum kept the third photo in the clear pocket of her wallet.'),
      cue('',null,'“There’s plenty of room in the back.”')
    ];
  }
  if (data.photo === 'park.webp') {
    return [cue('photo',null,'Dad’s old photo'),cue('',null,'I left a space for my sister.'),cue('',null,'She sent a photo of her slippers. “Here are my feet for the empty side.”')];
  }
  if (data.photo === 'dumplings.webp') {
    return [cue('photo',null,'a dinner fork'),cue('',null,'Dad chose the one with fork marks.'),cue('',null,'“I thought your mum had started making them again.”')];
  }
  return [];
}
function showPanel(id) {
  if(id!=='help')$('preview-voice').pause();
  $('workspace').dataset.panel=id;
  if(id==='help')renderTellPreview();
  for(const button of document.querySelectorAll('.jump button')) {
    button.setAttribute('aria-pressed',String(button.getAttribute('aria-controls')===id));
  }
}
function restoreMoments(data) {
  // Import older drafts without silently adding prepared wording to them.
  moments = Array.isArray(data.moments) ? data.moments : [];
  activeMoment = 0;
  removedMoment = null;
  storyPairs.restore(data.relations);
  showPanel(moments.length?'story':'materials');
}
function pictureSource(kind) {
  if (kind === 'photo') return photo;
  if (kind === 'illustration') return illustration;
  return '';
}
function currentPicture() {
  return displayed === 'illustration' && illustration ? 'illustration' : 'photo';
}
function forgetPicture(kind) {
  // A crop from an old photo cannot refer to the replacement.
  moments = moments.flatMap(item => {
    if (item.picture !== kind) return [item];
    return item.text || item.voice ? [{...item,picture:'',region:null}] : [];
  });
  removedMoment = null;
  storyPairs.prune();
  activeMoment = Math.min(activeMoment,Math.max(0,moments.length-1));
}
function cueLabel(item) {
  return item.text || (!item.picture && item.voice ? 'Voice recording' : '') || (item.region ? 'Photo detail' : item.picture === 'illustration' ? 'Illustration' : 'Whole photo');
}
function cueImage(item, decorative = false, full = false) {
  const src = pictureSource(item.picture);
  if (!src) return null;
  const region = full ? null : item.region;
  const box = document.createElement('span');
  const img = document.createElement('img');
  box.className = region ? 'cue-image cropped' : 'cue-image';
  img.src = src;
  img.alt = decorative ? '' : region ? 'Selected photo detail' :
    item.picture === 'illustration' ? 'Selected illustration' : 'Selected photo';
  if (region) {
    img.style.width = (100 / region.w) + '%';
    img.style.left = (-100 * region.x / region.w) + '%';
    img.style.top = (-100 * region.y / region.h) + '%';
  }
  box.append(img);
  return box;
}
function paintCue(container, item, full = false, withWords = true) {
  container.replaceChildren();
  if (!item) return;
  const image = cueImage(item,false,full);
  if (image) container.append(image);
  if (item.text && withWords) {
    const line = document.createElement('p');
    line.dir = 'auto';
    line.textContent = item.text;
    container.append(line);
  }
}
function paintSourcePins() {
  const layer=$('source-pins');
  layer.replaceChildren();
  for(const [index,item] of moments.entries()) {
    if(!item.region || item.picture!==currentPicture())continue;
    const {x,y,w,h}=item.region;
    if(index===activeMoment) {
      const frame=document.createElement('span');
      frame.className='source-frame';
      Object.assign(frame.style,{left:x*100+'%',top:y*100+'%',width:w*100+'%',height:h*100+'%'});
      layer.append(frame);
    }
    const pin=button(String(index+1),()=>{
      activeMoment=index;
      renderMoments();
      $('source-pins').querySelector('[aria-pressed=true]')?.focus();
    },'source-pin');
    pin.style.left='clamp(0px, '+x*100+'%, calc(100% - 34px))';
    pin.style.top='clamp(0px, calc('+y*100+'% - 34px), calc(100% - 34px))';
    pin.setAttribute('aria-label','Select moment '+(index+1)+': '+cueLabel(item));
    pin.setAttribute('aria-pressed',String(index===activeMoment));
    layer.append(pin);
  }
}
function renderMoments() {
  paintSourcePins();
  const list = $('moment-list');
  list.replaceChildren();
  const partners=storyPairs.partners(moments[activeMoment]?.id);
  moments.forEach((item,index) => {
    const row = document.createElement('li');
    const select = button('',() => {
      activeMoment = index;
      renderMoments();
      if(matchMedia('(max-width:640px)').matches)$('inspect-heading').focus();
      else list.children[index].firstElementChild.focus();
    },'moment');
    select.setAttribute('aria-pressed',String(index===activeMoment));
    const number = document.createElement('span');
    number.className='sequence-number';
    number.textContent=String(index+1).padStart(2,'0');
    select.dataset.kind=item.picture?'picture':item.voice?'voice':'words';
    select.append(number);
    const image = cueImage(item,true);
    if (image) select.append(image);
    const label = document.createElement('span');
    label.dir='auto';
    label.textContent=cueLabel(item);
    if(partners.has(item.id)){
      const hint=document.createElement('span');
      hint.className='paired-label';
      hint.textContent='Paired with '+(activeMoment+1);
      label.append(hint);
    }
    select.append(label);
    if(item.voice) {
      const recorded=document.createElement('span');
      recorded.className='voice-indicator';
      recorded.textContent='🎙️';
      recorded.setAttribute('role','img');
      recorded.setAttribute('aria-label','Recorded voice');
      select.append(recorded);
    }
    row.append(select);
    list.append(row);
  });
  renderStudioSelection();
  $('sample-label').hidden=!example;
  storyPairs.render();
  const has = moments.length > 0;
  $('plan-empty').hidden=has;
  $('moment-tools').hidden=!has;
  $('move-up').disabled=activeMoment<=0;
  $('move-down').disabled=activeMoment>=moments.length-1;
  $('undo-drop').hidden=!removedMoment;
  $('use-picture').textContent='Add whole picture';
  $('mobile-preview').hidden=!has;
  $('share-start').disabled=!has;
  $('share-here').hidden=!has || activeMoment===0;
  $('preview-card').hidden=!has;
  const item=moments[activeMoment];
  const canHold=Boolean(item?.text && item?.picture);
  $('hold-control').hidden=!canHold;
  $('hold-words').checked=canHold && Boolean(item.holdWords);
  $('preview-reveal').hidden=!$('hold-words').checked;
  if(($('preview-voice').getAttribute('src') || '')!==(item?.voice || ''))voiceClip.playback($('preview-voice'),item?.voice);
  paintCue($('preview-content'),item,false,!$('hold-words').checked);
  $('preview-count').textContent=has ? 'Preview '+(activeMoment+1)+' of '+moments.length : '';
  $('share-start').textContent=activeMoment>0?'Tell from the start':'Start telling';
  renderTellPreview();
}
function planChange(message) {
  renderStory();
  changed();
  $('plan-status').textContent=message;
}
function appendMoment(item,focusRow=true) {
  moments.push(item);
  activeMoment=moments.length-1;
  planChange('Added to telling. Moment '+moments.length+'.');
  if(focusRow){showPanel('story');$('moment-list').lastElementChild.firstElementChild.focus();}
}
function moveMoment(offset) {
  const next = activeMoment + offset;
  if (next<0 || next>=moments.length) return;
  const item=moments.splice(activeMoment,1)[0];
  moments.splice(next,0,item);
  activeMoment=next;
  planChange('Moved to position '+(next+1)+'.');
  $('moment-list').children[next].firstElementChild.focus();
}
function regionAtCenter() {
  const img=$('crop-photo');
  const edge=Math.min(img.naturalWidth,img.naturalHeight)*Number($('crop-size').value)/100;
  const w=edge/img.naturalWidth, h=edge/img.naturalHeight;
  const x=Math.max(0,Math.min(1-w,cropCenter.x-w/2));
  const y=Math.max(0,Math.min(1-h,cropCenter.y-h/2));
  return {x,y,w,h};
}
function drawSelection() {
  if (!$('crop-photo').naturalWidth) return;
  const region=regionAtCenter();
  const {x,y,w,h}=region;
  $('crop-preview').replaceChildren(cueImage({picture:cropSource,region}));
  const columns=['left','centre','right'], rows=['top','middle','bottom'];
  $('crop-location').textContent=rows[Math.min(2,Math.floor((y+h/2)*3))]+' '+columns[Math.min(2,Math.floor((x+w/2)*3))];
  Object.assign($('crop-box').style,{left:x*100+'%',top:y*100+'%',width:w*100+'%',height:h*100+'%'});
}
function openCrop(at) {
  cropSource=currentPicture();
  const img=$('crop-photo');
  cropCenter=Number.isFinite(at?.x)?at:{x:0.5,y:0.5};
  $('crop-size').value='48';
  $('crop-use').disabled=true;
  $('crop-box').hidden=true;
  const ready=()=>{
    drawSelection();
    $('crop-box').hidden=false;
    $('crop-use').disabled=false;
  };
  img.onload=ready;
  img.src=pictureSource(cropSource);
  $('crop-dialog').showModal();
  if(img.complete && img.naturalWidth) ready();
  $('crop-surface').focus();
}
function stopListenerVoice() {
  if(listenerVoice) {
    listenerVoice.onend=null;
    listenerVoice.onerror=null;
    listenerVoice=null;
    window.speechSynthesis?.cancel();
  }
  $('share-speak').textContent='Read aloud';
}
function enablePointing() {
  $('clear-point').hidden=true;
  const image=$('shared-content').querySelector('.cue-image');
  if(!image)return;
  const pointer=document.createElement('span');
  pointer.className='live-pointer';
  pointer.hidden=true;
  pointer.setAttribute('aria-hidden','true');
  image.append(pointer);
  image.tabIndex=0;
  image.setAttribute('role','button');
  image.setAttribute('aria-label','Point to a detail. Tap, or use the arrow keys.');
  let x=.5,y=.5;
  function mark() {
    x=Math.min(.99,Math.max(.01,x));
    y=Math.min(.99,Math.max(.01,y));
    pointer.style.left=x*100+'%';
    pointer.style.top=y*100+'%';
    pointer.hidden=false;
    $('clear-point').hidden=false;
  }
  image.onclick=event=>{
    const rect=image.getBoundingClientRect();
    x=(event.clientX-rect.left)/rect.width;
    y=(event.clientY-rect.top)/rect.height;
    mark();
  };
  image.onkeydown=event=>{
    const delta={ArrowLeft:[-.06,0],ArrowRight:[.06,0],ArrowUp:[0,-.06],ArrowDown:[0,.06],Enter:[0,0],' ':[0,0]}[event.key];
    if(!delta)return;
    event.preventDefault();
    x+=delta[0]; y+=delta[1]; mark();
  };
  $('clear-point').onclick=()=>{
    pointer.hidden=true;
    $('clear-point').hidden=true;
    image.focus();
  };
}
function seenMoments() {
  $('seen-menu').open=false;
  $('seen-menu').hidden=lastShared===firstShared;
  $('resume-place').hidden=returnPlace===null;
  const list=$('seen-list');
  list.replaceChildren();
  for(let index=firstShared;index<=lastShared;index++) {
    if(index===listenerIndex)continue;
    const item=tellingMoments[index];
    const {showText,showImage}=sharingState(item);
    const visibleText=showText && item.text;
    const label=visibleText || (showImage && item.picture?(item.region?'Photo detail':'Picture'):'Recording');
    const choice=button(label,()=>{
      if(returnPlace===null)returnPlace=listenerIndex;
      jumpTo(index);
      $('shared-content').focus();
    });
    const image=showImage && cueImage(item,true);
    if(image)choice.prepend(image);
    list.append(choice);
  }
}
function renderSharedCue() {
  stopListenerVoice();
  $('share-status').textContent='';
  const item=tellingMoments[listenerIndex];
  const {showText,showImage}=sharingState(item);
  paintCue($('shared-content'),showImage?item:{...item,picture:''},showingWhole,showText);
  $('share-more').hidden=showImage || !item.picture;
  const position=listenerIndex-firstShared+1, total=tellingMoments.length-firstShared;
  $('tell-progress').textContent='Moment '+position+' of '+total;
  const track=$('tell-segments');
  track.replaceChildren();
  const count=Math.min(total,12), filled=Math.ceil(position*count/total);
  for(let i=0;i<count;i++){
    const segment=document.createElement('i');
    if(i<filled)segment.className='complete';
    track.append(segment);
  }
  $('share-finish').hidden=position!==total;
  voiceClip.playback($('shared-voice'),item.voice);
  $('share-reveal').hidden=showText || !item.text;
  enablePointing();
  $('share-back').hidden=tellingMoments.length<2;
  $('share-back').disabled=listenerIndex===firstShared;
  seenMoments();
  $('share-next').hidden=listenerIndex>=tellingMoments.length-1;
  $('share-whole').hidden=!showImage || !item.region;
  $('share-whole').textContent=showingWhole?'Back to detail':'Show whole picture';
  $('share-speak').hidden=!showText || !item.text || !window.speechSynthesis;
}
function jumpTo(index) {
  listenerIndex=Math.min(tellingMoments.length-1,Math.max(firstShared,index));
  lastShared=Math.max(lastShared,listenerIndex);
  if(listenerIndex===returnPlace)returnPlace=null;
  showingWhole=false;
  renderSharedCue();
  if(document.activeElement.hidden || document.activeElement.disabled) $('shared-content').focus();
}
function bindMomentControls() {
  voiceClip.bind();
  storyPairs.bind(items=>beginTelling(0,items));
  for(const item of document.querySelectorAll('.jump button'))item.onclick=()=>showPanel(item.getAttribute('aria-controls'));
  $('mobile-preview').onclick=()=>{showPanel('help');$('share-start').focus();};
  $('hold-words').onchange=()=>{
    moments[activeMoment].holdWords=$('hold-words').checked;
    planChange('Caption timing saved.');
  };
  $('preview-reveal').onclick=()=>{
    const item=moments[activeMoment];
    paintCue($('preview-content'),$('preview-picture').hidden?item:{...item,picture:''});
    $('preview-reveal').hidden=true;
    $('hold-words').focus();
  };
  $('share-reveal').onclick=()=>{
    revealedWords.add(tellingMoments[listenerIndex].id);
    renderSharedCue();
    $('shared-content').focus();
  };
  $('use-picture').onclick=()=>{
    appendMoment(cue(currentPicture()));
  };
  $('pick-detail').onclick=()=>openCrop();
  $('photo').onclick=event=>{
    const rect=event.currentTarget.getBoundingClientRect();
    openCrop({x:(event.clientX-rect.left)/rect.width,y:(event.clientY-rect.top)/rect.height});
  };
  $('share-more').onclick=()=>{
    revealedPictures.add(tellingMoments[listenerIndex].id);
    renderSharedCue();
    $('shared-content').focus();
  };
  $('crop-size').oninput=drawSelection;
  $('crop-surface').onclick=event=>{
    if (!event.detail) return;
    const bounds=$('crop-photo').getBoundingClientRect();
    cropCenter={x:(event.clientX-bounds.left)/bounds.width,y:(event.clientY-bounds.top)/bounds.height};
    drawSelection();
  };
  $('crop-surface').onkeydown=event=>{
    const delta={ArrowLeft:[-.05,0],ArrowRight:[.05,0],ArrowUp:[0,-.05],ArrowDown:[0,.05]}[event.key];
    if(!delta) return;
    event.preventDefault();
    const {x,y,w,h}=regionAtCenter();
    cropCenter={x:x+w/2+delta[0],y:y+h/2+delta[1]};
    drawSelection();
  };
  $('crop-use').onclick=()=>{
    const item=cue(cropSource,regionAtCenter());
    $('crop-dialog').close();
    appendMoment(item);
  };
  $('crop-cancel').onclick=()=>$('crop-dialog').close();
  $('use-word').onclick=()=>{
    if(!selected) return;
    const text=selected.source==='My sentence' && locks[selected.id]
      ? locks[selected.id].lines.map(line=>line.text).join(' ') : selected.text;
    appendMoment(cue('',null,text));
  };
  $('line-to-plan').onclick=()=>{
    const text=$('own-text').value.trim();
    if(!text) { $('own-text').reportValidity(); return; }
    $('line-dialog').close();
    appendMoment(cue('',null,text));
  };
  $('move-up').onclick=()=>moveMoment(-1);
  $('move-down').onclick=()=>moveMoment(1);
  $('drop-moment').onclick=()=>{
    const links=storyPairs.removeFor(moments[activeMoment].id);
    removedMoment={index:activeMoment,item:moments.splice(activeMoment,1)[0],links};
    activeMoment=Math.min(activeMoment,Math.max(0,moments.length-1));
    planChange('Removed from telling.');
    $('undo-drop').focus();
  };
  $('undo-drop').onclick=()=>{
    activeMoment=Math.min(moments.length,removedMoment.index);
    moments.splice(activeMoment,0,removedMoment.item);
    storyPairs.restoreRemoved(removedMoment.links);
    removedMoment=null;
    planChange('Moment restored.');
    $('moment-list').children[activeMoment].firstElementChild.focus();
  };
  $('edit-moment').onclick=()=>{
    resetCueHelp();
    voiceClip.open(moments[activeMoment].voice);
    showEarlierWords(moments[activeMoment].previousWords);
    $('cue-help').disabled=!openAI.connected();
    $('moment-caption').value=moments[activeMoment].text;
    $('caption-words').open=false;
    $('caption-words').hidden=!words.length;
    $('caption-choices').replaceChildren(...words.map(word=>button(word.text,()=>{
      $('moment-caption').value=word.source==='My sentence' && locks[word.id] ? locks[word.id].lines.map(line=>line.text).join(' ') : word.text;
      $('moment-caption').setCustomValidity('');
      $('caption-words').open=false;
      resetCueHelp();
      $('moment-caption').focus();
    },'tile')));
    $('caption-dialog').showModal();
    $('moment-caption').focus();
  };
  $('caption-cancel').onclick=()=>$('caption-dialog').close();
  $('caption-form').onsubmit=event=>{
    event.preventDefault();
    const input=$('moment-caption');
    const text=input.value.trim();
    if(voiceClip.busy())return;
    if(!text && !moments[activeMoment].picture && !voiceClip.value()) {
      input.setCustomValidity('Add words or remove this moment.'); input.reportValidity(); return;
    }
    const item=moments[activeMoment];
    if(text!==item.text) {
      item.previousWords=comparisonWords ?? item.text;
      storyPairs.wordsChanged(item.id);
    }
    item.text=text;
    item.voice=voiceClip.value();
    $('caption-dialog').close();
    planChange('Words saved.');
  };
  function showEarlierWords(text) {
    comparisonWords=typeof text==='string' ? text : null;
    $('word-history').hidden=!comparisonWords;
    $('prior-words').textContent=comparisonWords || '';
  }
  $('restore-words').onclick=()=>{
    const current=$('moment-caption').value;
    $('moment-caption').value=comparisonWords;
    showEarlierWords(current);
    resetCueHelp();
    $('moment-caption').focus();
  };
  function resetCueHelp() {
    wordingRequest++;
    $('cue-help').disabled=!openAI.connected();
    $('cue-status').textContent='';
    $('cue-alternatives').replaceChildren();
  }
  $('cue-help').onclick=async()=>{
    const original=$('moment-caption').value.trim();
    if(!original) {
      $('cue-status').textContent='Enter a word you want to say.';
      $('moment-caption').focus();
      return;
    }
    const request=++wordingRequest;
    $('cue-help').disabled=true;
    $('cue-status').textContent='Finding wording…';
    $('cue-alternatives').replaceChildren();
    try {
      const options=await openAI.request('cue',{text:original});
      if(request!==wordingRequest || !$('caption-dialog').open)return;
      $('cue-status').textContent=options.length?'Choose wording to try.':'Keep your words, or add another detail.';
      for(const option of options) {
        $('cue-alternatives').append(button(option,()=>{
          showEarlierWords(original);
          $('moment-caption').value=option;
          resetCueHelp();
          $('moment-caption').focus();
        }));
      }
    } catch(error) {
      if(request===wordingRequest)$('cue-status').textContent=error.message;
    } finally {
      if(request===wordingRequest)$('cue-help').disabled=false;
    }
  };
  $('moment-caption').oninput=()=>{resetCueHelp();$('moment-caption').setCustomValidity('');};
  $('caption-dialog').onclose=()=>$('moment-caption').setCustomValidity('');
  function beginTelling(index,items=moments) {
    tellingMoments=items.slice();
    stopPreviewVoice();
    $('preview-voice').pause();
    listenerIndex=firstShared=lastShared=index;
    returnPlace=null;
    revealedWords.clear();
    revealedPictures.clear();
    showingWhole=false;
    renderSharedCue();
    $('share-dialog').showModal();
    $('shared-content').tabIndex=-1;
    $('shared-content').focus();
  }
  $('share-start').onclick=()=>beginTelling(0);
  $('share-here').onclick=()=>beginTelling(activeMoment);
  $('resume-place').onclick=()=>{jumpTo(returnPlace);$('shared-content').focus();};
  $('share-next').onclick=()=>jumpTo(listenerIndex+1);
  $('share-back').onclick=()=>jumpTo(listenerIndex-1);
  $('share-whole').onclick=()=>{showingWhole=!showingWhole;renderSharedCue();};
  $('share-end').onclick=()=>$('share-dialog').close();
  $('share-finish').onclick=$('share-end').onclick;
  $('share-dialog').onclose=()=>{stopListenerVoice();voiceClip.playback($('shared-voice'),'');};
  $('shared-voice').onplay=stopListenerVoice;
  $('share-speak').onclick=()=>{
    if(listenerVoice) { stopListenerVoice(); return; }
    $('shared-voice').pause();
    const text=tellingMoments[listenerIndex].text;
    const voice=new SpeechSynthesisUtterance(text);
    voice.lang=/\p{Script=Han}/u.test(text)?'zh-CN':document.documentElement.lang;
    listenerVoice=voice;
    $('share-speak').textContent='Stop reading';
    voice.onend=()=>{if(listenerVoice===voice)stopListenerVoice();};
    voice.onerror=()=>{if(listenerVoice===voice){stopListenerVoice();$('share-status').textContent='Speech is unavailable on this device.';}};
    window.speechSynthesis.speak(voice);
  };
}
