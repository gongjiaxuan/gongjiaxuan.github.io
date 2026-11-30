'use strict';
const $ = id => document.getElementById(id);
const entry = new URLSearchParams(location.search).get('start');
let example = false;
const words = [];
const feelings = {first:'', later:''};
let length = 'paragraph';
let selected = null, dragged = null, focusId = '';
let locks = {}, generated = {};
let photo = '', photoLabel = '';
let illustration = '', displayed = 'photo', candidates = [], mediaBusy = false, textBusy = false;
let detailPrompt = '', storyRevision = 0, storySession = 0;

function button(label, click, style) {
  const el=document.createElement('button'); el.type='button'; el.textContent=label; el.onclick=click;
  if(style) el.className=style;
  return el;
}
function putStatus(message){$('status').textContent=message;}
function materialsChanged(){
  putStatus('');
  renderStory();
  changed();
}
function wordIndex(text){ return words.findIndex(w=>w.text.toLowerCase()===text.toLowerCase()); }
function addWord(text, source, question='') {
  text=text.trim(); if(!text) return false;
  const existing=words.find(w=>w.text.toLowerCase()===text.toLowerCase() && (photoCue(w) || w.question===question || (!w.question && !question)));
  if(existing && source==='My words' && photoCue(existing)){
    Object.assign(existing,{source,question}); selected=existing;
  }else{
    if(existing || words.length>=30)return false;
    selected={id:crypto.randomUUID(),text,source,question}; words.push(selected);
  }
  materialsChanged(); renderTray(); renderStory(); renderMedia();
  return true;
}
function move(from,to) {
  if(textBusy || from<0 || to<0 || to>=words.length || from===to) return;
  selected=words.splice(from,1)[0];words.splice(to,0,selected);
  materialsChanged();renderTray();renderStory();
  $('tiles').children[to]?.focus();
}
function renderTray(){
  const tray=$('tiles'); tray.replaceChildren();
  words.forEach((word,index)=>{
    const tile=button(word.text,()=>{
      selected=selected===word?null:word;renderTray();renderStory();tray.children[index]?.focus();
    },'tile');
    tile.setAttribute('aria-pressed',String(selected===word));
    if(word.id === focusId){
      const flag=document.createElement('span');flag.className='focus-label';flag.textContent='Focus';tile.append(flag);
    }
    tile.draggable=!textBusy;
    tile.ondragstart=e=>{dragged=index;e.dataTransfer.setData('text/plain',String(index));e.dataTransfer.effectAllowed='move';};
    tile.ondragover=e=>{if(dragged!==null){e.preventDefault();tile.classList.add('drop-target');}};
    tile.ondragleave=()=>tile.classList.remove('drop-target');
    tile.ondrop=e=>{e.preventDefault();if(dragged!==null)move(dragged,index);dragged=null;};
    tile.ondragend=()=>{dragged=null;tray.querySelectorAll('.drop-target').forEach(el=>el.classList.remove('drop-target'));};
    tile.onkeydown=e=>{if(e.altKey && ['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();move(index,index+(e.key==='ArrowLeft'?-1:1));}};
    tray.append(tile);
  });
  if(!words.length) tray.textContent='Add a detail to start.';
  const i=words.indexOf(selected);
  $('earlier').disabled=textBusy || i<=0;$('later').disabled=textBusy || i<0 || i===words.length-1;
  $('remove').disabled=textBusy || i<0;
  $('tray-tools').hidden = !selected;
  $('focus-tools').hidden = !selected;
  $('focus-word').textContent = selected?.id === focusId ? 'Clear draft focus' : 'Focus for draft';
  $('word-source').textContent=selected?.question || (selected?.source==='Example detail' ? selected.note || '' : selected?.source || '');
}
$('earlier').onclick=()=>move(words.indexOf(selected),words.indexOf(selected)-1);
$('later').onclick=()=>move(words.indexOf(selected),words.indexOf(selected)+1);
$('remove').onclick=()=>{
  const idx=words.indexOf(selected);if(idx<0) return;
  const removed = words[idx];
  if(lastEdit?.key===removed.id || (removed.kind && lastEdit?.key==='scene'))lastEdit=null;
  if (removed.id === focusId) focusId = '';
  delete locks[removed.id];
  if(removed.kind)delete locks.scene;
  words.splice(idx,1);selected=words[Math.min(idx,words.length-1)]||null;
  materialsChanged();renderAll();$('tiles').children[Math.min(idx,words.length-1)]?.focus();
};
function addAnswer(text,keepOnly=false){
  if(!addWord(text,'My words',detailPrompt)){$('media-status').textContent=words.length>=30?'The tray holds 30 details.':'Enter a new detail.';return;}
  if(!keepOnly)appendMoment(cue('',null,selected.text),false);
  $('new-word').value='';$('media-status').textContent=keepOnly?'Kept in word tray.':'Added to story.';$('new-word').focus();
  detailPrompt=''; updatePrompt();
}
$('word-form').onsubmit=e=>{e.preventDefault();addAnswer($('new-word').value,e.submitter?.value==='tray');};
const shortAnswers={
  'Where was this?':['At home','At work','Outside'],
  'Who was this for?':['Myself','My family','A friend']
};
function updatePrompt(){
  const personalPhoto=photo && !example;
  const hasWords=words.some(word=>!photoCue(word));
  $('photo-question').hidden=!personalPhoto || Boolean(detailPrompt);
  $('more-detail').hidden=!hasWords || Boolean(detailPrompt);
  $('skip-question').hidden=!detailPrompt;
  $('detail-label').textContent=detailPrompt || (personalPhoto?'What do you want to tell?':'Add a word or detail');
  $('new-word').placeholder=personalPhoto?'A word or a few words':'e.g. my daughter';
  const answers=shortAnswers[detailPrompt] || [];
  $('short-answers').hidden=!personalPhoto || !answers.length;
  $('short-answers').replaceChildren(...answers.map(answer=>button(answer,()=>addAnswer(answer))));
}
$('more-detail').onclick=()=>{
  const recent=words.filter(word=>!photoCue(word));
  const last=recent.at(-1);
  if(!last)return;
  // Anchor the optional question in something the speaker actually wrote.
  const asked=/\b(my (?:mother|father|sister|brother|daughter|son|friend)|mum|mom|dad) (?:asked|told) me\b/i.exec(last.text);
  const person=/^(?:my (?:mother|father|sister|brother|daughter|son|friend)|mum|mom|dad)$/i.test(last.text);
  const who=(asked?.[1] || last.text).toLowerCase().replace(/^my /,'your ');
  if(asked)detailPrompt='What did '+who+' say?';
  else if(person)detailPrompt='What do you remember about '+who+'?';
  else detailPrompt='What else do you remember?';
  updatePrompt();$('new-word').focus();
};
$('skip-question').onclick=()=>{detailPrompt='';updatePrompt();$('new-word').focus();};
$('detail-prompts').onclick=e=>{
  const choice=e.target.closest('button');
  if(!choice)return;
  detailPrompt=choice.value==='free'?'':choice.textContent;
  $('photo-question').open=false;
  updatePrompt();($('short-answers').querySelector('button') || $('new-word')).focus();
};
function findLiteral(text,term){
  if(!term) return [];
  const hay=text.toLowerCase(), needle=term.toLowerCase(), hits=[];
  for(let i=hay.indexOf(needle);i!==-1;i=hay.indexOf(needle,i+needle.length)){
    const end=i+needle.length;
    if(/[\p{L}\p{N}]/u.test(hay[i-1]||'') && /[\p{L}\p{N}]/u.test(needle[0])) continue;
    if(/[\p{L}\p{N}]/u.test(hay[end]||'') && /[\p{L}\p{N}]/u.test(needle.at(-1))) continue;
    hits.push({start:i,end,type:'detail'});
  }
  return hits;
}
function renderMedia(){
  paintSourcePins();
  updatePrompt();
  $('examples-open').disabled=mediaBusy;
  const showIllustration=displayed==='illustration' && illustration;
  const src=showIllustration?illustration:photo;
  $('picture').hidden=!src;
  $('picture-tools').hidden=!src;
  $('pick-detail').disabled=mediaBusy;
  $('use-picture').disabled=mediaBusy;
  if(src){
    $('photo').src=src;
    const sample=storyExamples.find(item=>item.photo===photo);
    $('photo').alt=showIllustration?'Generated illustration based on selected words':sample?.alt || 'Your selected photo';
  }
  $('photo-caption').replaceChildren(showIllustration?'AI illustration':photoLabel);
  if(photo && illustration) $('photo-caption').append(button(showIllustration?'View photo':'View illustration',()=>{displayed=showIllustration?'photo':'illustration';renderMedia();changed();},'utility'));
  $('find').hidden=!photo || Boolean(showIllustration);
  $('upload').textContent=example?'Start with my photo':photo?'Change photo':'Add photo';
  $('illustrate').disabled=!openAI.connected() || mediaBusy || textBusy || !words.length;
  $('upload').disabled=mediaBusy || textBusy;$('find').disabled=!openAI.connected() || mediaBusy || textBusy;
  $('suggested-block').hidden=!candidates.length;
  const list=$('candidates');list.replaceChildren();
  for(const text of candidates){
    const added=wordIndex(text)!==-1;
    const item=button((added?'✓ ':'+ ')+text,()=>addWord(text,example?'Example photo word':'Suggested from my photo'),'candidate');
    item.toggleAttribute('data-added', added);
    item.disabled=added||textBusy;list.append(item);
  }
}
async function dataPhoto(source){
  const img=new Image();img.src=source;await img.decode();
  const scale=Math.min(1,1200/Math.max(img.naturalWidth,img.naturalHeight));
  const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.naturalWidth*scale));c.height=Math.max(1,Math.round(img.naturalHeight*scale));
  const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
  return c.toDataURL('image/jpeg',.8);
}
$('upload').onclick=()=>$('photo-file').click();
$('photo-file').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  e.target.value='';if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20e6){$('media-status').textContent='Choose a JPG, PNG or WebP file under 20 MB.';return;}
  const url=URL.createObjectURL(file);mediaBusy=true;renderMedia();
  try{
    const newPhoto=await dataPhoto(url);
    if(example){if(!permissionToLeave())return;blankStory();}
    forgetPicture('photo');
    forgetPicture('illustration');
    photo=newPhoto;photoLabel='My photo';displayed='photo';illustration='';candidates=[];
    $('media-status').textContent='';renderStory();changed();
  }
  catch{$('media-status').textContent='This image could not be opened.';}
  finally{URL.revokeObjectURL(url);mediaBusy=false;renderAll();}
};
async function mediaAction(action){
  if(mediaBusy || !openAI.connected())return;
  mediaBusy=true;renderStory();renderMedia();$('media-status').textContent=action==='vision'?'Finding words…':'Creating illustration…';
  try{
    if(action==='vision'){const data=await openAI.request(action,{image:await dataPhoto(photo)});candidates=data.words;$('media-status').textContent=candidates.length?'':'No clear photo cues. You can add your own words.';}
    else{const result=await openAI.request(action,{words:words.map(w=>w.text)});forgetPicture('illustration');illustration=result.image;displayed='illustration';$('media-status').textContent='';changed();}
  }catch(err){$('media-status').textContent=err.message;}
  finally{mediaBusy=false;renderAll();}
}
$('find').onclick=()=>mediaAction('vision');$('illustrate').onclick=()=>mediaAction('illustration');
function renderAll(){renderTray();renderStory();renderMedia();}
$('focus-word').onclick=()=>{
  if(!selected)return;
  focusId=focusId===selected.id?'':selected.id;
  renderAll();changed();
};
$('length').value=length;
$('length').onchange=()=>{
  length=$('length').value;
  putStatus('');renderStory();changed();
};
$('generate').textContent='Suggest wording';
function writingOutline() {
  const outline=[];
  const reserved = new Set(Object.values(locks).filter(lock=>lock.retainSources).flatMap(lock=>lock.members.map(m=>m.key)));
  for(const part of withEdits()){
    if(reserved.has(part.key) && !locks[part.key])continue;
    if(locks[part.key]) {
      outline.push({kept:locks[part.key].lines.map(line=>line.text).join(' ')});
      continue;
    }
    if(!outline.at(-1)?.parts)outline.push({parts:[]});
    outline.at(-1).parts.push(part);
  }
  if(length==='sentence'){
    const editable=outline.flatMap(block=>block.parts || []);
    const focus=editable.find(p=>p.ids.includes(focusId)) || editable[0];
    return outline.filter(block=>block.kept || block.parts.includes(focus));
  }
  return outline;
}

function suggestedPassages(reply,outline) {
  const passages=[];
  let next=0;
  for(const [section,block] of outline.entries()){
    if(!block.parts)continue;
    let start=0;
    while(start<block.parts.length){
      const item=reply[next++];
      if(!item || item.section!==section || !Number.isInteger(item.through) || item.through<start ||
         item.through>=block.parts.length || typeof item.text!=='string' || !item.text.trim() ||
         (length==='sentence' && item.through!==block.parts.length-1)) throw Error('Could not match this suggestion to your notes. Try again.');
      const material=block.parts.slice(start,item.through+1);
      passages.push({key:'draft-'+crypto.randomUUID(),members:material.map(({key,text})=>({key,text})),
        ids:material.flatMap(p=>p.ids),text:item.text.trim(),type:'event'});
      start=item.through+1;
    }
  }
  if(next!==reply.length)throw Error('Could not match this suggestion to your notes. Try again.');
  return passages;
}
$('generate').onclick=async()=>{
  if(textBusy||mediaBusy||!openAI.connected())return;
  const outline=writingOutline();
  if(!outline.some(block=>block.parts))return;
  const focus=words.find(word=>word.id===focusId);
  textBusy=true;
  const revision=storyRevision, session=storySession;
  renderAll();
  putStatus('Getting wording…');
  try {
    const mood={};
    if(feelings.first)mood[feelings.later?'earlier':'feeling']=feelings.first;
    if(feelings.later)mood.later=feelings.later;
    const reply=await openAI.request('story',{length,title:$('story-title').value.trim(),focus:focus?.text || '',
      photoCues:words.filter(photoCue).map(w=>w.text),feelings:mood,
      outline:outline.map((block,i)=>block.parts ? {section:i,notes:block.parts.map((part,index)=>({
        index,text:part.text,...(part.question?{question:part.question}:{})
      }))} : block)});
    if(session!==storySession)return;
    if(revision!==storyRevision){putStatus('Your story changed. Ask again for new wording.');return;}
    generated[length]={passages:suggestedPassages(reply,outline)};
    suggestionCursor=0;
    putStatus(pendingSuggestions().length ? 'Suggested wording is ready.' : 'Your wording is already in your story.');changed();
  } catch(error){if(revision===storyRevision)putStatus(error.message);}
  finally {
    textBusy=false;
    renderAll();
  }
};
$('new-open').onclick=()=>{if(!mediaBusy && permissionToLeave()){blankStory();$('new-word').focus();}};
$('write').onclick=()=>openLine(null,null);
$('own-text').oninput=()=>{$('own-text').setCustomValidity('');renderActors();};
$('line-form').onsubmit=e=>{e.preventDefault();saveLine();};
$('cancel-line').onclick=()=>$('line-dialog').close();
$('undo-line').onclick=undoLine;
$('tell').onclick=()=>tell();
bindMomentControls();
$('end-tell').onclick=()=>$('tell-dialog').close();
$('prev-line').onclick=()=>{if(slide>0){slide--;showSlide();}};
$('next-line').onclick=()=>{if(slide+1<slides.length){slide++;showSlide();}};
$('speak').onclick=speak;
$('tell-dialog').onclose=stopVoice;
$('save-device').onclick=storeStory;
$('shelf-open').onclick=()=>{if(!mediaBusy)showShelf();};
$('shelf-close').onclick=()=>$('shelf').close();
$('story-title').oninput=()=>{renderStory();changed();};
const query = new URLSearchParams(location.search);
let startChoice = ['words','photo'].includes(entry) ? 'own' :
  (storyExamples.find(item=>item.id===query.get('example'))?.id || 'own');

function startExample(sample) {
  const data=makeExampleStory(sample);
  data.moments=exampleMoments(data);
  restore(data,'');
  setStoryUrl('',sample.id);
  showPanel('materials');
}

function renderChoiceList(container, entryMode) {
  container.replaceChildren();
  for (const sample of storyExamples) {
    const card = document.createElement(entryMode ? 'label' : 'button');
    card.className='example-card';
    if (entryMode) {
      const choice=document.createElement('input');
      choice.type='radio';choice.name='start-choice';choice.value=sample.id;
      choice.checked=startChoice===sample.id;
      choice.onchange=()=>{startChoice=sample.id;};
      card.append(choice);
    } else {
      card.type='button';
      card.onclick=()=>{
        if(!permissionToLeave())return;
        startExample(sample);
        $('examples-dialog').close();
        $('sh').focus();
      };
    }
    const image=document.createElement('img');
    image.src=sample.photo;image.alt='';image.width=120;image.height=80;
    const copy=document.createElement('span'), title=document.createElement('strong'), lead=document.createElement('span');
    title.textContent=sample.title;lead.textContent=sample.lead;
    copy.append(title,lead);card.append(image,copy);container.append(card);
  }
  if(entryMode){
    const own=document.createElement('label'), choice=document.createElement('input');
    own.className='own-choice';choice.type='radio';choice.name='start-choice';choice.value='own';
    choice.checked=startChoice==='own';choice.onchange=()=>{startChoice='own';};
    own.append(choice,'My own photo or words');container.prepend(own);
  }
}
$('entry-choices').hidden=Boolean(query.get('story'));
renderChoiceList($('entry-cards'),true);
renderChoiceList($('workspace-cards'),false);
$('examples-open').onclick=()=>{
  if(!mediaBusy)$('examples-dialog').showModal();
};
$('examples-close').onclick=()=>$('examples-dialog').close();

function startWorkspace(){
  $('passage').tabIndex=-1;
  $('sh').tabIndex=-1;
  const requestedStory=query.get('story');
  if(requestedStory && loadStory(requestedStory))return;
  const sample=storyExamples.find(item=>item.id===startChoice);
  if(sample)startExample(sample);
  else blankStory();
  if(requestedStory)putStatus('Could not open the saved story.');
}
