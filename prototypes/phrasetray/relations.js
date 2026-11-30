'use strict';

// A telling choice and a claim about an occasion are independent.
// Both attach to stable moment IDs. Positions in the story are only for display.
const storyPairs = (() => {
  const groupingLabels={together:'Tell together',separate:'Tell separately',unsure:'Decide later'};
  const offerLabels={
    try_together:'Try telling these two as a pair?',
    try_separate:'Would you like to tell these separately?',
    ask_occasion:'Do you remember if these were on the same occasion?'
  };
  let records=[];
  let lastChange=null;
  let selection=[], draftOffer=null, requestNumber=0;
  let tellPair;
  const key=ids=>JSON.stringify([...ids].sort());
  const byId=id=>moments.find(moment=>moment.id===id);
  function restore(saved) {
    records=Array.isArray(saved)?saved.filter(item=>Array.isArray(item?.ids) && item.ids.length===2 && item.ids[0]!==item.ids[1] && item.ids.every(byId)):[];
    lastChange=null;
    selection=[];
    requestNumber++;
  }
  function prune() {
    records=records.filter(item=>item.ids.every(byId));
    lastChange=null;
  }
  function removeFor(id) {
    const links=records.filter(item=>item.ids.includes(id));
    records=records.filter(item=>!item.ids.includes(id));
    lastChange=null;
    return links;
  }
  function restoreRemoved(links) {
    records.push(...(links||[]).filter(item=>item.ids.every(byId)));
  }
  function card(item) {
    const box=document.createElement('span');
    box.className='pair-card';
    const index=moments.indexOf(item);
    const marker=document.createElement('span');
    marker.className='pair-number';
    marker.textContent=String(index+1);
    box.append(marker);
    const image=cueImage(item,true);
    if(image)box.append(image);
    const words=document.createElement('span');
    words.dir='auto';words.textContent=cueLabel(item);
    box.append(words);
    return box;
  }
  function choose() {
    const first=moments[activeMoment];
    if(!first || moments.length<2)return;
    selection=[first.id];
    $('pair-heading').textContent='Choose another moment';
    $('pair-cards').replaceChildren(card(first));
    $('pair-form').hidden=true;
    $('pair-choices').hidden=false;
    $('pair-choices').replaceChildren(...moments.filter(item=>item!==first).map(item=>{
      const option=button('',()=>edit(first.id,item.id));
      option.append(card(item));
      return option;
    }));
    $('pair-dialog').showModal();
    $('pair-choices').querySelector('button').focus();
  }
  function edit(first,second) {
    requestNumber++;
    selection=[first,second];
    const record=records.find(link=>key(link.ids)===key(selection));
    $('pair-remove').hidden=!record;
    draftOffer=record?.offer ? {...record.offer} : null;
    $('pair-heading').textContent='Two moments';
    $('pair-cards').replaceChildren(...selection.map(id=>card(byId(id))));
    $('pair-choices').hidden=true;
    $('pair-form').hidden=false;
    for(const input of $('pair-decision').querySelectorAll('input'))input.checked=input.value===record?.grouping;
    $('pair-occasion').value=record?.occasion||'';
    $('pair-memory').value=record?.memory||'';
    $('pair-note').value=record?.note||'';
    $('pair-details').open=Boolean(record?.occasion || record?.memory || record?.note);
    $('pair-help').open=Boolean(draftOffer?.status==='suggested');
    $('pair-ask').disabled=!openAI.connected() || !selection.every(id=>byId(id).text?.trim());
    $('pair-status').textContent=!openAI.connected()?'AI is disconnected.':!selection.every(id=>byId(id).text?.trim())?'Both moments need words for an AI suggestion.':'';
    renderOffer();
    if(!$('pair-dialog').open)$('pair-dialog').showModal();
    ($('pair-decision').querySelector(':checked') || $('pair-decision').querySelector('input')).focus();
  }
  function renderOffer() {
    const history=$('offer-history');
    const responses={accepted:'You tried it.',rejected:'You dismissed it.',revised:'You chose a different option.'};
    history.hidden=!responses[draftOffer?.status];
    history.textContent=history.hidden?'':('Earlier AI suggestion: “'+offerLabels[draftOffer.kind]+'” '+responses[draftOffer.status]);
    $('pair-offer').hidden=!draftOffer || draftOffer.status!=='suggested';
    $('offer-text').textContent=offerLabels[draftOffer?.kind]||'';
    $('offer-use').textContent=draftOffer?.kind==='ask_occasion'?'Answer question':'Try this';
  }
  function resetRequest() {
    requestNumber++;
    selection=[];
    draftOffer=null;
  }
  function render() {
    $('pair-moment').hidden=moments.length<2;
    $('undo-relation').hidden=!lastChange;
    const active=moments[activeMoment];
    const links=active?records.filter(record=>record.ids.includes(active.id)):[];
    $('related-moments').hidden=!links.length;
    const list=$('related-list');
    list.replaceChildren();
    for(const link of links) {
      const other=byId(link.ids.find(id=>id!==active.id));
      if(!other)continue;
      const row=document.createElement('div');
      row.className='saved-pair';
      row.dataset.decision=link.grouping||'open';
      const review=button('',()=>edit(active.id,other.id));
      const tag=document.createElement('span');
      tag.className='relation-state';
      tag.textContent=groupingLabels[link.grouping] || (link.offer?.status==='suggested'?'AI suggestion':'Review pair');
      const duo=document.createElement('span');
      duo.className='pair-members';
      for(const member of moments.filter(item=>link.ids.includes(item.id))){
        const memberCard=card(member);
        duo.append(memberCard);
      }
      review.append(tag,duo);
      row.append(review);
      if(link.grouping==='together'){
        row.append(button('Tell these two',()=>tellPair(moments.filter(item=>link.ids.includes(item.id))),'pair-play'));
      }
      list.append(row);
    }
  }
  function bind(play) {
    tellPair=play;
    $('pair-moment').onclick=choose;
    $('pair-close').onclick=()=>$('pair-dialog').close();
    $('pair-dialog').onclose=resetRequest;
    $('pair-ask').onclick=async()=>{
      const ticket=++requestNumber;
      $('pair-ask').disabled=true;
      $('pair-status').textContent='Getting a suggestion…';
      try{
        const type=await openAI.request('pair',{captions:selection.map(id=>byId(id).text)});
        if(ticket!==requestNumber || !$('pair-dialog').open)return;
        if(type==='none'){
          draftOffer=null;
          $('pair-status').textContent='No suggestion. You can leave the connection open.';
        }else{
          draftOffer={kind:type,status:'suggested'};
          $('pair-status').textContent='';
        }
        renderOffer();
      }catch(error){if(ticket===requestNumber)$('pair-status').textContent=error.message;}
      finally{if(ticket===requestNumber)$('pair-ask').disabled=!openAI.connected();}
    };
    $('offer-use').onclick=()=>{
      if(!draftOffer)return;
      if(draftOffer.kind==='ask_occasion') {
        $('pair-details').open=true;
        $('pair-occasion').focus();
      }else{
        const value=draftOffer.kind==='try_together'?'together':'separate';
        const control=$('pair-decision').querySelector('input[value="'+value+'"]');
        control.checked=true;control.focus();
      }
      draftOffer.status='accepted';
      $('pair-status').textContent='Save when ready.';
      renderOffer();
    };
    $('offer-dismiss').onclick=()=>{
      draftOffer.status='rejected';renderOffer();
      $('pair-status').textContent='Suggestion dismissed.';
      $('pair-ask').focus();
    };
    $('pair-decision').onchange=()=>{
      if(draftOffer?.status!=='accepted' || draftOffer.kind==='ask_occasion')return;
      const expected=draftOffer.kind==='try_together'?'together':'separate';
      if($('pair-decision').querySelector(':checked')?.value!==expected){
        draftOffer.status='revised';
        renderOffer();
      }
    };
    $('pair-form').onsubmit=event=>{
      event.preventDefault();
      const id=key(selection);
      const previous=records.find(item=>key(item.ids)===id);
      const record={ids:[...selection].sort(),grouping:$('pair-decision').querySelector(':checked')?.value||'',
        occasion:$('pair-occasion').value,memory:$('pair-memory').value,note:$('pair-note').value.trim(),offer:draftOffer?{...draftOffer}:null};
      const keep=record.grouping || record.occasion || record.memory || record.note || record.offer;
      if(keep || previous){
        records=records.filter(item=>key(item.ids)!==id);
        if(keep)records.push(record);
        lastChange={id,previous};
      }
      $('pair-dialog').close();
      if(keep || previous)planChange('Pair saved.');
      $('pair-moment').focus();
    };
    $('pair-remove').onclick=()=>{
      const id=key(selection), previous=records.find(link=>key(link.ids)===id);
      if(!previous)return;
      lastChange={id,previous};
      records=records.filter(link=>link!==previous);
      $('pair-dialog').close();
      planChange('Pair removed. Both moments are still in your story.');
      $('undo-relation').focus();
    };
    $('undo-relation').onclick=()=>{
      if(!lastChange)return;
      records=records.filter(item=>key(item.ids)!==lastChange.id);
      if(lastChange.previous)records.push(lastChange.previous);
      lastChange=null;
      planChange('Pair edit undone.');
      $('pair-moment').focus();
    };
  }
  function wordsChanged(id) {
    for(const record of records)if(record.ids.includes(id))record.offer=null;
    if(lastChange?.previous?.ids.includes(id))lastChange.previous.offer=null;
  }
  function partners(id) {
    return new Set(records.filter(link=>link.grouping==='together' && link.ids.includes(id))
      .flatMap(link=>link.ids.filter(other=>other!==id)));
  }
  return {restore,prune,removeFor,restoreRemoved,wordsChanged,partners,records:()=>records,render,bind};
})();
