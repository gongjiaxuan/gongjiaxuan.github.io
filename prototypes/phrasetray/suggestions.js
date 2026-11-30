'use strict';

// Suggestions stay outside the story until the speaker chooses wording.
let suggestionCursor = 0;
let previewVoice = null;

function stopPreviewVoice() {
  if (!previewVoice) return;
  previewVoice.onend = previewVoice.onerror = null;
  previewVoice = null;
  window.speechSynthesis?.cancel();
  $('listen-candidate').textContent = 'Listen';
}

function pendingSuggestions() {
  const available = [];
  const parts = sourceParts();
  const current = generated[length]?.passages || [];
  const groups = new Map(current.map(p => [p.key,p]));
  for (const lock of Object.values(locks)) {
    if (lock.pendingGroup) groups.set(lock.pendingGroup.key, lock.pendingGroup);
  }
  const assigned = new Map();
  for (const [key,lock] of Object.entries(locks)) {
    for (const member of lock.members || []) assigned.set(member.key,key);
  }
  for (const passage of groups.values()) {
    if (!passage.members?.length) continue;
    const sourceText=passage.members.map(member=>member.text).join(' ').replace(/\s+/g,' ').trim();
    if (!locks[passage.key] && passage.text.replace(/\s+/g,' ').trim()===sourceText) continue;
    const positions = passage.members.map(member => parts.findIndex(p =>
      p.key === member.key && p.text === member.text && !locks[p.key] &&
      (!assigned.has(p.key) || assigned.get(p.key) === passage.key)));
    if (positions.some((pos,i) => pos < 0 || (i && pos !== positions[i-1]+1))) continue;
    const used = new Set((locks[passage.key]?.lines || []).map(line => line.fromIndex));
    sentences(passage.text).forEach((text,index) => {
      if (!used.has(index)) available.push({passage,index,text});
    });
  }
  return available;
}

function renderSuggestions() {
  const pending = pendingSuggestions();
  const panel = $('suggestions');
  panel.hidden = !pending.length;
  if (!pending.length) { stopPreviewVoice(); return; }
  suggestionCursor = Math.min(suggestionCursor,pending.length-1);
  const item = pending[suggestionCursor];
  const identity = item.passage.key + '/' + item.index;
  if (panel.dataset.current !== identity) stopPreviewVoice();
  panel.dataset.current = identity;
  $('suggestion-heading').textContent = item.passage.prepared ? 'Example wording' : 'Suggested wording';
  $('candidate-line').textContent = item.text;
  const material = item.passage.ids.map(id => words.find(w=>w.id===id)?.text).filter(Boolean);
  $('candidate-source').textContent = material.length ? 'From: '+material.join(' / ') : '';
  $('listen-candidate').hidden = !window.speechSynthesis;
  $('use-candidate').onclick = () => useSuggestion(item.passage,[item.index]);
  $('edit-candidate').onclick = () => {
    stopPreviewVoice();
    openLine(null,{text:item.text});
    lineTarget = {candidate:item};
    $('line-heading').textContent = 'Edit suggestion';
  };
  $('listen-candidate').onclick = () => {
    if (previewVoice) {stopPreviewVoice();return;}
    const speech = new SpeechSynthesisUtterance(item.text);
    speech.lang = document.documentElement.lang;
    previewVoice = speech;
    $('listen-candidate').textContent = 'Stop';
    const done = () => {
      if (previewVoice === speech) {previewVoice = null;$('listen-candidate').textContent='Listen';}
    };
    speech.onend = done;
    speech.onerror = () => { done();putStatus('Read aloud is unavailable on this device.'); };
    window.speechSynthesis.speak(speech);
  };
  $('candidate-nav').hidden = pending.length < 2;
  $('candidate-count').textContent = (suggestionCursor+1)+' / '+pending.length;
  $('prev-candidate').disabled = suggestionCursor === 0;
  $('next-candidate').disabled = suggestionCursor === pending.length-1;
  $('prev-candidate').onclick = () => {suggestionCursor--;renderSuggestions();};
  $('next-candidate').onclick = () => {suggestionCursor++;renderSuggestions();};
  const group = pending.filter(other=>other.passage.key===item.passage.key);
  const hasSiblings = group.length>1;
  $('use-group').hidden = pending.length < 2;
  $('use-group').textContent = 'Use all '+pending.length+' sentences';
  $('use-group').onclick = () => {
    const changes=[];
    for(const key of new Set(pending.map(option=>option.passage.key))){
      const entries=pending.filter(option=>option.passage.key===key);
      changes.push({key,previous:locks[key] || null});
      recordSuggestion(entries[0].passage,entries,false);
    }
    lastEdit={changes};
    finishSuggestion(item.passage,'Wording added to your story.');
  };
  $('use-candidate').textContent = hasSiblings && item.passage.members.flatMap(member=>sentences(member.text)).length>1 ? 'Add this sentence' : 'Use this sentence';
}

function useSuggestion(passage, indices, editedText) {
  const pending = pendingSuggestions().filter(item=>item.passage.key===passage.key);
  const chosen = pending.filter(item=>indices.includes(item.index));
  if (!chosen.length) {putStatus('The source words changed. Ask for new wording.');return;}
  lastEdit = {key:passage.key,previous:locks[passage.key] || null};
  recordSuggestion(passage,chosen,chosen.length < pending.length,editedText);
  finishSuggestion(passage,'Sentence added to your story.');
}

function recordSuggestion(passage,chosen,partial,editedText) {
  const lines = [...(locks[passage.key]?.lines || [])];
  for (const item of chosen) {
    for (const text of sentences(editedText ?? item.text)) {
      lines.push({text,original:item.text,edited:text!==item.text,fromIndex:item.index});
    }
  }
  lines.sort((a,b)=>a.fromIndex-b.fromIndex);
  locks[passage.key] = {
    members:passage.members, ids:passage.ids, lines,
    preferred:lines.findIndex(line=>line.fromIndex===chosen[0].index),
    // A partial, multi-note passage has no sentence-level alignment. Keep the
    // original notes visible until the speaker chooses the whole passage.
    retainSources:partial && passage.members.flatMap(member=>sentences(member.text)).length>1,
    pendingGroup:partial ? passage : null
  };
}

function finishSuggestion(passage,message) {
  stopPreviewVoice();
  renderAll();changed();
  putStatus(message);
  if (!$('suggestions').hidden) $('use-candidate').focus();
  else {
    const line = Array.from($('passage').querySelectorAll('.story-line')).find(el=>el.dataset.part===passage.key);
    (line || $('tell')).focus();
  }
}
