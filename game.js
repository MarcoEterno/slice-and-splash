'use strict';
const gallery=[
  {name:'The Fig',src:'assets/fig.webp',turn:-1,focus:[.39,.44]},
  {name:'Power Nap',src:'assets/nap.webp',focus:[.36,.1]},
  {name:'Checking In',src:'assets/sofa.webp',focus:[.74,.25]},
  {name:'The Blanket',src:'assets/blanket.webp',focus:[.47,.12]},
  {name:'Cipollino',src:'assets/gingerbread.webp',focus:[.53,.32]},
  {name:'Coffee Break',src:'assets/coffee.webp',focus:[.5,.46]}
];
const stage=$('#stage'),screenCanvas=$('#action'),ctx=screenCanvas.getContext('2d');
const noButton=$('#no');
const modal=$('dialog'),content=$('#content');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const fruits=[],bits=[],trail=[];
const splashes=[];
const faceBag=[];
const COMBO_TIME=.78, BONUS=10, FACE_BONUS=3, SLOW_TIME=1.8;
let wave,combo,bestCombo,lastHit,bonusHit,nextGold,slowLeft,elapsed;
let swipeHits,firstCut,trisAt,trisCount;
let marcoAge,marcoGroup;
let mode='home',source,current,score=0,ending=0,clock=0,nextWave=0;
let W,H,size,lastFrame,activePointer=null,sound=true,audio;
const unlocked=new Set();
try{
  sound=localStorage.getItem('slice-sound')!=='off';
  for(const art of gallery)if(localStorage.getItem('painted-'+art.name))unlocked.add(art);
}catch{}

function audioOn(){
  if(!sound)return;
  try{
    audio ||= new (window.AudioContext||window.webkitAudioContext)();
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
  osc.connect(vol).connect(audio.destination);osc.start(t);osc.stop(t+.4);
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
  noise.connect(filter).connect(gain).connect(audio.destination);noise.start();
}
function soundIcon(){
  $('#sound use').setAttribute('href',sound?'#volume':'#muted');
  $('#sound').ariaLabel=sound?'Mute sound':'Enable sound';
  $('#sound').title=$('#sound').ariaLabel;
}
soundIcon();
$('#sound').onclick=()=>{
  sound=!sound;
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
  if(next==='home')resetNo();
  document.querySelectorAll('.confetti,.gold-burst').forEach(el=>el.remove());
  for(const id of ['home','game','finish'])$('#'+id).hidden=next!==id;
  for(const id of ['progress','stop'])$('#'+id).hidden=next!=='game';
  $('#collection').hidden=next==='game'||!unlocked.size;
  $('#info').hidden=next==='game';
  release();
}
function progress(){
  $('#total').textContent=score+' / '+STROKES;
  $('.meter div').style.width=(100*score/STROKES)+'%';
  $('#hint').hidden=score>0;
  $('#hint').textContent=matchMedia('(pointer:coarse)').matches?'Swipe through the fruit':'Drag through the fruit';
}
async function begin(art){
  if(modal.open)modal.close();
  audioOn();
  try{
    const [,target]=await Promise.all([ready,artwork(art)]);
    current=art;source=target;
  }catch{
    popup('Couldn’t load artwork','<p>Try another picture or reopen the game.</p>');
    return;
  }
  fruits.length=bits.length=splashes.length=0;score=ending=clock=0;nextWave=.12;
  wave=combo=bestCombo=0;lastHit=bonusHit=-Infinity;
  swipeHits=trisCount=0;firstCut=trisAt=-Infinity;
  elapsed=0;
  nextGold=random(7,8.5);
  slowLeft=0;
  marcoAge=Infinity;$('#marco').hidden=true;
  preparePaint(source,art.focus);fitPainting();progress();
  view('game');note(392);note(523,.12);
  lastFrame=performance.now();
  cancelAnimationFrame(animation);
  animation=requestAnimationFrame(tick);
}
view('home');
$('#start').onclick=()=>begin(gallery.find(art=>!unlocked.has(art))||gallery[0]);

// Keep the original slot in the layout so that Sì never moves under a tap.
function resetNo(){
  noButton.getAnimations().forEach(animation=>animation.cancel());
  noButton.style.translate='';
}
function dodgeNo(){
  if(mode!=='home'||modal.open)return;
  const slot=$('.no-slot').getBoundingClientRect();
  const old=noButton.getBoundingClientRect();
  const avoid=['.edition','#question','#start'].map(s=>$(s).getBoundingClientRect());
  const top=$('header').getBoundingClientRect().bottom+12;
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
  const {x,y}=spots[Math.floor(Math.random()*spots.length)];
  resetNo();
  noButton.style.translate=(x-slot.left)+'px '+(y-slot.top)+'px';
  if(!reduce)noButton.animate([
    {transform:'scale(.72) rotate(-9deg)'},{transform:'scale(1.09) rotate(4deg)'},{transform:'none'}
  ],{duration:240,easing:'ease-out'});
}
noButton.onpointermove=e=>{if(e.pointerType==='mouse')dodgeNo()};
noButton.onpointerdown=e=>{e.preventDefault();dodgeNo()};
noButton.onclick=e=>{if(e.detail===0)dodgeNo()};
function showArt(art,c,best=0,golden=false,complete=false){
  current=art;source=c;
  $('#finish').className='';
  $('#giftHint').hidden=true;
  $('#save').ariaLabel=$('#save').title='Save painting';
  $('#greeting').textContent='Happy birthday!';
  $('#artname').textContent=art.name+(golden?'  ·  Golden catch!':best>1?'  ·  Best combo ×'+best:'');
  $('#frame').replaceChildren(c);
  const next=gallery[gallery.indexOf(art)+1]||gallery.find(a=>!unlocked.has(a));
  const gift=complete||!next;
  $('#replay').innerHTML=gift?'<svg><use href="#gift"/></svg>Open gift':'Next round <svg><use href="#play"/></svg>';
  $('#replay').onclick=gift?openGift:()=>begin(next);
  view('finish');
}
function win(golden=false){
  const freshSet=unlocked.size===gallery.length-1&&!unlocked.has(current);
  unlocked.add(current);
  if(gallery.includes(current)){
    try{localStorage.setItem('painted-'+current.name,'yes')}catch{}
  }
  const chord=golden?[659,831,988,1318,1661,1976]:[523,659,784,1046];
  chord.forEach((freq,i)=>note(freq,i*(golden ? .08 : .13)));
  showArt(current,source,bestCombo,golden,freshSet);
  if(!reduce)celebrate(golden);
}

function popup(title,html){
  $('#heading').textContent=title;
  content.innerHTML=html;
  release();
  modal.showModal();
}
function pause(){
  if(modal.open||mode!=='game'||ending)return;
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
  popup('How to play','<p>Swipe through fruit to score '+STROKES+' points. Chain quick cuts for a combo. Slice three in one sweep for a <b>Tris!</b></p><p>Fruit scores 1. A <b>pomegranate scores '+BONUS+'</b>.</p><p>Familiar faces score <b>+'+FACE_BONUS+'</b> and slow the fruit for '+SLOW_TIME+' seconds.</p><p>Catch the <b>golden face</b> for an instant win!</p><p>Space slices, Esc pauses. Press Space when gold crosses the center.</p><button class="primary">Got it</button>');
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
  const a=document.createElement('a');
  a.download=current.name+'.png';
  a.href=source.toDataURL('image/png');a.click();
};

// Draw without replacement so all five portraits get a turn.
function nextFace(){
  if(!faceBag.length){
    for(let i=FIRST_FACE;i<sprites.length;i++)faceBag.push(i);
  }
  return faceBag.splice(Math.floor(Math.random()*faceBag.length),1)[0];
}
// A single fast pass, with a different height, direction and bend each time.
function launchGold(){
  const fromLeft=Math.random()<.5;
  note(1318);note(1976,.085);
  fruits.push({kind:GOLD_FACE,x:fromLeft?-size:W+size,y:H/2,fromLeft,age:0,
    duration:reduce?1.95:random(1.05,1.34),level:random(.43,.62),phase:random(0,Math.PI*2),
    bends:random(1.05,1.8),tail:[]});
  nextGold=random(8,12);
}
function flyGold(f,dt){
  f.age+=dt;
  const t=f.age/f.duration;
  if(t>=1)return false;
  const r=size*.4;
  const shift=reduce?0:.05*Math.sin(t*4*Math.PI);
  f.x=(f.fromLeft?t+shift:1-t-shift)*(W+2*r)-r;
  const a=f.phase+2*Math.PI*t*f.bends;
  const top=Math.max(H*.21,70+r);
  f.y=top+(H*.89-top)*(f.level+(reduce?0:.24*Math.sin(a)+.075*Math.cos(a*2)));
  if(!reduce){
    f.tail.push({x:f.x,y:f.y,time:clock});
    while(clock-f.tail[0].time>.19)f.tail.shift();
  }
  ctx.save();
  for(const p of f.tail){
    const fade=1-(clock-p.time)/.19;
    ctx.globalAlpha=fade*.7;
    ctx.fillStyle='#ffae00';
    ctx.beginPath();ctx.arc(p.x,p.y,r*.53*fade,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#ffdb42';
    const offset=Math.sin(p.time*140)*r*1.1;
    ctx.fillRect(p.x,p.y+offset,4*fade+1,4*fade+1);
  }
  ctx.globalAlpha=1;
  ctx.translate(f.x,f.y);
  ctx.fillStyle='#ffb51e';
  ctx.shadowColor='#ffad00';ctx.shadowBlur=15;
  for(let i=0;i<8;i++){
    ctx.rotate(Math.PI/4);
    ctx.beginPath();ctx.ellipse(0,-r*1.14,r*.058,r*.14,0,0,Math.PI*2);ctx.fill();
  }
  ctx.rotate(reduce?0:.18*Math.cos(a));
  ctx.drawImage(sprites[GOLD_FACE],-r,-r,r*2,r*2);
  ctx.restore();
  return true;
}

// Odd waves line up for a single sweep. Even waves still fly independently
// so the face and the pomegranate keep their own unpredictable paths.
function launch(){
  wave++;
  const aligned=wave%2===1;
  const count=wave===1?2:(aligned||Math.random()<.32?3:2);
  const crest=aligned?random(.31,.52):0;
  const slope=wave===1||!aligned?0:(Math.random()<.5 ? .14 : -.14);
  const pace=aligned?random(.98,1.15):0;
  const pull=W<H ? .12 : .32;
  const choices=[1,2,3,4,5,8];
  const special=wave%8===4?Math.floor(Math.random()*count):-1;
  const faceLane=wave%4===2?Math.floor(Math.random()*count):-1;
  for(let i=0;i<count;i++){
    const kind=i===special?POMEGRANATE:i===faceLane?nextFace():choices.splice(Math.floor(Math.random()*choices.length),1)[0];
    const lane=(i+random(.39,.61))/count;
    const x=size*.5+(W-size)*lane;
    const apex=H*(aligned?crest+slope*(lane-.5)+random(-.025,.025):random(.23,.59));
    const duration=i===special?1.34:aligned?pace+random(-.035,.035):random(.91,1.23);
    const y=H+size*.55+i*size*(aligned ? .15 : .47);
    const vx=((.5-lane)*pull+random(-.05,.05))*W/duration;
    fruits.push({kind,x,y,vx,line:aligned&&count===3?wave:0,vy:-2*(y-apex)/duration,g:2*(y-apex)/duration**2,
      angle:random(-.3,.3),spin:i===special?-.15:isFace(kind)?random(-.28,.28):random(-1.2,1.2)});
  }
  nextWave=clock+random(1.25,1.65);
}
const colors=['#9e2640','#ff8809','#ae083a','#eeb000','#913363','#ef2822','#e3561d','#528528','#f3693e','#bb0034'];
function splitFruit(f,angle,special){
  splash(f,angle,special);
  splish(special);
  for(const side of [-1,1]){
    bits.push({kind:f.kind,x:f.x,y:f.y,angle:f.angle,cut:angle-f.angle,side,
      spin:side*random(1.6,3.5),vx:f.vx*.28-Math.sin(angle)*side*size*1.6,
      vy:-size*1.8+Math.cos(angle)*side*size*1.65,life:.72});
  }
  for(let i=0;i<(reduce?5:special?64:32);i++){
    const a=random(0,Math.PI*2),v=random(.9,special?6:4.6)*size;
    bits.push({x:f.x,y:f.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-size*1.4,
      color:i%4?colors[f.kind]:'#ffbd50',r:random(.014,.067)*size,life:random(.32,.68)});
  }
}
// Four fans of three fruits. Schedule from the simulation so pause, restart
// and a golden catch cannot leak a delayed launch into the next round.
function bringFruit(){
  marcoAge=marcoGroup=0;
  $('#marco').hidden=false;
  nextWave=clock+1.88;
  nextGold=Math.max(nextGold,3.2);
}
function fruitShower(dt){
  if(marcoAge===Infinity)return;
  marcoAge+=dt;
  if(marcoGroup<4&&marcoAge>=marcoGroup*.44){
    const kinds=[1,2,3,4,5,8];
    note([523,659,784,1046][marcoGroup]);
    for(let i=0;i<3;i++){
      const kind=kinds.splice(Math.floor(Math.random()*kinds.length),1)[0];
      const lane=(i+.5)/3, x=lane*W, y=H+size*(.55+random(0,.35));
      const apex=H*([.32,.56,.42,.67][marcoGroup]+random(-.055,.055));
      const duration=random(.81,1.02);
      fruits.push({kind,x,y,marco:true,vx:((.5-lane)*.17+random(-.06,.06))*W/duration,
        vy:-2*(y-apex)/duration,g:2*(y-apex)/duration**2,angle:random(-.4,.4),spin:random(-1.3,1.3)});
    }
    marcoGroup++;
  }
  if(marcoAge>2.65){$('#marco').hidden=true;marcoAge=Infinity}
}
function popSticker(f){
  slowLeft=SLOW_TIME;
  if(MARCO_FACES.has(f.kind))bringFruit();
  else nextWave=Math.min(nextWave,clock+.18);
  const palette=['#ffae00','#09887a','#eb5684','#8448c9','#2697de'];
  [1046,1318,1568].forEach((pitch,i)=>note(pitch,.065+i*.08));
  if(!reduce)bits.push({pulse:true,x:f.x,y:f.y,vx:0,vy:0,life:.56});
  bits.push({...f,sticker:true,vx:f.vx*.12,vy:-size*1.6,spin:random(-1,1),life:.36});
  for(let i=0;i<(reduce?7:34);i++){
    const a=2*Math.PI*i/34+random(-.12,.12),speed=random(1.3,4)*size;
    bits.push({confetti:true,x:f.x,y:f.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-size*1.25,
      color:palette[i%palette.length],r:random(.035,.076)*size,angle:a,spin:random(-11,11),life:random(.4,.8)});
  }
}
function slice(f,angle){
  fruits.splice(fruits.indexOf(f),1);
  if(f.kind===GOLD_FACE){
    score=STROKES;ending=1;fruits.length=0;strokes.length=0;
    progress();win(true);
    if(!reduce)goldBurst(f.x,f.y,W,H,screenCanvas);
    return;
  }
  const special=f.kind===POMEGRANATE;
  combo=clock-lastHit<=COMBO_TIME?combo+1:1;
  bestCombo=Math.max(bestCombo,combo);
  lastHit=clock;
  if(special)bonusHit=clock;
  if(isFace(f.kind))popSticker(f);
  else splitFruit(f,angle,special);
  const gain=Math.min(special?BONUS:isFace(f.kind)?FACE_BONUS:1,STROKES-score);
  for(let i=0;i<gain;i++)addStroke(score++,reduce?0:i*.062,i===0?f:null,angle);
  progress();
  note([392,494,587,659,784,880,1046][Math.min(6,combo-1)]);
  if(!swipeHits||elapsed-firstCut>.42){firstCut=elapsed;swipeHits=0}
  if(++swipeHits===3){
    trisAt=elapsed;trisCount++;
    [987,1318,1568,1976].forEach((pitch,i)=>note(pitch,.035+i*.058));
  }
  if(special)[784,988,1175,1568].forEach((pitch,i)=>note(pitch,.07*(i+1)));
  if(score===STROKES){
    ending=.001;
    if(marcoAge===Infinity)fruits.length=0;
    else for(let i=fruits.length-1;i>=0;i--)if(!fruits[i].marco)fruits.splice(i,1);
  }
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
  if(gold&&(touches(gold,size*.4)||gold.tail.some(p=>clock-p.time<.05&&touches(p,size*.4)))){
    slice(gold,angle);return;
  }
  for(let i=fruits.length-1;i>=0&&!ending;i--){
    const f=fruits[i];
    if(f!==gold&&f.y<H+size*.3&&touches(f,size*.53))slice(f,angle);
  }
}
function release(){activePointer=null;trail.length=0}
screenCanvas.onpointerdown=e=>{
  if(ending||activePointer!==null||modal.open)return;
  audioOn();activePointer=e.pointerId;swipeHits=0;
  screenCanvas.setPointerCapture(e.pointerId);
  trail.length=0;
  trail.push({x:e.clientX,y:e.clientY,t:clock});
};
function move(e){
  if(e.pointerId!==activePointer||ending)return;
  const next={x:e.clientX,y:e.clientY,t:clock};
  if(trail.length)swipe(trail.at(-1),next);
  trail.push(next);
}
screenCanvas.onpointermove=move;
screenCanvas.onpointerup=e=>{move(e);if(e.pointerId===activePointer)activePointer=null};
screenCanvas.onlostpointercapture=e=>{if(e.pointerId===activePointer)release()};
screenCanvas.oncontextmenu=e=>e.preventDefault();
document.addEventListener('keydown',e=>{
  if(modal.open||mode!=='game'||ending)return;
  if(e.key==='Escape')pause();
  if(e.code==='Space'&&document.activeElement.tagName!=='BUTTON'){
    e.preventDefault();
    const f=fruits.find(f=>f.kind===GOLD_FACE&&Math.abs(f.x-W/2)<W*.1)
      ||fruits.find(f=>f.kind!==GOLD_FACE&&f.y<H-size*.3);
    if(f&&!e.repeat)slice(f,-.5);
  }
});

// Each impact leaves a connected splash and a few running drops on the glass.
function splash(f,angle,special){
  const radius=size*(special?1.52:1.04)*(reduce ? .65 : 1);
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
  splashes.push({x:f.x,y:f.y,path,drips,age:0,color:colors[f.kind],special});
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
function drawFruit(f){
  const special=f.kind===POMEGRANATE;
  const diameter=special||isFace(f.kind)?size*1.13:size;
  if(isFace(f.kind)&&!f.sticker){
    callout('+'+FACE_BONUS,f.x,f.y-size*.73,size*.245,'#7434b4');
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
  }else{
    ctx.shadowColor=isFace(f.kind)?'#a143ea':'#30101e50';
    ctx.shadowBlur=isFace(f.kind)?20:12;ctx.shadowOffsetY=isFace(f.kind)?1:7;
  }
  ctx.drawImage(sprites[f.kind],-diameter*.5,-diameter*.5,diameter,diameter);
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
  if(mode!=='game')return;
  animation=requestAnimationFrame(tick);
  if(modal.open)return;
  const dt=Math.max(0,Math.min(.04,(now-lastFrame)/1000));
  lastFrame=now;slowLeft=Math.max(0,slowLeft-dt);
  const motion=dt*(1-.59*Math.min(1,slowLeft/.3));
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
  ctx.clearRect(0,0,W,H);
  paintFrame(dt);
  drawSplashes(dt);
  for(let i=bits.length-1;i>=0;i--){
    const p=bits[i];p.life-=dt;
    if(p.life<0){bits.splice(i,1);continue}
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
  for(let i=fruits.length-1;i>=0;i--){
    const f=fruits[i];
    if(f.kind===GOLD_FACE)continue;
    f.x+=motion*f.vx;f.y+=motion*(f.vy+motion*f.g/2);f.vy+=motion*f.g;f.angle+=motion*f.spin;
    if(f.vy>0&&f.y>H+size){fruits.splice(i,1);continue}
  }
  drawLinks();
  for(let i=fruits.length-1;i>=0;i--)if(fruits[i].kind!==GOLD_FACE)drawFruit(fruits[i]);
  drawCombo();
  const gold=fruits.find(f=>f.kind===GOLD_FACE);
  if(gold&&!flyGold(gold,dt))fruits.splice(fruits.indexOf(gold),1);
  drawTrail();
  if(ending&&!strokes.length){
    ending+=dt;
    if(ending>1&&marcoAge>1.9)win();
  }
}
new ResizeObserver(resize).observe(stage);
resize();
