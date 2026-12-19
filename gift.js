'use strict';

// The last cut opens a keepsake. The downloaded canvas has no wrapper or UI.
function giftPaper(color,seed){
  const sheet=canvas(1200,1600),g=sheet.getContext('2d'),rng=seeded(seed);
  g.fillStyle=color;g.fillRect(0,0,1200,1600);
  const grain=canvas(160,160),b=grain.getContext('2d'),pixels=b.createImageData(160,160);
  for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=rng()*19;
  b.putImageData(pixels,0,0);
  g.fillStyle=b.createPattern(grain,'repeat');g.fillRect(0,0,1200,1600);
  return sheet;
}
function stamp(g,c,x,y,w,a=0){
  const h=w*c.height/c.width;
  g.save();g.translate(x,y);g.rotate(a);
  g.drawImage(c,-w/2,-h/2,w,h);g.restore();
}
function wrapping(){
  const c=giftPaper('#ffe6b1',317),g=c.getContext('2d');
  const rng=seeded(204),kinds=[8,2,3,5,1,7,9,7];
  for(let y=0;y<8;y++)for(let x=0;x<6;x++){
    const k=kinds[(3*y+x)%kinds.length];
    stamp(g,sprites[k],(x+(y%2 ? .15 : .64))*225,y*225+82,k===7?105:158,(rng()-.5)*1.7);
  }
  g.save();
  g.shadowColor='#74221866';g.shadowBlur=22;g.shadowOffsetY=11;
  g.fillStyle='#be2c21';g.fillRect(528,0,144,1600);g.fillRect(0,728,1200,144);
  g.restore();
  function ribbon(){
    g.fillStyle='#dd3b26';g.fillRect(-65,-820,130,1640);
    for(let i=0;i<180;i++){
      g.fillStyle=rng()>.5?'#ffcd9740':'#9621392a';
      g.fillRect(rng()*124-62,-830+rng()*1680,1+rng()*2,rng()*450);
    }
    g.fillStyle='#ffae71';g.fillRect(-59,-820,4,1640);g.fillRect(55,-820,4,1640);
  }
  g.translate(600,800);ribbon();g.save();g.rotate(Math.PI/2);ribbon();g.restore();
  // Folded silk loops and two notched tails sit over the crossed ribbons.
  function shape(path,color){
    g.fillStyle=color;g.fill(new Path2D(path));
  }
  g.rotate(-.08);
  for(const sign of [-1,1]){
    g.save();g.scale(sign,1);
    shape('M12 0 Q38 122 158 358 L186 254 L297 268 Q149 111 42 -20Z','#ad241c');
    shape('M16 0 Q53 120 156 339 L182 242 L278 258 Q133 100 36 -20Z','#e84226');
    shape('M0 0 C129 -210 267 -292 314 -173 Q404 72 46 63Z','#ad241c');
    shape('M0 -7 C123 -201 258 -270 306 -172 Q331 -108 303 -70 Q225 -150 35 33Z','#ef532e');
    shape('M45 -26 Q249 -249 301 -161 Q264 -198 217 -163 Q161 -133 45 -26Z','#ff9860');
    shape('M42 35 Q198 -116 303 -70 Q232 33 42 35Z','#811f24');
    shape('M42 35 Q210 -4 303 -70 Q246 36 42 35Z','#f27349');
    g.restore();
  }
  g.fillStyle='#a91f22';g.beginPath();g.roundRect(-70,-75,140,147,42);g.fill();
  g.fillStyle='#f56338';g.beginPath();g.roundRect(-64,-77,126,126,38);g.fill();
  g.fillStyle='#ffad64';g.fillRect(-29,-59,52,6);
  return c;
}

async function postcard(){
  await Promise.all([ready,document.fonts.load('700 110px Fraunces'),document.fonts.load('italic 600 154px Fraunces')]);
  const card=giftPaper('#fff7e2',28),g=card.getContext('2d');
  const brushmark=canvas(850,85);flourish(brushmark,'#f8ac3b',0,false);
  stamp(g,brushmark,600,339,784,-.024);
  stamp(g,sprites[3],153,126,207,-.25);
  stamp(g,sprites[2],1027,114,200,.22);
  stamp(g,sprites[7],295,77,82,-1.7);
  g.textAlign='center';g.fillStyle='#411c32';g.font='700 114px Fraunces';
  g.fillText('Buon',600,146);
  g.font='italic 600 157px Fraunces';g.fillStyle='#d94626';
  g.fillText('compleanno!',600,298,1060);
  g.font='italic 600 52px Fraunces';g.fillStyle='#411c32';
  g.fillText('Ti auguriamo tanta tanta frutta!',600,422,1080);
  // Decode one print at a time to keep the memory footprint down on phones.
  for(let i=0;i<gallery.length;i++){
    const art=await artwork(gallery[i],{deferShout:true});
    const w=456*art.width/art.height, tilt=[-.052,.035,-.028,.036,-.034,.046][i];
    g.save();g.translate(223+i%3*377,697+Math.floor(i/3)*499);g.rotate(tilt);
    g.shadowColor='#44231c42';g.shadowBlur=18;g.shadowOffsetY=10;
    g.fillStyle='#fffef6';g.fillRect(-w/2-12,-240,w+24,480);
    g.shadowColor='transparent';stamp(g,art,0,0,w);
    g.restore();
  }
  for(const [k,x,y,w,t] of [[7,77,1505,131,-.4],[9,215,1489,198,-.2],[5,411,1513,158,.28],
    [1,600,1488,194,-.14],[8,780,1504,159,.14],[3,957,1485,207,.6],[7,1111,1522,119,.7]]){
    stamp(g,sprites[k],x,y,w,t);
  }
  return card;
}

async function openGift(){
  if(unlocked.size!==gallery.length)return;
  audioOn();
  const prior=current,priorMode=mode;
  let card;
  try{card=await postcard()}
  catch{popup('Couldn’t open the gift','<p>Reopen the gallery to try again.</p>');return}
  if(prior!==current||mode!==priorMode||modal.open)return;
  view('finish');
  current={name:'Buon compleanno'};source=card;
  card.ariaLabel='Buon compleanno! Ti auguriamo tanta tanta frutta! A birthday card with all six paintings.';
  const finish=$('#finish'),wrap=document.createElement('button');
  finish.className='gift wrapped';
  wrap.id='wrap';wrap.ariaLabel='Unwrap birthday card';
  const paper=wrapping();
  for(let i=0;i<2;i++){
    const half=canvas(1200,800);
    half.getContext('2d').drawImage(paper,0,-800*i);
    wrap.append(half);
  }
  $('#frame').replaceChildren(card,wrap);
  $('#save').ariaLabel=$('#save').title='Save birthday card';
  $('#save').hidden=false;$('#ask').hidden=true;
  $('#replay').innerHTML='<svg><use href="#again"/></svg>Play again';
  $('#replay').onclick=()=>begin(gallery[0]);
  let previous,distance,opened=false;
  function unwrap(){
    if(opened)return;
    opened=true;
    finish.classList.remove('wrapped');
    finish.onpointerdown=finish.onpointermove=finish.onpointerup=finish.onpointercancel=null;
    wrap.disabled=true;
    if(reduce)wrap.remove();
    else{
      wrap.onanimationend=e=>{if(e.animationName==='unwrap-top')wrap.remove()};
      celebrate(true);
    }
    audioOn();splish(true);
    [523,659,784,1046,1318,1568,2093].forEach((pitch,i)=>note(pitch,.07*i));
    $('#save').focus({preventScroll:true});
  }
  finish.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    const target=wrap.contains(e.target)?wrap:finish;
    target.setPointerCapture(e.pointerId);
    previous=e;
    distance=0;
  };
  function cut(e){
    if(previous?.pointerId!==e.pointerId)return;
    const {x,y,width,height}=wrap.getBoundingClientRect();
    distance+=distanceInside(previous,e,x,y,width,height);
    previous=e;
    if(distance>=25)unwrap();
  }
  finish.onpointermove=cut;
  finish.onpointerup=e=>{cut(e);if(e.isPrimary)previous=null};
  finish.onpointercancel=e=>{if(e.isPrimary)previous=null};
  wrap.onclick=unwrap;
  wrap.focus({preventScroll:true});
}

// A one-time joke per page load. Both choices save the same clean PNG.
let giftDownloaded=false;
function offerPro(){
  const dialog=$('#pro'),title=$('#pro-title'),activate=$('#activate'),skip=$('#skip');
  const panel=$('#pro-panel'),flights=$('#flights');
  let timer;
  function showOffer(confirm){
    panel.hidden=false;
    flights.hidden=true;
    $('#offer').hidden=$('#terms').hidden=confirm;
    title.textContent=confirm?'Sei sicura di voler rinunciare a tutta questa frutta?':'Sblocca il tuo regalo.';
    activate.textContent=confirm?'Ci ho ripensato, passo a Pro':'Attiva Platonic Pro →';
    skip.textContent=confirm?'Continua senza vantaggi esclusivi':'No grazie, preferisco la versione gratuita.';
    skip.onclick=confirm?searchFlights:()=>showOffer(true);
    if(dialog.open)title.focus();
  }
  function finishDownload(){
    dialog.close();
    giftDownloaded=true;
    downloadImage();
  }
  function searchFlights(){
    panel.hidden=true;
    flights.hidden=false;
    dialog.setAttribute('aria-labelledby','flights');
    tourism.downloadBanner(flights);
    timer=setTimeout(finishDownload,3000);
  }
  dialog.onclose=()=>{
    clearTimeout(timer);
    flights.replaceChildren();
    dialog.setAttribute('aria-labelledby','pro-title');
  };
  activate.onclick=finishDownload;
  showOffer(false);
  dialog.showModal();
}
