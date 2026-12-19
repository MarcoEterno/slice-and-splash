'use strict';
const gallery=[
  {name:'The Fig',src:'assets/fig.webp',turn:-1,focus:[.39,.44],title:'Ma quanto sono',shout:[.825,.515]},
  {name:'Power Nap',label:'Scuola veneta',title:'Natura morta',src:'assets/nap.webp',focus:[.325,.099],faceRadii:[.084,.071]}, // Andrea
  {name:'Checking In',label:'Olio su divano',title:'Amministratore Adagiato, Domestic Edition',src:'assets/sofa.webp',focus:[.74,.245],faceRadii:[.068,.059]}, // Marco
  {name:'The Blanket',label:'Rinascimento domestico',title:'La Madonna dello stendino',src:'assets/blanket.webp',focus:[.48,.131],faceRadii:[.081,.067]}, // Massimo
  {name:'Cipollino',label:'CEO & CO-FOUNDER @ PAN\u00a0DI\u00a0ZENZERO\u00a0S.R.L. · BAKING\u00a0AGI',title:'Grinder of the Month',lang:'en',src:'assets/gingerbread.webp',focus:[.53,.32]},
  {name:'Coffee Break',label:'Espressismo italiano',title:'Il quinto caffè',src:'assets/coffee.webp',focus:[.5,.467],faceRadii:[.081,.085]} // Francesca
];
const stage=$('#stage'),screenCanvas=$('#action'),ctx=screenCanvas.getContext('2d');
const noButton=$('#no');
const modal=$('dialog'),content=$('#content');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const fruits=[],bits=[],trail=[];
const splashes=[];
const faceBag=[];
const COMBO_TIME=.78, BONUS=10, FACE_BONUS=3, SLOW_TIME=1.8;
let rottenHits,wave,combo,lastHit,bonusHit,nextGold,slowLeft,elapsed;
let swipeHits,firstCut,trisAt,trisCount;
let marcoAge,goldBlast;
const MASSIMO=FIRST_FACE+4;
const INTERN_AFTER_SLICE=2;
const announcer=new Audio('assets/intern.mp3');
let internAge=0,internLeft=0;
let mode='home',source,current,score=0,ending=0,clock=0,nextWave=0;
let W,H,size,lastFrame,activePointer=null,sound=true,audio,effects;
const unlocked=new Set();
try{
  sound=localStorage.getItem('slice-sound')!=='off';
  for(const art of gallery)if(localStorage.getItem('painted-'+art.name))unlocked.add(art);
}catch{}

function audioOn(){
  if(!sound)return;
  try{
    audio ||= new (window.AudioContext||window.webkitAudioContext)();
    if(!effects){
      effects=audio.createGain();
      effects.connect(audio.destination);
    }
    if(audio.state==='suspended')audio.resume();
  }catch{}
}
function note(pitch,delay=0){
  if(!audio||!sound)return;
  const t=audio.currentTime+delay, osc=audio.createOscillator(),vol=audio.createGain();
  osc.type='sine';osc.frequency.setValueAtTime(pitch*.85,t);
  osc.frequency.exponentialRampToValueAtTime(pitch,t+.025);
  vol.gain.setValueAtTime(0,t);vol.gain.linearRampToValueAtTime(.12,t+.012);
  vol.gain.exponentialRampToValueAtTime(.0001,t+.38);
  osc.connect(vol).connect(effects);osc.start(t);osc.stop(t+.4);
}
let juiceNoise;
function splish(special){
  if(!audio||!sound)return;
  if(!juiceNoise){
    juiceNoise=audio.createBuffer(1,Math.floor(audio.sampleRate*.32),audio.sampleRate);
    const data=juiceNoise.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=random(-1,1);
  }
  const noise=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
  const t=audio.currentTime;
  noise.buffer=juiceNoise;filter.type='bandpass';
  filter.frequency.setValueAtTime(random(2200,3600),t);
  filter.frequency.exponentialRampToValueAtTime(380,t+.21);
  gain.gain.setValueAtTime(.001,t);gain.gain.linearRampToValueAtTime(special ? .32 : .2,t+.012);
  gain.gain.exponentialRampToValueAtTime(.001,t+(special ? .31 : .21));
  noise.connect(filter).connect(gain).connect(effects);noise.start();
}

// Cache the mixed effects so dense swipes only need one source per hit.
const hitBuffers=new Map();
function playHit(render){
  if(!audio||!sound)return;
  if(!hitBuffers.has(render))hitBuffers.set(render,render(audio.sampleRate));
  const source=audio.createBufferSource();
  source.buffer=hitBuffers.get(render);
  source.playbackRate.value=random(.92,1.08);
  source.connect(effects);
  source.start();
  return source;
}
function faceSplat(rate){
  const buffer=audio.createBuffer(1,Math.ceil(rate*.32),rate);
  const data=buffer.getChannelData(0);
  // A low slap and a spray of noise that quickly loses its high end.
  let spray=0,phase=0;
  for(let i=0;i<data.length;i++){
    const t=i/rate;
    spray+=(random(-1,1)-spray)*(.14+.62*Math.exp(-32*t));
    phase+=2*Math.PI*(85+245*Math.exp(-65*t))/rate;
    data[i]=Math.min(1,t/.002)*(.29*Math.sin(phase)*Math.exp(-39*t)+.47*spray*Math.exp(-18*t));
  }
  // Overlapping bubbles rise in pitch as they pop, then scatter into small drops.
  for(let j=0;j<35;j++){
    const delay=.009+.21*(j/35)**2+random(0,.012);
    const hz=random(230,750)+j*22,life=random(.022,.065);
    const level=random(.065,.14)*(1-.55*j/35);
    const start=Math.floor(delay*rate);
    for(let k=0;k<life*rate;k++){
      const t=k/rate,u=t/life;
      data[start+k]+=level*Math.sin(2*Math.PI*hz*t*(1+.58*u))*Math.min(1,t/.0015)*(1-u)**3;
    }
  }
  return buffer;
}
function rottenBuzz(rate){
  const buffer=audio.createBuffer(1,Math.ceil(rate*.55),rate);
  const data=buffer.getChannelData(0);
  // Two beating, falling buzzes give the penalty a rough, failing-motor sound.
  let phase=0,grit=0;
  for(let i=0;i<data.length;i++){
    const t=i/rate;
    phase+=2*Math.PI*(74+156*Math.exp(-6*t))/rate;
    grit+=.24*(random(-1,1)-grit);
    const buzz=Math.sin(phase)+.72*Math.sin(phase*1.12);
    const envelope=Math.min(1,t/.005)*Math.min(1,(.55-t)/.22);
    data[i]=envelope*(.17*Math.tanh(2*buzz)+.56*grit*Math.exp(-12*t));
  }
  return buffer;
}
function atomicBoom(rate){
  const duration=BLAST_TIME*.92;
  const buffer=audio.createBuffer(1,Math.ceil(rate*duration),rate);
  const data=buffer.getChannelData(0);
  // A sharp crack, a falling pressure thump and the rolling tail of the blast.
  let phase=0,rumble=0;
  for(let i=0;i<data.length;i++){
    const t=i/rate,noise=random(-1,1);
    phase+=2*Math.PI*(46+142*Math.exp(-21*t))/rate;
    rumble+=(noise-rumble)*(.036+.32*Math.exp(-12*t));
    const thump=.55*Math.sin(phase)*Math.exp(-6*t);
    const roar=rumble*(1.1+.4*Math.sin(24*t))*Math.exp(-2.2*t);
    data[i]=Math.min(1,t/.003,(duration-t)/.3)*Math.tanh(thump+roar+.55*noise*Math.exp(-24*t));
  }
  return buffer;
}
function soundIcon(){
  $('#sound use').setAttribute('href',sound?'#volume':'#muted');
  $('#sound').ariaLabel=sound?'Mute sound':'Enable sound';
  $('#sound').title=$('#sound').ariaLabel;
}
soundIcon();
$('#sound').onclick=()=>{
  sound=!sound;
  if(!sound){announcer.pause();goldBlast?.boom?.stop()}
  try{localStorage.setItem('slice-sound',sound?'on':'off')}catch{}
  soundIcon();audioOn();note(660);
};

function resize(){
  const w=stage.clientWidth,h=stage.clientHeight;
  if(w===W&&h===H)return;
  resetNo();
  for(const f of fruits){
    if(f.kind===GOLD_FACE){f.tail.length=0;continue}
    f.x*=w/W;f.y*=h/H;f.vx*=w/W;f.vy*=h/H;f.g*=h/H;
  }
  W=w;H=h;size=Math.max(64,Math.min(W*.217,H*.205,146));
  const ratio=Math.min(devicePixelRatio||1,2);
  spriteCache.clear();
  screenCanvas.width=W*ratio;screenCanvas.height=H*ratio;
  screenCanvas.style.width=W+'px';screenCanvas.style.height=H+'px';
  ctx.setTransform(ratio,0,0,ratio,0,0);
  fitPainting();decorate();
  release();
}
function fitPainting(){
  const ratio=Math.min(W/paint.width,H/paint.height);
  paint.style.width=paint.width*ratio+'px';paint.style.height=paint.height*ratio+'px';
}
function view(next){
  mode=next;
  internLeft=0;announcer.pause();
  if(next==='home'||next==='game')resetNo();
  goldBlast?.boom?.stop();goldBlast=null;
  document.querySelectorAll('.confetti').forEach(el=>el.remove());
  for(const id of ['home','game','finish'])$('#'+id).hidden=next!==id;
  for(const id of ['progress','stop'])$('#'+id).hidden=next!=='game';
  $('#collection').hidden=true;
  $('#info').hidden=next!=='finish';
  release();
}
function progress(){
  $('#total').textContent=score+' / '+STROKES;
  $('.meter div').style.width=(100*score/STROKES)+'%';
}
async function begin(art){
  if(modal.open)modal.close();
  audioOn();
  try{
    const [,target]=await Promise.all([ready,artwork(art,{deferShout:true})]);
    current=art;source=target;
  }catch{
    popup('Couldn’t load artwork','<p>Try another picture or reopen the game.</p>');
    return;
  }
  fruits.length=bits.length=splashes.length=0;score=ending=clock=0;nextWave=.12;
  rottenHits=wave=combo=0;lastHit=bonusHit=-Infinity;
  swipeHits=trisCount=0;firstCut=trisAt=-Infinity;
  elapsed=0;
  tourism.reset();
  nextGold=random(7,8.5);
  slowLeft=0;
  marcoAge=Infinity;$('#marco').hidden=true;
  preparePaint(source,art.focus,art.faceRadii);fitPainting();progress();
  view('game');note(392);note(523,.12);
  lastFrame=performance.now();
  cancelAnimationFrame(animation);
  animation=requestAnimationFrame(tick);
}
const fruitTips=$('#fruit-tips');
const messages=[
  'Lo sapevi bisogna mangiare 5 porzioni di frutta al giorno?',
  'Dai! Solo un frutto',
  'Non fare così!',
  'Lo so che la vuoi!',
  'Mangia la frutta! 👿'
];
const flightAt=6;
let refusals=0, flightFrame;
function showTip(attempt){
  const message=messages[(attempt-3)/2];
  if(!message)return;
  const tip=document.createElement('div');
  tip.textContent=message;
  fruitTips.append(tip);
  setTimeout(()=>tip.remove(),4500);
}
function noCeiling(){
  const header=$('header').getBoundingClientRect().bottom;
  const tips=fruitTips.childElementCount?fruitTips.getBoundingClientRect().bottom:0;
  return Math.max(header,Math.min(tips,H*.58))+12;
}
function flyNo(slot,x,y,top,scale){
  cancelAnimationFrame(flightFrame);
  const step=refusals-flightAt;
  const speed=Math.min(1100,Math.min(W,H)*.38*1.28**step);
  const angle=random(.38,1.14);
  let vx=Math.cos(angle)*speed*(x<W/2?1:-1);
  let vy=Math.sin(angle)*speed*(y<H/2?1:-1);
  const padX=(1-scale)*slot.width/2,padY=(1-scale)*slot.height/2;
  const left=8-padX,right=W-slot.width-left;
  const lower=H-slot.height-8+padY;
  let upper=top-padY, count=fruitTips.childElementCount;
  let previous=performance.now();
  function move(now){
    const dt=Math.min(.04,(now-previous)/1000);
    previous=now;
    if(!modal.open){
      if(count!==fruitTips.childElementCount){
        count=fruitTips.childElementCount;
        upper=noCeiling()-padY;
      }
      x+=vx*dt;y+=vy*dt;
      if(x<=left||x>=right)vx=-vx;
      if(y<=upper||y>=lower)vy=-vy;
      x=Math.max(left,Math.min(right,x));
      y=Math.max(upper,Math.min(lower,y));
      noButton.style.translate=(x-slot.left)+'px '+(y-slot.top)+'px';
    }
    flightFrame=requestAnimationFrame(move);
  }
  flightFrame=requestAnimationFrame(move);
}
const startButton=$('#start');
let pressedYes, cursor, chaseFrame, startOrigin;
view('home');
// Only a press that started on this same Sì can activate it.
stage.addEventListener('pointerdown',e=>{
  pressedYes=null;
  if(mode!=='home'||!e.isPrimary)return;
  pressedYes=e.target.closest('.answers .primary');
},true);
stage.addEventListener('pointercancel',()=>{pressedYes=null});
startButton.onclick=e=>{
  const intentional=e.detail===0||pressedYes===e.currentTarget;
  pressedYes=null;
  if(intentional)begin(gallery.find(art=>!unlocked.has(art))||gallery[0]);
};
function trackCursor(e){
  if(mode!=='home'||modal.open||!e.isPrimary)return;
  cursor={x:e.clientX,y:e.clientY};
  if(refusals>=5&&!reduce&&!chaseFrame)chaseFrame=requestAnimationFrame(chase);
}
stage.addEventListener('pointermove',trackCursor);
stage.addEventListener('pointerdown',trackCursor);

function chase(){
  chaseFrame=0;
  if(!cursor||mode!=='home'||modal.open)return;
  // One leader and a trailing ring, with room for the header at the top.
  const buttons=document.querySelectorAll('.answers .primary');
  const {width:w,height:h}=startOrigin;
  const top=$('header').getBoundingClientRect().bottom+8;
  const rx=Math.min(w*1.12,(W-w-16)/2);
  const ry=Math.min(h*1.32,(H-top-h-8)/2);
  const cx=Math.max(rx+8,Math.min(W-w-rx-8,cursor.x-w/2));
  const cy=Math.max(top+ry,Math.min(H-h-ry-8,cursor.y-h/2));
  buttons.forEach((b,i)=>{
    const angle=(i-1)*Math.PI*2/Math.max(1,buttons.length-1);
    const x=i?cx+rx*Math.cos(angle):Math.max(8,Math.min(W-w-8,cursor.x-w/2));
    const y=i?cy+ry*Math.sin(angle):Math.max(top,Math.min(H-h-8,cursor.y-h/2));
    const left=i?parseFloat(b.style.left):startOrigin.left;
    const upper=i?parseFloat(b.style.top):startOrigin.top;
    b.style.transition='translate '+(320+i*65)+'ms ease-out,background .18s';
    b.style.translate=(x-left)+'px '+(y-upper)+'px';
  });
}

// Keep the original slot in the layout so that Sì never moves under a tap.
function resetNo(){
  noButton.getAnimations().forEach(animation=>animation.cancel());
  noButton.style.translate='';
  noButton.style.scale='';
  refusals=0;
  pressedYes=cursor=startOrigin=null;
  cancelAnimationFrame(chaseFrame);
  chaseFrame=0;
  startButton.removeAttribute('style');
  cancelAnimationFrame(flightFrame);
  fruitTips.replaceChildren();
  document.querySelectorAll('.extra-yes').forEach(button=>button.remove());
}
function dodgeNo(event){
  if(mode!=='home'||modal.open)return;
  const slot=$('.no-slot').getBoundingClientRect();
  // Ignore the bounce transform when placing the replacement.
  noButton.getAnimations().forEach(animation=>animation.cancel());
  const old=noButton.getBoundingClientRect();
  const copies=[...document.querySelectorAll('.extra-yes')];
  const avoid=['.edition','#question','#start'].map(s=>$(s).getBoundingClientRect());
  showTip(refusals+1);
  const top=noCeiling();
  const bottom=H-slot.height-24;
  const left=Math.max(14,$('header').getBoundingClientRect().left);
  const right=W-left-slot.width;
  const farEnough=(x,y)=>Math.abs(x-old.left)>slot.width+15||Math.abs(y-old.top)>slot.height+15;
  // Sample all parts of the viewport, including the corners on small phones.
  const spots=[];
  for(let i=0;i<=8;i++)for(let j=0;j<=8;j++){
    const x=left+(right-left)*i/8,y=top+(bottom-top)*j/8;
    if(!farEnough(x,y))continue;
    if(avoid.some(r=>x<r.right+12&&x+slot.width>r.left-12&&y<r.bottom+12&&y+slot.height>r.top-12))continue;
    spots.push({x,y});
  }
  if(!spots.length)return;
  // When the screen fills up, make room by retiring the oldest copies.
  const occupied=copies.map(button=>button.getBoundingClientRect());
  let free=spots;
  for(let i=copies.length-1;i>=0;i--){
    const r=occupied[i];
    const remaining=free.filter(({x,y})=>x>=r.right+8||x+slot.width<=r.left-8||
      y>=r.bottom+8||y+slot.height<=r.top-8);
    if(!remaining.length){
      copies.slice(0,i+1).forEach(button=>button.remove());
      break;
    }
    free=remaining;
  }
  const {x,y}=free[Math.floor(Math.random()*free.length)];
  const yes=$('#start').cloneNode(true);
  yes.removeAttribute('id');
  yes.removeAttribute('style');
  yes.classList.add('extra-yes');
  // Keep the full-size replacement centered on the shrinking No.
  yes.style.left=(old.left+(old.width-slot.width)/2)+'px';
  yes.style.top=(old.top+(old.height-slot.height)/2)+'px';
  yes.onclick=$('#start').onclick;
  $('.answers').append(yes);
  refusals++;
  const scale=Math.max(.10,.74**Math.max(0,refusals-10));
  noButton.style.scale=String(scale);
  if(refusals===5)startOrigin=startButton.getBoundingClientRect();
  if(event.pointerType)trackCursor(event);
  if(copies.length>=11)copies[0].remove();
  noButton.style.translate=(x-slot.left)+'px '+(y-slot.top)+'px';
  if(refusals>=flightAt&&!reduce){
    flyNo(slot,x,y,top,scale);
  }else if(!reduce)noButton.animate([
    {transform:'scale(.72) rotate(-9deg)'},{transform:'scale(1.09) rotate(4deg)'},{transform:'none'}
  ],{duration:240,easing:'ease-out'});
}
// Keep a moving No under the same press until the click is delivered.
noButton.onpointerdown=e=>{
  if(e.isPrimary&&e.button===0)noButton.setPointerCapture(e.pointerId);
};
noButton.onclick=dodgeNo;
function showArt(art,c,complete=false){
  current=art;source=c;
  $('#finish').className=art.name==='Cipollino'?'cipollino':'';
  $('#save').ariaLabel=$('#save').title='Save painting';
  $('#greeting').textContent=art.title;
  $('#artname').lang=$('#greeting').lang=art.lang||'it';
  $('#artname').hidden=!art.label;
  $('#artname').textContent=art.label||'';
  $('#frame').replaceChildren(c);
  const next=gallery[gallery.indexOf(art)+1]||gallery.find(a=>!unlocked.has(a));
  const gift=complete||!next;
  $('#save').hidden=true;
  $('#ask').hidden=gift;
  $('#replay').innerHTML=gift?'<svg><use href="#gift"/></svg>Open gift':'Sì';
  $('#replay').onclick=gift?openGift:()=>begin(next);
  view('finish');
}
function win(){
  const freshSet=unlocked.size===gallery.length-1&&!unlocked.has(current);
  unlocked.add(current);
  if(gallery.includes(current)){
    try{localStorage.setItem('painted-'+current.name,'yes')}catch{}
  }
  const chord=[523,659,784,1046];
  chord.forEach((freq,i)=>note(freq,i*.13));
  if(current.shout)shout(source,current.shout);
  showArt(current,source,freshSet);
  if(!reduce)celebrate();
}

function popup(title,html){
  $('#heading').textContent=title;
  content.innerHTML=html;
  release();
  modal.showModal();
}
const fruitOver=$('#fruit-over');
fruitOver.oncancel=e=>e.preventDefault();
$('#retry').onclick=()=>{
  fruitOver.close();
  begin(current);
};
function loseRound(){
  mode='losing';
  announcer.pause();
  release();
  tourism.reset();
  $('#marco').hidden=true;
}
function pause(){
  if(modal.open||mode!=='game'||ending)return;
  announcer.pause();
  goldBlast?.boom?.stop();
  popup('Paused','<button class="primary" id="resume">Resume</button><button id="restart">Start over</button><button id="leave">Back to title</button>');
  $('#resume').onclick=()=>modal.close();
  $('#restart').onclick=()=>begin(current);
  $('#leave').onclick=()=>{view('home');modal.close()};
}
$('#stop').onclick=pause;
$('#dismiss').onclick=()=>modal.close();
modal.addEventListener('click',e=>{
  if(e.target!==modal)return;
  const r=modal.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
});
modal.addEventListener('close',()=>{lastFrame=performance.now()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
$('#info').onclick=()=>{
  popup('How to play','<p>Swipe through fruit to score '+STROKES+' points. Chain quick cuts for a combo. Slice three in one sweep for a <b>Tris!</b></p><p>Avoid the rotten apples! The first costs up to <b>3 points</b>. The second ends the round. Fruit scores 1. A <b>pomegranate scores '+BONUS+'</b>.</p><p>Faces fly in from either side. Marco drops fruit on each hit. Slice him <b>three times in one pass</b> for a slow-motion fruit explosion. Clearing a purple face earns <b>+'+FACE_BONUS+'</b> and slows the fruit for '+SLOW_TIME+' seconds.</p><p>Slice <b>Enrico, the golden face</b>, to trigger an atomic blast and win the round.</p><p>Space slices, Esc pauses. Press Space when gold stops near the center.</p><button class="primary">Got it</button>');
  $('#content button').onclick=()=>modal.close();
};
$('#collection').onclick=()=>{
  popup('Gallery','<div class="cards"></div><button id="back">Back to title</button>');
  for(const art of gallery){
    const open=unlocked.has(art),card=document.createElement('button');
    card.className='card';
    card.innerHTML='<span><svg><use href="#lock"/></svg></span><b></b><small></small>';
    card.querySelector('b').textContent=open?art.name:'Mystery';
    card.querySelector('small').textContent=open?'View painting':'Play to reveal';
    if(open){
      artwork(art).then(c=>{
        const thumb=canvas(Math.round(320*c.width/c.height),320);
        thumb.getContext('2d').drawImage(c,0,0,thumb.width,thumb.height);
        card.firstChild.replaceChildren(thumb);
      });
    }
    card.onclick=async()=>{
      if(!open)return begin(art);
      const c=await artwork(art);modal.close();showArt(art,c);
    };
    $('.cards').append(card);
  }
  $('#back').onclick=()=>{view('home');modal.close()};
  if(unlocked.size===gallery.length){
    const gift=document.createElement('button');
    gift.className='primary';gift.innerHTML='<svg><use href="#gift"/></svg>Birthday card';
    gift.onclick=()=>{modal.close();openGift()};
    $('#back').before(gift);
  }
};
$('#save').onclick=()=>{
  if($('#finish').classList.contains('gift')&&!giftDownloaded)offerPro();
  else downloadImage();
};
function downloadImage(){
  const name=current.name+'.png';
  source.toBlob(blob=>{
    if(!blob){
      popup('Download non riuscito','<p>Riprova a salvare il biglietto.</p>');
      return;
    }
    const a=document.createElement('a');
    a.download=name;
    a.href=URL.createObjectURL(blob);
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  },'image/png');
}

// Draw without replacement so all five portraits get a turn.
function nextFace(){
  if(!faceBag.length){
    for(let i=FIRST_FACE;i<sprites.length;i++)faceBag.push(i);
  }
  return faceBag.splice(Math.floor(Math.random()*faceBag.length),1)[0];
}
// One stop near the center guarantees a keyboard catch opportunity.
const GOLD_DASH=.09, GOLD_STOP=reduce ? .7 : .4;
const GOLD_FUSE=reduce ? 0 : .56, BLAST_TIME=reduce ? .75 : 1.55;
function launchGold(){
  // Roll once per scheduled appearance, even when Enrico skips this one.
  nextGold=random(8,12);
  if(Math.random()>=1/3)return;
  const left=Math.random()<.5;
  note(1318);note(1976,.085);
  // Normalized waypoints keep the same route through a screen rotation.
  const path=[{x:left?-.25:1.25,y:.5}];
  const stops=5+Math.floor(Math.random()*3);
  const center=1+Math.floor(Math.random()*(stops-2));
  for(let i=0;i<stops;i++){
    const prev=path.at(-1);
    let point;
    for(let attempt=0;attempt<24;attempt++){
      point={x:i===center ? .5 : random(.15,.85),y:random(.29,.83)};
      if(Math.hypot(point.x-prev.x,point.y-prev.y)>.36)break;
    }
    path.push(point);
  }
  path.push({x:path.at(-1).x<.5?1.25:-.25,y:.5});
  fruits.push({kind:GOLD_FACE,path,age:0,tail:[]});
}
function flyGold(f,dt){
  f.age+=dt;
  const period=GOLD_DASH+GOLD_STOP;
  const index=Math.floor(f.age/period);
  const a=f.path[index],b=f.path[index+1];
  if(!b)return false;
  const phase=f.age-index*period;
  const u=reduce?1:Math.min(1,phase/GOLD_DASH);
  const r=size*.4,top=Math.max(70+r,H*.29);
  f.x=W*(a.x+(b.x-a.x)*u);
  f.y=top+(H*.83-top)*(a.y+(b.y-a.y)*u-.29)/.54;
  ctx.save();
  if(!reduce){
    f.tail.push({x:f.x,y:f.y,time:elapsed});
    while(elapsed-f.tail[0].time>.16)f.tail.shift();
    ctx.lineCap='round';
    for(let i=1;i<f.tail.length;i++){
      const p=f.tail[i-1],q=f.tail[i];
      if(p.x===q.x&&p.y===q.y)continue;
      const fade=1-(elapsed-p.time)/.16;
      ctx.globalAlpha=fade;
      ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);
      ctx.strokeStyle='#ffae0088';ctx.lineWidth=r*.6*fade;ctx.stroke();
      ctx.strokeStyle='#fff3aa';ctx.lineWidth=r*.18*fade;ctx.stroke();
    }
  }
  ctx.globalAlpha=1;
  ctx.translate(f.x,f.y);
  ctx.save();
  const pulse=reduce?1:1+.16*Math.sin(Math.PI*(phase-GOLD_DASH)/GOLD_STOP)*u;
  ctx.scale(pulse,pulse);
  drawSprite('rays',2*r);
  ctx.restore();
  drawSprite(GOLD_FACE,2*r);
  ctx.restore();
  return true;
}

// Keep the blast on the game clock so pause, resize and restart still work.
function defeatGold(f,angle){
  release();
  $('#marco').hidden=true;
  goldBlast={x:f.x/W,y:f.y/H,angle,age:-GOLD_FUSE};
  splish(true);
}
function advanceBlast(dt){
  const blast=goldBlast;
  if(blast.age<=0&&blast.age+dt>0){
    blast.boom=playHit(atomicBoom);
    score=STROKES;
    progress();
    fruits.length=strokes.length=0;
    dissolves.clear();
    brush.drawImage(source,0,0);
  }
  blast.age+=dt;
  if(blast.age>=BLAST_TIME)return win();
  // Fade the cloud directly into the finished painting.
  if(blast.age>0)ctx.clearRect(0,0,W,H);
  drawGoldBlast(blast);
}

// Odd waves line up for a single sweep. Even waves still fly independently
// so the face and the pomegranate keep their own unpredictable paths.
const ordinaryFruit=[1,2,3,4,5,8];
function launchFace(kind){
  const marco=MARCO_FACES.has(kind);
  const duration=marco?(reduce?4.3:random(3.45,3.8)):(reduce?2.25:random(1.54,1.82));
  const dir=Math.random()<.5?1:-1;
  fruits.push({kind,dir,x:dir>0?-size*.6:W+size*.6,y:H/2,angle:0,vx:0,vy:0,g:0,
    age:0,duration,hits:0,hitPulse:0,level:random(.35,.65),
    phase:random(0,Math.PI*2),rush:!marco&&Math.random()<.42,nextGrape:0});
}
function flyFace(f,dt){
  f.hitPulse=Math.max(0,f.hitPulse-dt);
  f.age+=dt;
  const t=f.age/f.duration;
  if(t>=1)return false;
  const cycle=2*Math.PI*t, a=cycle+f.phase;
  let u=t,dy=0,tilt=0;
  if(!reduce){
    // Ease into a sprint near the middle of some passes.
    if(f.rush)u-=.045*Math.sin(cycle);
    switch(f.kind-FIRST_FACE){
      case 0: // Andrea: a pigeon's quick thrust and brief head hold
      case 3:{
        const bob=cycle*6;
        u-=.029*Math.sin(bob);
        dy=.14*Math.sin(a)+.045*Math.cos(bob);
        tilt=.15*Math.sin(bob);
        if(f.kind===FIRST_FACE+3){
          const peck=Math.exp(-(((t-.52)/.075)**2));
          dy+=.15*peck;
          tilt+=.32*peck;
        }
        break;
      }
      case 1: // Cowboy Marco gallops
        dy=.135*Math.cos(3*cycle)+.075*Math.sin(a);
        tilt=-.21*Math.sin(3*cycle);
        break;
      case 2: // Red jumper Marco rides a wave
        dy=.21*Math.sin(a+cycle*.55);
        tilt=.24*Math.cos(a+cycle*.55);
        break;
      case 4: // Massimo hovers, banks and shoots away
        u=t+.155*Math.sin(cycle)-.36*t*(1-t);
        dy=.23*Math.sin(2*Math.PI*u*1.35+f.phase);
        tilt=.27*Math.tanh((t-.58)*12);
        break;
    }
  }
  const top=Math.max(70+size*.6,H*.18),bottom=Math.max(top,H-size*.65);
  const x=(f.dir>0?u:1-u)*(W+1.2*size)-.6*size;
  f.vx=dt?(x-f.x)/dt:0;
  f.x=x;f.y=top+(bottom-top)*(f.level+dy);f.angle=f.dir*tilt;
  if(!reduce&&MARCO_FACES.has(f.kind)&&f.age>=f.nextGrape){
    bits.push({grape:true,x,y:f.y+random(-.09,.09)*size,life:.32});
    f.nextGrape=f.age+.044;
  }
  return true;
}
function launch(){
  wave++;
  const aligned=wave%2===1;
  const count=wave===1?2:(aligned||Math.random()<.32?3:2);
  const crest=aligned?random(.31,.52):0;
  const slope=wave===1||!aligned?0:(Math.random()<.5 ? .14 : -.14);
  const pace=aligned?random(.98,1.15):0;
  const pull=W<H ? .12 : .32;
  const choices=ordinaryFruit.slice();
  const special=wave%8===4?Math.floor(Math.random()*count):-1;
  const faceLane=wave%4===2?Math.floor(Math.random()*count):-1;
  for(let i=0;i<count;i++){
    if(i===faceLane){launchFace(nextFace());continue}
    const kind=i===special?POMEGRANATE:choices.splice(Math.floor(Math.random()*choices.length),1)[0];
    const lane=(i+random(.39,.61))/count;
    const x=size*.5+(W-size)*lane;
    const apex=H*(aligned?crest+slope*(lane-.5)+random(-.025,.025):random(.23,.59));
    const duration=i===special?1.34:aligned?pace+random(-.035,.035):random(.91,1.23);
    const y=H+size*.55+i*size*(aligned ? .15 : .47);
    const vx=((.5-lane)*pull+random(-.05,.05))*W/duration;
    fruits.push({kind,x,y,vx,line:aligned&&count===3?wave:0,vy:-2*(y-apex)/duration,g:2*(y-apex)/duration**2,
      angle:random(-.3,.3),spin:i===special?-.15:random(-1.2,1.2)});
  }
  // Extra hazard, so every normal fruit and bonus remains available.
  const fraction=score/STROKES;
  if(wave>=3&&(wave%2===1||fraction>=.75||(fraction>=.5&&wave%4===2))){
    const left=Math.random()<.5;
    const x=left?size*.55:W-size*.55, y=H+size*.6;
    const duration=random(.92,1.15);
    const apex=H*(aligned?crest+random(-.08,.08):random(.26,.55));
    const g=2*(y-apex)/duration**2;
    const vx=(left?1:-1)*(W-size)*(fraction>=.75?.48:.31)/duration;
    fruits.push({kind:ROTTEN,x,y,vx,vy:-g*duration,g,angle:0,spin:random(-.28,.28)});
  }
  nextWave=clock+random(1.25,1.65);
}
const colors=['#9e2640','#ff8809','#ae083a','#eeb000','#913363','#ef2822','#e3561d','#528528','#f3693e','#bb0034'];
colors[ROTTEN]='#643115';
function splitFruit(f,angle,special){
  splash(f,angle,special);
  if(f.kind===ROTTEN)playHit(rottenBuzz);
  else splish(special);
  for(const side of [-1,1]){
    bits.push({kind:f.kind,marco:f.marco,drop:f.drop,x:f.x,y:f.y,angle:f.angle,cut:angle-f.angle,side,
      spin:side*random(1.6,3.5),vx:f.vx*.28-Math.sin(angle)*side*size*1.6,
      vy:-size*1.8+Math.cos(angle)*side*size*1.65,life:.72});
  }
  for(let i=0;i<(reduce?5:special?64:f.marco||f.drop?12:32);i++){
    const a=random(0,Math.PI*2),v=random(.9,special?6:4.6)*size;
    bits.push({x:f.x,y:f.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-size*1.4,
      color:i%4?colors[f.kind]:f.kind===ROTTEN?'#a06a26':'#ffbd50',r:random(.014,.067)*size,life:random(.32,.68)});
  }
}
// Schedule the banner and wave in game time so both freeze during a blast.
function bringFruit(){
  marcoAge=0;
  $('#marco').hidden=false;
  nextWave=clock+1.88;
  nextGold=Math.max(nextGold,3.2);
}
function fruitShower(dt){
  if(marcoAge===Infinity)return;
  marcoAge+=dt;
  if(marcoAge>2.65){$('#marco').hidden=true;marcoAge=Infinity}
}
const grapeSprite=(()=>{
  const c=document.createElement('canvas');c.width=c.height=64;
  const g=c.getContext('2d'),grad=g.createRadialGradient(24,22,3,32,32,30);
  grad.addColorStop(0,'#fff6ff');grad.addColorStop(.22,'#6b2a7a');grad.addColorStop(1,'#1d0b24');
  g.fillStyle=grad;g.beginPath();g.ellipse(32,32,27,30,0,0,2*Math.PI);g.fill();
  g.fillStyle='#ffffffcc';g.beginPath();g.ellipse(23,19,6,4,-.6,0,2*Math.PI);g.fill();
  return c;
})();
const burstRadius=.27;
function fruitFirework(x,y){
  const n=reduce?14:28,phase=random(0,2*Math.PI);
  const r=size*burstRadius;
  x=Math.max(r,Math.min(W-r,x));y=Math.max(r,Math.min(H-r,y));
  const types=[];
  for(let i=0;i<n;i++){
    if(!types.length)types.push(...ordinaryFruit);
    const kind=types.splice(Math.floor(Math.random()*types.length),1)[0];
    const a=phase+2*Math.PI*i/n+random(-.08,.08);
    const speed=Math.hypot(W,H)*(reduce?.72:random(1.25,1.78));
    fruits.push({kind,marco:true,born:elapsed,x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,
      g:0,age:0,angle:random(0,6),spin:random(-5,5)});
  }
}
function flyBurst(f,dt,motion){
  // Split a frame at the half-second boundary, independent of slow motion.
  const bounce=dt?motion*Math.min(1,Math.max(0,.5-f.age)/dt):0,r=size*burstRadius;
  f.age+=dt;f.angle+=motion*f.spin;
  if(bounce>0){
    f.x+=bounce*f.vx;f.y+=bounce*f.vy;
    if(f.x<r){f.x=2*r-f.x;f.vx=Math.abs(f.vx)}
    if(f.x>W-r){f.x=2*(W-r)-f.x;f.vx=-Math.abs(f.vx)}
    if(f.y<r){f.y=2*r-f.y;f.vy=Math.abs(f.vy)}
    if(f.y>H-r){f.y=2*(H-r)-f.y;f.vy=-Math.abs(f.vy)}
  }
  f.x+=(motion-bounce)*f.vx;f.y+=(motion-bounce)*f.vy;
  return f.x>=-r&&f.x<=W+r&&f.y>=-r&&f.y<=H+r;
}
function startInternCountdown(){
  if(internLeft===Infinity)internLeft=INTERN_AFTER_SLICE;
}
function eliminateIntern(f){
  internLeft=Infinity; // Wait for the next hit, unless Massimo ends the round.
  internAge=0;
  splash(f,-.35,true,'#ce0026');
  if(sound){
    announcer.currentTime=0;
    announcer.play().catch(()=>{}); // Some browsers restrict media playback.
  }
}

// Draw the headline as arcade lettering, with drips anchored to solid pixels.
const internTitle=new Path2D(),internDrips=[];
{
  const letters={
    I:[31,14,14,14,14,14,31],N:[17,25,29,31,23,19,17],
    T:[31,31,14,14,14,14,14],E:[31,31,24,30,24,31,31],
    R:[30,27,27,30,30,27,27],A:[14,27,27,31,31,27,27],
    L:[24,24,24,24,24,31,31],Y:[27,27,27,14,14,14,14],
    '-':[0,0,0,31,31,0,0],'!':[14,14,14,14,0,14,14]
  };
  const rand=seeded(71);
  [...'INTERN-ALITY!'].forEach((letter,i)=>{
    letters[letter].forEach((row,y)=>{
      for(let x=0;x<5;x++)if(row&(16>>x)){
        const left=i*6+x-38.5;
        internTitle.rect(left,y,1.02,1.02);
        if(y===6&&rand()<.4)internDrips.push([left+.5,.4+rand()*2.2]);
      }
    });
  });
}
function drawIntern(dt){
  if(internLeft<=0)return;
  internAge+=dt;
  internLeft=Math.max(0,internLeft-dt);
  const t=internAge,fade=Math.min(1,t*12,internLeft*4);
  if(fade<=0)return;
  const unit=Math.min(W/86,H/84,12);
  ctx.save();
  ctx.globalAlpha=fade;
  ctx.fillStyle='#28051775';
  ctx.fillRect(0,0,W,H);
  ctx.translate(W/2,Math.max(82,H*.22));
  ctx.scale(unit,unit);
  ctx.save();
  const zoom=reduce?1:1+.45*Math.max(0,1-t/.16)**2;
  ctx.scale(zoom,zoom*1.35);
  ctx.transform(1,0,-.09,1,.32,0);
  const ink=ctx.createLinearGradient(0,0,0,7);
  ink.addColorStop(0,'#fff6b8');ink.addColorStop(.38,'#ffb326');
  ink.addColorStop(.42,'#ff612b');ink.addColorStop(1,'#e2002d');
  ctx.strokeStyle='#270316';ctx.lineWidth=.85;
  ctx.translate(0,.55);ctx.stroke(internTitle);ctx.translate(0,-.55);
  ctx.stroke(internTitle);
  ctx.fillStyle=ink;ctx.fill(internTitle);
  ctx.lineCap='round';
  for(const [x,length] of internDrips){
    const y=6.9+length*(reduce?1:Math.min(1,t));
    ctx.beginPath();ctx.moveTo(x,6.85);ctx.lineTo(x,y);
    ctx.strokeStyle='#e2002d';ctx.lineWidth=.35;ctx.stroke();
    ctx.beginPath();ctx.arc(x,y,.31,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
  ctx.textAlign='center';
  ctx.globalAlpha=fade*(reduce?1:Math.min(1,Math.max(0,(t-.15)*9)));
  ctx.fillStyle='#260313';
  ctx.fillRect(-28,14,56,6.6);
  ctx.fillStyle='#fff5cf';ctx.font='900 4.65px Arial, sans-serif';
  ctx.fillText('INTERN ELIMINATED',0,19);
  ctx.globalAlpha=fade*(reduce?1:Math.min(1,Math.max(0,(t-.33)*8)));
  ctx.font='italic 600 4px Fraunces, Georgia, serif';
  ctx.lineWidth=1.2;ctx.lineJoin='round';ctx.strokeStyle='#260313';
  const line='Business continues as usual.';
  ctx.strokeText(line,0,26);ctx.fillText(line,0,26);
  ctx.restore();
}

function popSticker(f){
  slowLeft=SLOW_TIME;
  if(f.kind===FIRST_FACE||f.kind===FIRST_FACE+3)tourism.show();
  if(MARCO_FACES.has(f.kind)){bringFruit();fruitFirework(f.x,f.y);return}
  nextWave=Math.min(nextWave,clock+.18);
  if(f.kind===MASSIMO)return eliminateIntern(f);
  const palette=['#ffae00','#09887a','#eb5684','#8448c9','#2697de'];
  if(!reduce)bits.push({pulse:true,x:f.x,y:f.y,vx:0,vy:0,life:.56});
  bits.push({...f,sticker:true,vx:f.vx*.12,vy:-size*1.6,spin:random(-1,1),life:.36});
  for(let i=0;i<(reduce?7:34);i++){
    const a=2*Math.PI*i/34+random(-.12,.12),speed=random(1.3,4)*size;
    bits.push({confetti:true,x:f.x,y:f.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-size*1.25,
      color:palette[i%palette.length],r:random(.035,.076)*size,angle:a,spin:random(-11,11),life:random(.4,.8)});
  }
}
function dropFruit(f){
  f.hitPulse=.2;
  const choices=ordinaryFruit.slice();
  for(const side of [-1,1]){
    const kind=choices.splice(Math.floor(Math.random()*choices.length),1)[0];
    const dir=f.x<W*.18?1:f.x>W*.82?-1:side;
    fruits.push({kind,drop:true,born:elapsed,x:f.x,y:f.y,angle:0,spin:side*3,
      vx:dir*size*(side<0?1.35:2.1),vy:-H*(side<0?.21:.44),g:H*1.65});
  }
}
function slice(f,angle){
  startInternCountdown();
  if(isFace(f.kind))playHit(faceSplat);
  if(MARCO_FACES.has(f.kind)&&++f.hits<3){
    dropFruit(f);
    return;
  }
  fruits.splice(fruits.indexOf(f),1);
  if(f.kind===GOLD_FACE){
    defeatGold(f,angle);
    return;
  }
  if(f.kind===ROTTEN){
    splitFruit(f,angle,true);
    if(++rottenHits===2)return loseRound();
    const loss=Math.min(3,score);
    undoPaint(score-loss,score);
    score-=loss;
    progress();
    if(loss)bits.push({loss,x:f.x,y:Math.min(H-size*.35,f.y),life:.95});
    return;
  }
  const special=f.kind===POMEGRANATE;
  combo=clock-lastHit<=COMBO_TIME?combo+1:1;
  lastHit=clock;
  if(special)bonusHit=clock;
  if(isFace(f.kind))popSticker(f);
  else splitFruit(f,angle,special);
  const gain=Math.min(special?BONUS:isFace(f.kind)?FACE_BONUS:1,STROKES-score);
  award(gain,f,angle);
  if(!isFace(f.kind))note([392,494,587,659,784,880,1046][Math.min(6,combo-1)]);
  if(!swipeHits||elapsed-firstCut>.42){firstCut=elapsed;swipeHits=0}
  if(++swipeHits===3){
    trisAt=elapsed;trisCount++;
    [987,1318,1568,1976].forEach((pitch,i)=>note(pitch,.035+i*.058));
  }
  if(special)[784,988,1175,1568].forEach((pitch,i)=>note(pitch,.07*(i+1)));
}
function award(gain,f,angle){
  for(let i=0;i<gain;i++)addStroke(score++,reduce?0:i*.062,i===0?f:null,angle);
  progress();
  if(score===STROKES){
    ending=.001;
    startInternCountdown();
    if(marcoAge===Infinity)fruits.length=0;
    else for(let i=fruits.length-1;i>=0;i--)if(!fruits[i].marco)fruits.splice(i,1);
  }
}
function distanceInside(a,b,x,y,w,h){
  // Clip the segment to the visible target, including fast swipes across both edges.
  let lo=0,hi=1;
  for(const [p,d,min,max] of [[a.x,b.x-a.x,x,x+w],[a.y,b.y-a.y,y,y+h]]){
    if(!d){if(p<min||p>max)return 0;continue}
    const u=(min-p)/d,v=(max-p)/d;
    lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));
  }
  return Math.max(0,hi-lo)*Math.hypot(b.x-a.x,b.y-a.y);
}
function swipe(a,b){
  const dx=b.x-a.x,dy=b.y-a.y,length2=dx*dx+dy*dy;
  if(!length2||ending)return;
  const angle=Math.atan2(dy,dx);
  function touches(f,radius){
    const t=Math.max(0,Math.min(1,((f.x-a.x)*dx+(f.y-a.y)*dy)/length2));
    return Math.hypot(f.x-a.x-t*dx,f.y-a.y-t*dy)<radius;
  }
  // Allow for touch sampling delay on a fast pass, never the full trail.
  const gold=fruits.find(f=>f.kind===GOLD_FACE);
  if(gold&&(touches(gold,size*.4)||gold.tail.some(p=>elapsed-p.time<.05&&touches(p,size*.4)))){
    slice(gold,angle);return;
  }
  // Enrico takes priority even when a scoring banner overlaps him.
  tourism.swipe(a,b);
  for(let i=fruits.length-1;i>=0&&!ending&&mode==='game';i--){
    const f=fruits[i];
    if(f===gold||f.y>=H+size*.3)continue;
    // Give new fruit time to separate from the blade that released it.
    if((f.marco||f.drop)&&elapsed-f.born<.09)continue;
    if(MARCO_FACES.has(f.kind)){
      // Count a new swipe or a return across the face, never pointer samples.
      if(f.locked&&Math.hypot(a.x-f.x,a.y-f.y)>size*.62)f.locked=false;
      if(f.locked||!touches(f,size*.53))continue;
      f.locked=true;
    }else if(!touches(f,f.kind===ROTTEN?size*.43:f.marco||f.drop?size*.36:size*.53))continue;
    slice(f,angle);
  }
}
function release(){activePointer=null;trail.length=0}
screenCanvas.onpointerdown=e=>{
  if(mode!=='game'||ending||goldBlast||activePointer!==null||modal.open)return;
  for(const f of fruits)if(f.locked)f.locked=false;
  tourism.press(e);
  audioOn();activePointer=e.pointerId;swipeHits=0;
  screenCanvas.setPointerCapture(e.pointerId);
  trail.length=0;
  trail.push({x:e.clientX,y:e.clientY,t:clock});
};
function move(e){
  if(e.pointerId!==activePointer||ending)return;
  const next={x:e.clientX,y:e.clientY,t:clock};
  if(trail.length)swipe(trail.at(-1),next);
  if(!goldBlast)trail.push(next);
}
screenCanvas.onpointermove=e=>{if(!goldBlast)tourism.hover(e);move(e)};
screenCanvas.onpointerup=e=>{
  if(e.pointerId!==activePointer)return;
  move(e);
  activePointer=null;
  if(!goldBlast)tourism.finish(e);
};
screenCanvas.onlostpointercapture=e=>{if(e.pointerId===activePointer)release()};
screenCanvas.oncontextmenu=e=>e.preventDefault();
document.addEventListener('keydown',e=>{
  if(modal.open||mode!=='game'||ending)return;
  if(e.key==='Escape'){e.preventDefault();pause();return}
  if(e.code==='Space'&&document.activeElement.tagName!=='BUTTON'){
    e.preventDefault();
    const f=fruits.find(f=>f.kind===GOLD_FACE&&Math.abs(f.x-W/2)<W*.1)
      ||fruits.find(f=>MARCO_FACES.has(f.kind)&&f.x>=0&&f.x<=W)
      ||fruits.find(f=>f.kind!==GOLD_FACE&&f.kind!==ROTTEN&&f.x>=0&&f.x<=W&&f.y<H-size*.3);
    if(e.repeat||goldBlast)return;
    if(f?.kind!==GOLD_FACE)tourism.destroy(-.5);
    if(f&&!ending)slice(f,-.5);
  }
});

// Each impact leaves a connected splash and a few running drops on the glass.
function splash(f,angle,special,color=colors[f.kind]){
  const radius=size*(special?1.52:f.marco||f.drop?.5:1.04)*(reduce ? .65 : 1);
  const path=new Path2D(),drips=[];
  const arms=special?12:8;
  path.moveTo(radius*.24*Math.cos(angle-Math.PI/arms),radius*.24*Math.sin(angle-Math.PI/arms));
  for(let i=0;i<arms;i++){
    const a=angle+(i+random(-.23,.23))*2*Math.PI/arms,c=Math.cos(a),s=Math.sin(a);
    const reach=radius*random(.34,.95);
    const neck=radius*random(.018,.056);
    const x=c*reach,y=s*reach;
    const bend=random(-.08,.08)*radius;
    const mx=x*.72+s*bend,my=y*.72-c*bend;
    path.bezierCurveTo(c*radius*.29+s*neck,s*radius*.29-c*neck,mx,my,x+s*neck,y-c*neck);
    path.bezierCurveTo(x+(s+2*c)*neck,y+(2*s-c)*neck,x+(2*c-s)*neck,y+(2*s+c)*neck,x-s*neck,y+c*neck);
    const next=angle+(2*i+1)*Math.PI/arms;
    path.bezierCurveTo(mx-s*neck,my+c*neck,c*radius*.31-s*neck,s*radius*.31+c*neck,
      Math.cos(next)*radius*.24,Math.sin(next)*radius*.24);
    for(let j=0;j<3;j++){
      const d=reach+radius*random(.09,.86);
      drips.push({x:c*d+random(-neck,neck),y:s*d+random(-neck,neck),
        r:radius*random(.009,.051),run:j?0:random(.08,.38)*radius});
    }
  }
  path.closePath();
  splashes.push({x:f.x,y:f.y,path,drips,age:0,color,special});
}
function drawSplashes(dt){
  for(let i=splashes.length-1;i>=0;i--){
    const p=splashes[i];p.age+=dt;
    const life=p.special?1.65:1.24;
    if(p.age>=life){splashes.splice(i,1);continue}
    ctx.save();
    ctx.translate(p.x,p.y);
    const z=reduce?1:1-Math.max(0,1-p.age/.16)**3;
    ctx.scale(z,z*.86);
    ctx.globalAlpha=Math.min(.74,(life-p.age)*1.4);
    ctx.fillStyle=ctx.strokeStyle=p.color;
    ctx.fill(p.path);
    for(const d of p.drips){
      const y=d.y+(reduce?0:d.run*Math.min(1,p.age**2));
      ctx.beginPath();ctx.ellipse(d.x,y,d.r,1.18*d.r,0,0,2*Math.PI);ctx.fill();
      if(y>d.y){
        ctx.beginPath();ctx.moveTo(d.x,d.y);ctx.lineTo(d.x,y);
        ctx.lineWidth=d.r*.79;ctx.stroke();
      }
    }
    ctx.restore();
  }
}
function callout(text,x,y,height,color,alpha=1){
  ctx.save();
  ctx.translate(x,y);
  ctx.globalAlpha=alpha;
  ctx.font='700 '+height+'px Fraunces, Georgia, serif';
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
  ctx.lineWidth=height*.24;ctx.strokeStyle='#fff7e6';ctx.fillStyle=color;
  ctx.strokeText(text,0,0);ctx.fillText(text,0,0);
  ctx.restore();
}
function sparkle(x,y,r){
  ctx.beginPath();
  ctx.moveTo(x,y-r);
  ctx.quadraticCurveTo(x,y,x+r*.8,y);
  ctx.quadraticCurveTo(x,y,x,y+r);
  ctx.quadraticCurveTo(x,y,x-r*.8,y);
  ctx.quadraticCurveTo(x,y,x,y-r);
  ctx.closePath();ctx.stroke();ctx.fill();
}
// A narrow stitch of gold shows where a single stroke can catch a trio.
function drawLinks(){
  const line=fruits.find(f=>f.line)?.line;
  if(!line)return;
  const row=fruits.filter(f=>f.line===line);
  if(row.length!==3||row.some(f=>f.y>H-size*.85))return;
  ctx.save();ctx.lineCap='round';
  ctx.globalAlpha=.86;ctx.lineWidth=4;ctx.strokeStyle='#fffae5';
  ctx.beginPath();ctx.moveTo(row[0].x,row[0].y);
  for(let i=1;i<row.length;i++)ctx.lineTo(row[i].x,row[i].y);
  ctx.stroke();
  ctx.setLineDash([3,6]);ctx.strokeStyle='#bc6011';ctx.lineWidth=2;ctx.stroke();
  ctx.setLineDash([]);ctx.strokeStyle='#fff9dc';ctx.fillStyle='#ed8b0b';
  for(let i=1;i<row.length;i++){
    const a=row[i-1],b=row[i];
    sparkle((a.x+b.x)/2,(a.y+b.y)/2,size*.115);
  }
  ctx.restore();
}
function drawCombo(){
  const age=clock-lastHit,bonusAge=clock-bonusHit;
  const h=Math.min(size*.4,W*.083);
  const y=!$('#marco').hidden&&H>520?Math.max(164,H*.21):Math.max(90,H*.17);
  if(slowLeft>0&&!ending){
    const cy=H-Math.max(58,H*.115);
    ctx.save();
    ctx.translate(W/2,cy);
    ctx.globalAlpha=Math.min(1,slowLeft*4);
    ctx.fillStyle='#402359ee';
    ctx.beginPath();ctx.roundRect(-94,-22,188,47,24);ctx.fill();
    ctx.font='700 18px Fraunces, Georgia, serif';
    ctx.textAlign='center';ctx.fillStyle='#fff4c4';
    ctx.fillText('+'+FACE_BONUS+'   Slow motion',0,4);
    ctx.fillStyle='#c9a2ff';ctx.fillRect(-62,12,124*slowLeft/SLOW_TIME,3);
    ctx.restore();
  }
  if(internLeft>0)return;
  const flash=elapsed-trisAt;
  if(flash<.78){
    const pulse=reduce?1:1+.16*Math.sin(Math.min(1,flash/.34)*Math.PI);
    const opacity=Math.min(1,(.78-flash)*6);
    callout('Tris! ×'+combo,W/2,y,h*1.12*pulse,'#a94008',opacity);
    ctx.save();ctx.globalAlpha=opacity;ctx.lineWidth=2;ctx.strokeStyle='#fff8e4';ctx.fillStyle='#ff9d00';
    const spread=reduce?0:Math.min(1,flash*3);
    for(let i=0;i<6;i++){
      const sign=i<3?-1:1,j=i%3;
      sparkle(W/2+sign*h*(2.68+(j===1 ? .36 : 0)+.42*spread),y+(j-1)*h*(.4+spread*.32),h*(j===1 ? .36 : .2));
    }
    ctx.restore();
  }else if(combo>1&&age<COMBO_TIME){
    const pop=reduce?1:1+.16*Math.max(0,1-age/.2);
    callout('Combo ×'+combo,W/2,y,h*pop,'#581335',Math.min(1,(COMBO_TIME-age)*6));
    if(!reduce){
      ctx.save();ctx.lineCap='round';
      const w=h*3.2;
      ctx.beginPath();ctx.moveTo(W/2-w/2,y+h*.68);ctx.lineTo(W/2+w/2,y+h*.68);
      ctx.strokeStyle='#fff6df';ctx.lineWidth=5;ctx.stroke();
      ctx.beginPath();ctx.moveTo(W/2-w/2,y+h*.68);ctx.lineTo(W/2+w*(.5-age/COMBO_TIME),y+h*.68);
      ctx.strokeStyle='#d94626';ctx.lineWidth=3;ctx.stroke();
      ctx.restore();
    }
  }
  if(bonusAge<1.04){
    callout('+'+BONUS+'!',W/2,y+h*1.42,h*1.1,'#c00433',Math.min(1,(1.04-bonusAge)*5));
  }
}
// Bake the blur once at display resolution. The small burst fruit have
// their own size, and the gold rays pulse independently of the face.
const spriteCache=new Map();
function drawSprite(kind,diameter){
  const key=kind+':'+diameter;
  let sprite=spriteCache.get(key);
  if(!sprite){
    const ratio=screenCanvas.width/W;
    const gold=kind===GOLD_FACE||kind==='rays',face=isFace(kind);
    const blur=gold?15:face?20:12;
    const d=diameter*ratio;
    const side=Math.ceil((kind==='rays'?1.3:1)*d+4*blur+14);
    const c=canvas(side,side),g=c.getContext('2d');
    g.translate(side/2,side/2);
    g.shadowColor=gold?'#ffad00':face?'#a143ea':'#30101e50';
    g.shadowBlur=blur;
    g.shadowOffsetY=gold?0:face?1:7;
    if(kind==='rays'){
      g.fillStyle='#ffb51e';
      for(let i=0;i<8;i++){
        g.rotate(Math.PI/4);
        g.beginPath();g.ellipse(0,-d*.57,d*.029,d*.07,0,0,Math.PI*2);g.fill();
      }
    }else{
      g.imageSmoothingQuality='high';
      g.drawImage(sprites[kind],-d/2,-d/2,d,d);
    }
    sprite={image:c,width:side/ratio};
    spriteCache.set(key,sprite);
  }
  const {image,width}=sprite;
  ctx.drawImage(image,-width/2,-width/2,width,width);
}
function drawFlies(){
  ctx.scale(size,size);
  const t=reduce?0:clock;
  function dot(x,y,r,color){
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();
  }
  for(const a of [t*6,t*6+3.1]){
    const u=.59*Math.cos(a),v=.42*Math.sin(a)-.13;
    dot(u-.031,v-.04,.035,'#c4efff');dot(u+.031,v-.04,.035,'#c4efff');
    dot(u,v,.039,'#231721');
  }
}
function drawFruit(f){
  const special=f.kind===POMEGRANATE;
  const diameter=f.marco||f.drop?size*2*burstRadius:special||isFace(f.kind)?size*1.13:size;
  if(isFace(f.kind)&&!f.sticker){
    const label=MARCO_FACES.has(f.kind)?f.hits+' / 3':'+'+FACE_BONUS;
    callout(label,f.x,f.y-size*.73,size*.245,'#7434b4');
  }
  if(special&&!f.side){
    ctx.save();
    ctx.translate(f.x,f.y);
    if(!reduce)ctx.rotate(clock*.8);
    ctx.fillStyle='#ffb523';
    for(let i=0;i<12;i++){
      ctx.rotate(Math.PI/6);
      ctx.beginPath();ctx.ellipse(size*.65,0,size*.068,size*.023,0,0,7);ctx.fill();
    }
    ctx.restore();
    callout('+'+BONUS,f.x,f.y-size*.76,size*.24,'#c00433');
  }
  ctx.save();
  ctx.translate(f.x,f.y);ctx.rotate(f.angle);
  if(f.hitPulse&&!reduce){
    const scale=1+.13*Math.sin(Math.PI*f.hitPulse/.2);
    ctx.scale(scale,scale);
  }
  if(f.sticker){
    const zoom=reduce?1:1+.22*Math.sin(Math.PI*f.life/.36);
    ctx.scale(zoom,zoom);
    ctx.globalAlpha=Math.min(1,f.life*5);
  }
  if(f.side){
    ctx.rotate(f.cut);
    ctx.beginPath();ctx.rect(-size,0,2*size,f.side*size);ctx.clip();
    ctx.rotate(-f.cut);
    ctx.globalAlpha=Math.min(1,f.life*3.2);
    ctx.drawImage(sprites[f.kind],-diameter*.5,-diameter*.5,diameter,diameter);
  }else{
    drawSprite(f.kind,diameter);
  }
  if(f.kind===ROTTEN&&!f.side)drawFlies();
  ctx.restore();
}
function drawTrail(){
  while(trail.length>1 && clock-trail[0].t>.13)trail.shift();
  ctx.lineCap='round';
  for(let i=1;i<trail.length;i++){
    const a=trail[i-1],b=trail[i];
    const width=9*Math.max(0,1-(clock-b.t)/.13);
    if(!width)continue;
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
    ctx.strokeStyle='#b5284588';ctx.lineWidth=width+2;ctx.stroke();
    ctx.strokeStyle='#fffbee';ctx.lineWidth=width;ctx.stroke();
  }
}
let animation;
function tick(now){
  if(mode!=='game'&&mode!=='losing')return;
  animation=requestAnimationFrame(tick);
  if(modal.open)return;
  const frameTime=Math.max(0,Math.min(.04,(now-lastFrame)/1000));
  lastFrame=now;
  if(goldBlast?.age>0)return advanceBlast(frameTime);
  const dt=goldBlast?0:frameTime;
  slowLeft=Math.max(0,slowLeft-dt);
  const motion=dt*(1-.59*Math.min(1,slowLeft/.3));
  if(mode==='game'&&!goldBlast){
    clock+=motion;
    elapsed+=dt;
    nextGold-=dt;
    // Give the +10 fruit a clear window. A late face can advance the next
    // wave during a pass, so guard both the launch and the arrival of gold.
    const pomNext=wave%8===3;
    if(!ending&&clock>=nextWave&&!(pomNext&&fruits.some(f=>f.kind===GOLD_FACE)))launch();
    if(!ending&&nextGold<=0&&(score>=22||elapsed>=14)
      &&(wave%8!==3||nextWave-clock>1.36)&&!fruits.some(f=>f.kind===POMEGRANATE))launchGold();
    fruitShower(dt);
  }
  ctx.clearRect(0,0,W,H);
  paintFrame(dt);
  drawSplashes(dt);
  for(let i=bits.length-1;i>=0;i--){
    const p=bits[i];p.life-=dt;
    if(p.life<0){bits.splice(i,1);continue}
    if(p.loss){
      const y=p.y-(reduce?0:(.95-p.life)*size*.9);
      callout('−'+p.loss,p.x,Math.max(32,y),size*.39,'#c71b22',Math.min(1,p.life*4));
      continue;
    }
    if(p.grape){
      const fade=p.life/.32,d=size*.23*Math.sqrt(fade);
      ctx.save();ctx.globalAlpha=fade;
      ctx.drawImage(grapeSprite,p.x-d/2,p.y-d/2,d,d);
      ctx.restore();continue;
    }
    if(p.pulse){
      const u=1-p.life/.56;
      ctx.save();ctx.translate(p.x,p.y);ctx.globalAlpha=1-u;
      for(const color of ['#8744ce','#ffbd40','#fff3c4']){
        ctx.strokeStyle=color;ctx.lineWidth=2+5*(1-u);
        ctx.beginPath();ctx.arc(0,0,size*(.4+1.6*(1-(1-u)**2)),0,Math.PI*2);ctx.stroke();
        ctx.scale(.8,.8);
      }
      ctx.restore();continue;
    }
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=dt*size*9;
    if(p.side||p.sticker){p.angle+=p.spin*dt;drawFruit(p)}
    else if(p.confetti){
      p.angle+=p.spin*dt;
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);
      ctx.globalAlpha=Math.min(1,p.life*5);
      ctx.fillStyle=p.color;
      ctx.fillRect(-p.r,-p.r*.45,p.r*2,p.r*.9);
      ctx.restore();
    }
    else{
      ctx.fillStyle=p.color;ctx.beginPath();
      const r=p.r*Math.min(1,p.life*4);
      ctx.ellipse(p.x,p.y,r*1.65,r,Math.atan2(p.vy,p.vx),0,2*Math.PI);ctx.fill();
      ctx.fillStyle='#fff8dcaa';ctx.beginPath();
      ctx.arc(p.x-r*.28,p.y-r*.4,r*.34,0,2*Math.PI);ctx.fill();
    }
  }
  if(mode==='losing'){
    // Wait for the actual slice animation, even when frames are slow.
    if(!bits.some(p=>p.kind===ROTTEN&&p.side)){
      mode='lost';
      fruitOver.showModal();
    }
    return;
  }
  for(let i=fruits.length-1;i>=0;i--){
    const f=fruits[i];
    if(goldBlast||f.kind===GOLD_FACE)continue;
    if(isFace(f.kind)||f.marco){
      if(!(f.marco?flyBurst(f,dt,motion):flyFace(f,dt)))fruits.splice(i,1);
      continue;
    }
    const m=motion;
    f.x+=m*f.vx;f.y+=m*(f.vy+m*f.g/2);f.vy+=m*f.g;f.angle+=m*f.spin;
    if(f.vy>0&&f.y>H+size){fruits.splice(i,1);continue}
  }
  drawIntern(frameTime);
  drawLinks();
  for(let i=fruits.length-1;i>=0;i--)if(fruits[i].kind!==GOLD_FACE&&fruits[i].kind!==ROTTEN)drawFruit(fruits[i]);
  for(const f of fruits)if(f.kind===ROTTEN)drawFruit(f);
  drawCombo();
  const gold=fruits.find(f=>f.kind===GOLD_FACE);
  if(gold&&!flyGold(gold,dt))fruits.splice(fruits.indexOf(gold),1);
  tourism.draw();
  drawTrail();
  if(goldBlast)advanceBlast(frameTime);
  if(ending&&!strokes.length){
    ending+=dt;
    if(ending>1&&marcoAge>1.9&&internLeft<=0)win();
  }
}
new ResizeObserver(resize).observe(stage);
resize();
