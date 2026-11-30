'use strict';

function presentation(item, wordsRevealed, pictureRevealed) {
  const lead=$('lead').value;
  const hasImage=Boolean(item.picture);
  const voiceFirst=lead==='voice' && Boolean(item.voice);
  const waitForWords=(hasImage && (item.holdWords || lead==='photo')) || voiceFirst;
  const showText=!waitForWords || wordsRevealed;
  const waitForPicture=voiceFirst || (lead==='words' && item.text && !item.holdWords);
  return {showText,showImage:!waitForPicture || pictureRevealed};
}

function sharingState(item) {
  return presentation(item,revealedWords.has(item.id),revealedPictures.has(item.id));
}

function renderTellPreview(){
  const item=moments[activeMoment];
  $('tell-title').textContent=$('story-title').value || 'My story';
  $('lead').disabled=!item;
  if(!item){
    $('preview-picture').hidden=true;
    return;
  }
  const {showImage,showText}=presentation(item,false,false);
  paintCue($('preview-content'),showImage?item:{...item,picture:''},false,showText);
  $('preview-picture').hidden=showImage || !item.picture;
  $('preview-reveal').hidden=showText || !item.text;
}
$('preview-picture').onclick=()=>{
  paintCue($('preview-content'),moments[activeMoment],false,$('preview-reveal').hidden);
  $('preview-picture').hidden=true;
};
$('lead').onchange=()=>{renderTellPreview();changed();};
$('add-material').onclick=()=>{showPanel('materials');$('mh').tabIndex=-1;$('mh').focus();};
$('copy-moment').onclick=()=>{
  const item=moments[activeMoment];
  if(!item)return;
  moments.splice(activeMoment+1,0,{...item,id:crypto.randomUUID()});
  activeMoment++;
  planChange('Moment duplicated.');
  $('moment-list').children[activeMoment].firstElementChild.focus();
};
$('back-board').onclick=()=>$('moment-list').children[activeMoment]?.firstElementChild.focus();

function setBoardView(layout){
  $('moment-list').dataset.view=layout;
  for(const mode of ['board','list'])$('view-'+mode).setAttribute('aria-pressed',String(mode===layout));
}
$('view-board').onclick=()=>setBoardView('board');
$('view-list').onclick=()=>setBoardView('list');
setBoardView('board');

function renderStudioSelection(){
  const item=moments[activeMoment];
  $('moment-count').textContent=moments.length+' '+(moments.length===1?'moment':'moments');
  $('inspector').hidden=!item && !removedMoment;
  $('inspect-heading').textContent=item?'Moment '+(activeMoment+1):'Story changes';
  $('inspect-content').replaceChildren();
  if(item){
    const thumb=cueImage(item,true);
    if(thumb)$('inspect-content').append(thumb);
    const line=document.createElement('p');
    line.dir='auto';line.textContent=cueLabel(item);
    $('inspect-content').append(line);
  }
  const thumbs=$('detail-thumbs');
  thumbs.replaceChildren();
  moments.forEach((moment,index)=>{
    if(!moment.region || moment.picture!==currentPicture())return;
    const tile=button('',()=>{
      activeMoment=index;renderMoments();
      thumbs.querySelector('[aria-pressed=true]')?.focus();
    });
    const words=document.createElement('span');
    words.textContent=moment.text || 'Detail '+(index+1);
    tile.append(cueImage(moment,true),words);
    tile.setAttribute('aria-pressed',String(index===activeMoment));
    thumbs.append(tile);
  });
  $('detail-shelf').hidden=!thumbs.childElementCount;
}
for(const action of ['examples-open','new-open','shelf-open','text-size','disconnect']){
  $(action).addEventListener('click',()=>$('session-menu').open=false);
}
for(const action of ['copy-moment','drop-moment']){
  $(action).addEventListener('click',()=>$('other-moment-actions').open=false);
}
$('text-size').onclick=()=>{
  const large=document.documentElement.classList.toggle('large-type');
  $('text-size').setAttribute('aria-pressed',String(large));
};
