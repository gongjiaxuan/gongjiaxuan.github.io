'use strict';

const storyExamples = [
  {
    id:'park', title:'Sunday at the park', photo:'park.webp', caption:'The park bench',
    alt:'A wooden bench under a tree beside a sunlit path.',
    lead:'My daughter and I tried to take the same photo Dad took years ago.',
    details:[
      {text:'Dad’s old photo',note:'My sister found a photo of the two of us on a park bench. Dad had taken it when we were small. He’d cut off both our feet.'},
      {text:'the fork in the path',note:'On Sunday my daughter came to look for the bench with me. At the fork I took the long way. I remembered the tree that leaned over the path.'},
      {text:'room for my sister',note:'We found the bench. I sat at one end. Left a space where my sister used to sit.',wording:'I left room on the bench for my sister, just like in the old photo.'},
      {text:'lower the phone',note:'My daughter held up her phone. I told her to tilt it down a bit. She took the picture and sent it to my sister.'},
      {text:'the slippers',note:'My sister sent back a picture of her slippers. Underneath she wrote, “Here are my feet for the empty side.”'}
    ]
  },
  {
    id:'dumplings', title:'The one with fork marks', photo:'dumplings.webp', caption:'The dumpling board',
    alt:'Pleated dumplings on a floured board, with a fork beside one dumpling sealed with fork marks.',
    lead:'Dad picked my dumpling out of a whole plate. I thought I knew why.',
    details:[
      {text:'Sunday lunch',note:'My son came over to make dumplings for Sunday lunch. He got the little pleats right on his second try. I asked him to show me again.'},
      {text:'too much filling',note:'Mine kept opening at one end. Every time I pinched it shut, a bit of cabbage came out the other side.'},
      {text:'a dinner fork',note:'I took a fork. Pressed the edge shut. Four little dents, all the way round.',wording:'I sealed mine with a fork and left four little dents at a time.'},
      {text:'Dad’s plate',note:'At the table Dad went straight for the flat one. I said, “How did you know that one was mine?”'},
      {text:'the first flat',note:'“I didn’t,” he said. “I thought your mum had started making them again.” In their first flat she’d sealed every dumpling with a fork.'},
      {text:'two forks',note:'My son got up and opened the drawer. He put a second fork on the board next to mine.'}
    ]
  },
  {
    id:'booth', title:'Keep the third one', photo:'photo-strip.webp', caption:'The photo strip',
    alt:'Four black-and-white booth photos on a green table. In the third frame, two women are laughing together.',
    lead:'Mum needed one photo for her bus pass. The booth took four.',
    details:[
      {text:'the bus pass',note:'Station photo booth. Mum’s bus pass. I held her coat while she sat down.',wording:'I held Mum’s coat while she sat in the station booth for her bus-pass photo.'},
      {text:'the first flash',note:'One flash. Mum stood up. Then the countdown started again.',wording:'Mum stood up after the first flash, just as the machine started counting down again.'},
      {text:'behind the curtain',note:'My head round the curtain. Where’s the stop button? Another flash. Mum pulled me onto the stool. Both laughing.',wording:'Another flash caught me looking for the stop button, and Mum pulled me onto the stool, laughing with me.'},
      {text:'four little frames',note:'Warm strip in my hand. First frame, Mum. Second, my face coming in sideways. Third, both laughing. Last one, Mum fixing her hair.',wording:'On the warm strip I saw Mum, then my face coming in sideways, then the two of us laughing, then Mum fixing her hair.'},
      {text:'her wallet',note:'First one in the bus-pass envelope. Third one in the clear pocket of Mum’s wallet.',wording:'Mum put the first photo in the bus-pass envelope and kept the third for her wallet.'},
      {text:'the back pocket',note:'Where would the pass go? Mum turned her wallet over. “There’s plenty of room in the back.”',wording:'When I asked where the pass would go, Mum turned her wallet over and said, “There’s plenty of room in the back.”'}
    ]
  }
];

function makeExampleStory(sample) {
  const words = sample.details.map(({text,note}) => ({id:crypto.randomUUID(),text,note,source:'Example detail'}));
  const passages = sample.details.flatMap((detail,index) => {
    if (!detail.wording) return [];
    const word = words[index];
    return [{key:'draft-'+crypto.randomUUID(), ids:[word.id], members:[{key:word.id,text:word.note}],
      text:detail.wording, prepared:true, type:'event'}];
  });
  return {version:2,example:true,title:sample.title,words,focusId:'',feelings:{first:'',later:''},length:'story',
    locks:{},generated:{story:{passages}},photo:sample.photo,photoLabel:sample.caption,illustration:'',displayed:'photo'};
}

// Earlier saved park stories stored time, person and place as separate tiles.
function exampleScene(words) {
  const when=words.find(w=>w.kind==='time'), who=words.find(w=>w.kind==='person'), where=words.find(w=>w.kind==='place');
  let intro='';
  if(where) intro=(who?'My daughter and I':'I')+' went to the park';
  else if(who) intro='I was with my daughter';
  if(when && intro) intro=(words[0]===when?'On Sunday, '+intro[0].toLowerCase()+intro.slice(1):intro+' on Sunday').replace(/, i /,', I ');
  else if(when) intro='I remember Sunday';
  return intro ? intro+'.' : '';
}
