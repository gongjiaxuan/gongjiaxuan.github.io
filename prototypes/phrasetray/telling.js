'use strict';
const shelfPrefix = 'phrasetray.story.v6.';
const olderShelves = ['phrasetray.story.v5.', 'phrasetray.story.v4.', 'phrasetray.story.v3.', 'phrasetray.story.v2.', 'phrasetray.story.v1.'];
function savedData(id) {
  for (const prefix of [shelfPrefix, ...olderShelves]) {
    const value = localStorage.getItem(prefix + id);
    if (value) return JSON.parse(value);
  }
  return null;
}
let storedId = '', dirty = false;
function setStoryUrl(id,exampleId) {
  const url = new URL(location.href);
  for(const key of ['start','story','example'])url.searchParams.delete(key);
  if (id) url.searchParams.set('story',id);
  else if(exampleId) url.searchParams.set('example',exampleId);
  else url.searchParams.set('start','words');
  history.replaceState(null,'',url);
}
function changed() {
  storyRevision++;
  dirty = true;
  if (storedId) storeStory();
}
function storeStory() {
  const id = storedId || crypto.randomUUID();
  try {
    const data = {version:6,lead:$('lead').value,moments,relations:storyPairs.records(), example,title:$('story-title').value,words,focusId,feelings,length,locks,generated,
      photo,photoLabel,illustration,displayed,updated:Date.now()};
    localStorage.setItem(shelfPrefix+id,JSON.stringify(data));
    storedId = id;
    dirty = false;
    setStoryUrl(id);
    $('save-status').textContent='';
    $('save-device').textContent = 'Saved on this device';
    $('save-device').disabled = true;
  } catch {
    $('save-status').textContent='Could not save on this device. Your story is still open.';
    $('save-device').textContent = 'Try saving again';
    $('save-device').disabled = false;
  }
}
function permissionToLeave() {
  return !dirty || window.confirm('Leave this story without saving your latest changes?');
}
function migrateLegacySuggestions() {
  // The old editor locked every sibling when just one draft sentence was edited.
  for (const [key,lock] of Object.entries(locks)) {
    const source = sourceParts().find(part=>part.key===key);
    const oldDraft = Object.values(generated).some(draft=>draft?.[key]?.text);
    if (!lock.members && !oldDraft) continue;
    const approved = lock.lines.flatMap((line,index) =>
      line.edited ? [{...line,fromIndex:index}] : []);
    if (!approved.length) {delete locks[key];continue;}
    const members = lock.members || (source ? [{key,text:source.text}] : []);
    const ids = lock.ids || source?.ids || [];
    const draftText=lock.lines.map(line=>line.original || line.text).join(' ');
    const groupKey=lock.members ? key : 'legacy-'+key;
    const remaining=approved.length < lock.lines.length;
    if(groupKey!==key)delete locks[key];
    locks[groupKey] = {members,ids,lines:approved,preferred:0,
      retainSources:remaining && members.length>1,
      pendingGroup:remaining ? {key:groupKey,members,ids,text:draftText} : null};
  }
  for (const draft of Object.values(generated)) {
    if (!draft || Array.isArray(draft.passages)) continue;
    draft.passages=[];
    for (const part of sourceParts()) {
      const old=draft[part.key];
      if(old?.source!==part.text || !old.text)continue;
      draft.passages.push({key:'legacy-'+part.key,members:[{key:part.key,text:part.text}],ids:part.ids,text:old.text});
    }
  }
}
function restore(data, id) {
  storyRevision++;
  storySession++;
  stopPreviewVoice();
  suggestionCursor=0;
  example = Boolean(data.example);
  $('lead').value=['mixed','words','photo','voice'].includes(data.lead)?data.lead:'mixed';
  words.splice(0,words.length,...data.words);
  focusId = data.focusId || '';
  Object.assign(feelings, data.feelings);
  locks = data.locks;
  generated = data.generated;
  length = data.length;
  if(!data.version)migrateLegacySuggestions();
  photo = data.photo; photoLabel=data.photoLabel;
  illustration = data.illustration; displayed = data.displayed;
  $('save-status').textContent='';
  restoreMoments(data);
  $('writing-panel').open=false;
  $('draft-panel').open=false;
  selected=null; candidates=[]; lastEdit=null;storedId=id; dirty=false;
  $('story-title').value=data.title;
  $('length').value=length;
  $('save-device').textContent=id?'Saved on this device':'Save on this device';
  renderFeelings();
  $('moods').open=false;
  $('review').open=false;
  $('illustration-options').open=false;
  $('other-tools').open=false;
  $('new-word').value='';
  detailPrompt='';
  $('photo-question').open=false;
  putStatus('');
  $('media-status').textContent='';
  renderAll();
}
function blankStory() {
  restore({words:[],feelings:{first:'',later:''},locks:{},generated:{},length:'paragraph',photo:'',
    photoLabel:'',illustration:'',displayed:'photo',title:''},'');
  setStoryUrl('');
}
function loadStory(id) {
  let data;
  try { data=savedData(id); } catch { /* Unavailable storage. */ }
  if (!data || !Array.isArray(data.words) || !data.feelings || !data.locks || !data.generated) {
    putStatus('This saved story could not be opened.');return false;
  }
  restore(data,id);setStoryUrl(id);return true;
}
function showShelf() {
  const list = $('saved-list');list.replaceChildren();
  let entries = [];
  try {
    const ids=new Set(Object.keys(localStorage).flatMap(key=>{
      const prefix=[shelfPrefix,...olderShelves].find(value=>key.startsWith(value));
      return prefix ? [key.slice(prefix.length)] : [];
    }));
    for (const id of ids) {
      try {const item=savedData(id); entries.push({id,item});} catch { /* Skip unreadable entry. */ }
    }
  } catch { list.textContent='Saved stories are unavailable in this browser.'; }
  entries.sort((a,b)=>b.item.updated-a.item.updated);
  for(const {id,item} of entries) {
    const row=document.createElement('div');row.className='shelf-row';
    const title=item.title || item.words[0]?.text || 'Photo story';
    const open=button(title,()=>{
      if(id!==storedId && !permissionToLeave())return;
      if(loadStory(id))$('shelf').close();
    });
    const remove=button('Delete',()=>{
      if(!window.confirm('Delete “'+title+'” from this device?'))return;
      try {localStorage.removeItem(shelfPrefix+id);} catch {putStatus('Could not delete this story.');return;}
      if(storedId===id){storedId='';dirty=true;setStoryUrl('');$('save-device').textContent='Save on this device';renderStory();}
      showShelf();
    });
    remove.setAttribute('aria-label','Delete '+title);row.append(open);if(localStorage.getItem(shelfPrefix+id))row.append(remove);list.append(row);
  }
  if(!list.hasChildNodes())list.textContent='No stories saved on this device.';
  if(!$('shelf').open)$('shelf').showModal();
}

let slides=[],slide=0,utterance=null;
function stopVoice() {
  if(utterance){utterance.onend=null;utterance.onerror=null;utterance=null;window.speechSynthesis?.cancel();}
  $('speak').textContent='Read aloud';
}
function showSlide() {
  stopVoice();
  $('tell-line').textContent=slides[slide] || '';
  $('tell-count').textContent=slides.length>1?(slide+1)+' / '+slides.length:'';
  $('prev-line').hidden=$('next-line').hidden=slides.length<2;
  $('prev-line').disabled=slide===0;
  $('next-line').disabled=slide>=slides.length-1;
  $('speak').hidden=!window.speechSynthesis || !slides[slide];
}
function tell() {
  stopPreviewVoice();
  slides=storyParts().flatMap(part=>wording(part).map(line=>line.text));
  slide=0;
  $('voice-status').textContent='';
  $('tell-heading').textContent=$('story-title').value.trim() || 'My story';
  const src=displayed==='illustration' && illustration ? illustration : photo;
  $('tell-photo').hidden=!src;
  if(src){$('tell-photo').src=src;$('tell-photo').alt=$('photo').alt;}
  else $('tell-photo').removeAttribute('src');
  showSlide();
  $('tell-dialog').showModal();
}
function speak() {
  if(utterance){stopVoice();return;}
  const speech = new SpeechSynthesisUtterance(slides[slide]);
  utterance=speech;speech.lang=document.documentElement.lang;
  $('speak').textContent='Stop reading';
  speech.onend=()=>{if(utterance===speech)stopVoice();};
  speech.onerror=()=>{if(utterance===speech){stopVoice();$('voice-status').textContent='Speech is unavailable on this device.';}};
  window.speechSynthesis.speak(speech);
}
