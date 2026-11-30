'use strict';

const segmenter = new Intl.Segmenter('en', {granularity:'sentence'});
function sentences(text) {
  return Array.from(segmenter.segment(text), part => part.segment.trim()).filter(Boolean);
}

function photoCue(word) {
  return word.source === 'Suggested from my photo' || word.source === 'Example photo word';
}

function sourceParts() {
  const parts = [];
  const context = words.filter(w => w.kind);
  if (context.length) {
    const scene = exampleScene(context);
    parts.push({key:'scene', ids:context.map(w => w.id), text:scene, type:'opening'});
  }
  // Keep wording the author edited in a saved story from the two-slider version.
  if (locks['feeling-first']) parts.push({key:'feeling-first', ids:[], text:'', type:'opening'});
  for (const word of words.filter(w => !w.kind)) {
    if (photoCue(word) && !locks[word.id]) continue;
    const text = word.note || word.short || word.text;
    parts.push({key:word.id, ids:[word.id], text, question:word.question, type:'event'});
  }
  if (locks['feeling-later']) parts.push({key:'feeling-later', ids:[], text:'', type:'ending'});
  return parts;
}

// Keep an edited passage in place even when the author adds a detail or changes length.
function withEdits() {
  const parts = sourceParts();
  for (const [key, lock] of Object.entries(locks)) {
    if (!lock.members) continue;
    const keys = new Set(lock.members.map(m => m.key));
    const anchor = parts.findIndex(part => keys.has(part.key));
    const kept = lock.retainSources ? parts.slice() : parts.filter(part => !keys.has(part.key));
    const position = lock.retainSources ? parts.findLastIndex(part => keys.has(part.key)) + 1 : anchor;
    kept.splice(position < 0 ? kept.length : position, 0,
      {key, ids:lock.ids, text:'', type:'event'});
    parts.splice(0,parts.length,...kept);
  }
  return parts;
}

function storyParts() {
  return withEdits();
}

function wording(part) {
  const lock = locks[part.key];
  if (lock) return lock.lines.map((line,index) => ({...line,index}));
  return sentences(part.text).map((text,index) => ({text,original:text,index}));
}

function lineButton(part, line) {
  const el = document.createElement('span');
  el.className='story-line';el.tabIndex=0;el.setAttribute('role','button');
  el.onclick=()=>openLine(part,line);
  el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();el.click();}};
  el.setAttribute('aria-label', 'Edit sentence: '+line.text);
  el.dataset.part = part.key;
  el.dataset.line = line.index;
  if (locks[part.key]?.lines[line.index]?.edited) el.classList.add('my-line');
  const hits = findLiteral(line.text, selected?.text);
  let pos = 0;
  for (const hit of hits) {
    el.append(line.text.slice(pos,hit.start));
    const mark = document.createElement('mark');
    mark.textContent = line.text.slice(hit.start,hit.end);
    el.append(mark);
    pos = hit.end;
  }
  el.append(line.text.slice(pos));
  return el;
}

function renderStory() {
  renderMoments();
  const parts = storyParts();
  const passage = $('passage');
  passage.replaceChildren();
  let paragraph, seenEvent = false;
  for (const part of parts) {
    if (!paragraph || (part.type === 'event' && seenEvent)) {
      paragraph = document.createElement('p');
      passage.append(paragraph);
    }
    if (part.type === 'event') seenEvent = true;
    for (const line of wording(part)) {
      if (paragraph.childNodes.length) paragraph.append(' ');
      paragraph.append(lineButton(part,line));
    }
  }
  $('sentence-kind').textContent = parts.length ? 'Select a sentence to edit.' :
    (photo ? 'What do you remember about this photo?' : 'Add a word, a photo or a sentence.');
  $('tell').disabled = !parts.length && !photo && !illustration;
  $('generate').disabled = !openAI.connected() || textBusy || mediaBusy || !writingOutline().some(block=>block.parts?.length);
  $('save-device').disabled = (Boolean(storedId) && !dirty) || (!moments.length && $('tell').disabled && !$('story-title').value.trim());
  renderSuggestions();
  renderPhraseHelp(parts);
  renderEdits();
}

let lineTarget = null;
let lastEdit = null;
function renderPhraseHelp(parts) {
  const part=parts.find(p=>selected && p.ids.includes(selected.id) && p.type==='event');
  $('phrase-options').replaceChildren();
  $('phrase-help').hidden = !part || Boolean(locks[part.key]) || !selected.short;
  if($('phrase-help').hidden)return;
  $('phrase-heading').textContent='Wording for “'+selected.text+'”';
  const current=wording(part);
  const options=[selected.short].filter(text=>!current.some(line=>line.text===text));
  if(!options.length){$('phrase-help').hidden=true;return;}
  for(const text of options){
    $('phrase-options').append(button(text,()=>{
      const line=current.find(item=>findLiteral(item.text,selected.text).length) || (part.ids.length===1 ? current[0] : null);
      if(!line)return;
      openLine(part,line);
      $('own-text').value=text;renderActors();$('line-form').querySelector('[type=submit]').focus();
    }));
  }
}
function openLine(part, line) {
  lineTarget = part ? {part, line} : null;
  $('line-to-plan').hidden=false;
  $('line-heading').textContent = part ? 'Edit sentence' : 'Add a sentence';
  $('own-text').value = line?.text || '';
  $('edit-word').open=false;
  renderActors();
  $('line-dialog').showModal();
  $('own-text').setCustomValidity('');
  if (part && !$('actors').hidden) $('actor-options').querySelector('[aria-pressed="true"]')?.focus();
  else if(part) $('own-text').focus();
  else $('own-text').focus();
}

// Only offer substitutions for tenses whose agreement is unambiguous.
// A typed sentence always remains an option, including for other languages.
let actorBase='';
function renderActors(reset=true) {
  const field = $('own-text');
  if(reset)actorBase=field.value;
  const picks=$('word-picks');
  $('edit-word').hidden=!field.value.trim();
  const populate=()=>{
    picks.replaceChildren();
    if(!$('edit-word').open)return;
    for(const match of field.value.matchAll(/[\p{L}\p{M}\p{N}]+(?:[’'-][\p{L}\p{M}\p{N}]+)*/gu)){
      const token=button(match[0],()=>{
        $('edit-word').open=false;
        field.focus();
        field.setSelectionRange(match.index,match.index+match[0].length);
      });
      picks.append(token);
    }
  };
  $('edit-word').ontoggle=populate;
  populate();
  const travel=/\b(went|walked|took the bus)(?= to\b)/i.exec(field.value);
  $('travel-options').replaceChildren();
  $('travel-options').hidden=!travel;
  if(travel){
    for(const mode of ['went','walked','took the bus']){
      const option=button(mode,()=>{
        field.value=field.value.slice(0,travel.index)+mode+field.value.slice(travel.index+travel[0].length);
        renderActors();
        $('travel-options').querySelector('[aria-pressed="true"]').focus();
      });
      option.setAttribute('aria-pressed',String(travel[0].toLowerCase()===mode));
      $('travel-options').append(option);
    }
  }
  const match = /^(I|We|He|She|They|My mother|My father|My daughter|My brother|My sister|My friend) (was|were|chose|pointed|saw|counted|asked|took|went|walked|stopped|sent|wanted|felt|sat|had|remembered|laughed|visited)\b(.*)$/is.exec(actorBase);
  const people = words.flatMap(w => w.text.match(/\bmy (?:mother|father|daughter|brother|sister|friend)\b/gi) || []);
  const actors = [...new Set(['I','We',match?.[1],...people.map(person => person[0].toUpperCase()+person.slice(1))].filter(Boolean))];
  $('actors').hidden = !match;
  $('actor-options').replaceChildren();
  if (!match) return;
  for (const actor of actors) {
    const option = button(actor, () => {
      const verb = /^(was|were)$/i.test(match[2]) ? (/^(we|they)$/i.test(actor) ? 'were' : 'was') : match[2];
      let rest=match[3];
      if(match[1].toLowerCase()==='we' && actor!=='We' && !/\bwith\b/i.test(rest)){
        rest=rest.replace(/\s+together(?=[.!?]?$)/i,'');
      }
      field.value = actor+' '+verb+rest;
      renderActors(false);
      $('actor-options').querySelector('[aria-pressed="true"]')?.focus();
    });
    option.setAttribute('aria-pressed', String(field.value.toLowerCase().startsWith(actor.toLowerCase()+' ')));
    $('actor-options').append(option);
  }
}
function saveLine() {
  const text = $('own-text').value.trim();
  if (!text) return;
  if (lineTarget?.candidate) {
    const {passage,index} = lineTarget.candidate;
    $('line-dialog').close();
    useSuggestion(passage,[index],text);
    return;
  }
  let key, editedIndex;
  if (lineTarget) {
    const {part, line} = lineTarget;
    key = part.key;
    const existing = locks[key];
    lastEdit = {key, previous:existing || null};
    const lines = existing ? existing.lines.map(item => ({...item})) : wording(part).map(item => ({text:item.text,original:item.original}));
    const replacement = sentences(text).map(value => ({...line,text:value,original:line.original,edited:true}));
    lines.splice(line.index, 1, ...replacement);
    editedIndex = line.index;
    locks[key] = {...existing, lines, preferred:editedIndex};
    if (part.members) Object.assign(locks[key], {members:part.members, ids:part.ids});
  } else {
    if (words.length >= 30) { $('own-text').setCustomValidity('Remove a detail before adding another.'); $('own-text').reportValidity(); return; }
    const word = {id:crypto.randomUUID(), text:text.length>80 ? text.slice(0,77)+'…' : text, source:'My sentence'};
    words.push(word);
    selected = word;
    key = word.id;
    lastEdit = {key, added:true, previousFocus:focusId};
    editedIndex = 0;
    locks[key] = {lines:sentences(text).map(value => ({text:value,original:'',edited:true})),preferred:0};
    if (length === 'sentence') focusId = key;
  }
  $('line-dialog').close();
  renderAll();
  changed();
  const target = [...$('passage').querySelectorAll('.story-line')].find(el => el.dataset.part===key && Number(el.dataset.line)===editedIndex);
  (target || $('tell')).focus();
}

function renderEdits() {
  const list = $('edit-list');
  list.replaceChildren();
  for (const [key,lock] of Object.entries(locks)) {
    for (const line of lock.lines.filter(line => line.edited && line.original !== line.text)) {
      const pair = document.createElement('dl');
      for (const [label,value,side] of [['Before',line.original,0],['My wording',line.text,1]]) {
        if (!value) continue;
        const title = document.createElement('dt'), body = document.createElement('dd');
        title.textContent = label;
        body.className = side ? 'after' : 'before';
        body.append(line.original ? compareWording(line.original,line.text,'en')[side] : value);
        pair.append(title,body);
      }
      list.append(pair);
    }
    if(lock.members){
      const section=document.createElement('div');
      section.className='source-restore';
      const text=document.createElement('p');
      text.textContent=lock.lines.map(line=>line.text).join(' ');
      section.append(text,button('Use original words',()=>{
        lastEdit={key,previous:locks[key]};
        delete locks[key];
        renderAll();changed();putStatus('Original words restored.');
        $('undo-line').focus();
      },'utility'));
      list.append(section);
    }
  }
  $('undo-line').hidden=!lastEdit;
  $('review').hidden = !list.childElementCount && !lastEdit;
}
function undoLine() {
  if(!lastEdit)return;
  const {key,previous,added,previousFocus}=lastEdit;
  for(const item of lastEdit.changes || [{key,previous}]){
    if(item.previous)locks[item.key]=item.previous;else delete locks[item.key];
  }
  if(added){
    const i=words.findIndex(word=>word.id===key);
    if(i>=0)words.splice(i,1);
    if(selected?.id===key)selected=null;
    if(focusId===key)focusId=words.some(word=>word.id===previousFocus)?previousFocus:'';
  }
  lastEdit=null;renderAll();changed();putStatus('Last edit undone.');
  $('passage').focus();
}
