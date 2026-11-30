const scale = ['very bad','bad','okay','good','very good'];
function renderFeelings(second=Boolean(feelings.later)) {
  const box=document.getElementById('feeling-tracks');
  box.replaceChildren(feelingTrack({id:'first',label:second?'Earlier':'Feeling'}));
  if(second){
    box.append(feelingTrack({id:'later',label:'Later'}));
  }else{
    box.append(button('My feeling changed',()=>{
      renderFeelings(true);
      box.querySelectorAll('input[type=range]')[1].focus();
    },'utility'));
  }
}
function feelingTrack({id, label}) {
  const group = document.createElement('fieldset');
  const legend = document.createElement('legend');
  legend.textContent = label;
  const output = document.createElement('output');
  const range = document.createElement('input');
  range.type = 'range'; range.min = 0; range.max = 4; range.step = 1;
  range.setAttribute('aria-label', label + ' feeling');
  const faceScale = document.createElement('div');
  faceScale.className = 'face-scale';
  const faces = scale.map((word, index) => {
    const slot = document.createElement('span');
    slot.className = 'face-slot';
    slot.setAttribute('aria-hidden', 'true');
    const face = document.createElement('span');
    face.className = 'pict face';
    face.style.setProperty('--frame', 6 + index);
    slot.append(face);
    return slot;
  });
  faceScale.append(...faces, range);
  const own = document.createElement('input');
  own.type = 'text'; own.maxLength = 40; own.hidden = true;
  own.setAttribute('aria-label', label + ' in my own words');
  const actions = document.createElement('div'); actions.className = 'track-actions';
  const custom = button('My own word', () => {
    own.hidden = !own.hidden;
    custom.setAttribute('aria-expanded', String(!own.hidden));
    custom.textContent = own.hidden ? 'My own word' : 'Done';
    if (!own.hidden) { own.value = feelings[id]; own.focus(); own.select(); }
  }, 'utility');
  custom.setAttribute('aria-expanded','false');
  const clear = button(id==='later'?'Remove later feeling':'Clear', () => {
    feelings[id]=''; own.value=''; sync(); materialsChanged();
    if(id==='later'){renderFeelings(false);document.querySelector('#feeling-tracks > button').focus();}
  }, 'utility');
  function sync() {
    const word = feelings[id];
    const index = scale.indexOf(word);
    output.textContent = word || 'Not set';
    output.classList.toggle('sr-only', !word || index >= 0);
    const position=index>=0?index:null;
    range.value = position ?? 2;
    faces.forEach((face, index) => face.classList.toggle('current', index === position));
    range.setAttribute('aria-valuetext', word || 'Not set');
    clear.disabled = !word && id!=='later';
  }
  function selectPoint() { feelings[id] = scale[Number(range.value)]; own.value=feelings[id]; sync(); materialsChanged(); }
  range.addEventListener('input', selectPoint);
  range.addEventListener('click', selectPoint);
  range.addEventListener('keydown', e => {
    if (e.key==='Enter' || e.key===' ') { e.preventDefault(); selectPoint(); }
  });
  own.addEventListener('input', () => { feelings[id] = own.value.trim(); sync(); materialsChanged(); });
  sync();
  actions.append(custom,clear);
  group.append(legend,output,faceScale,actions,own);
  return group;
}
