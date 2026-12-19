'use strict';
const tourism=(()=>{
  const destination='https://www.tripadvisor.it/Tourism-g2357586-Zelarino_Mestre_Veneto-Vacations.html';
  const booking={x:224,y:243,w:237,h:47};
  const photo=new Image();
  const slogans=[
    ['Visit Zelarino™'],
    ['Zelarino 2026:','Tutto quello che c’è da sapere'],
    ['Hai già prenotato le tue','vacanze a Zelarino?'],
    ['Perché sei ancora qui?','ZELARINO TI ASPETTA.']
  ];
  const width=480,height=308,pad=24;
  let deck=[],ad,cut,gesture=0,flight=null;

  function clearBooking(){
    screenCanvas.style.cursor='';
    if(ad)ad.tap=null;
  }
  function reset(){
    clearBooking();
    ad=cut=null;
    flight=null;
    deck=[];
  }
  function show(){
    clearBooking();
    if(!deck.length){
      deck=slogans.slice();
      for(let i=deck.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [deck[i],deck[j]]=[deck[j],deck[i]];
      }
    }
    ad={lines:deck.pop(),flight:Math.random()<.30,start:elapsed,gesture,corner:0};
    cut=null;
  }
  function box(g,color,x,y,w,h,r){
    g.fillStyle=color;
    g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
  }
  // Prepare the shared photo, shading and lettering before the first hit.
  let backdrop;
  photo.onload=()=>{backdrop=posterBase()};
  photo.src='assets/zelarino.webp';
  function label(g,str,x,y,px,color,max=448){
    g.font='900 '+px+'px "Avenir Next",Arial,sans-serif';
    g.textAlign='center';g.fillStyle=color;g.fillText(str,x,y,max);
  }
  function posterBase(){
    // Include the card shadow in the cached poster, outside its hit area.
    const c=canvas((width+2*pad)*2,(height+2*pad)*2),g=c.getContext('2d');
    g.scale(2,2);g.translate(pad,pad);
    g.shadowColor='#00142c88';g.shadowBlur=22;g.shadowOffsetY=9;
    box(g,'white',0,0,width,height,18);
    g.shadowColor='transparent';
    g.beginPath();g.roundRect(5,5,470,298,14);g.clip();
    g.fillStyle='#007fc5';g.fillRect(0,0,width,height);
    if(photo.naturalWidth)g.drawImage(photo,0,-38,480,275);
    const shade=g.createLinearGradient(0,112,0,228);
    shade.addColorStop(0,'#001c5400');shade.addColorStop(.59,'#001947ee');shade.addColorStop(1,'#001947');
    g.fillStyle=shade;g.fillRect(0,112,width,126);
    box(g,'#ed1454',15,15,168,29,6);
    label(g,'OFFERTA LAMPO',99,36,17,'white',155);
    label(g,'★★★★★',269,40,30,'#ffde28');
    return c;
  }
  function poster(a){
    const base=backdrop||posterBase();
    const c=canvas(base.width,base.height),g=c.getContext('2d');
    g.drawImage(base,0,0);
    g.scale(2,2);g.translate(pad,pad);
    g.beginPath();g.roundRect(5,5,470,298,14);g.clip();
    if(a.lines.length===1)label(g,a.lines[0],240,207,48,'#ffde28');
    else{
      label(g,a.lines[0],240,182,24,'white');
      label(g,a.lines[1],240,216,32,'#ffde28');
    }
    g.fillStyle='#fff9e6';g.fillRect(0,232,width,76);
    if(a.flight){
      label(g,'Ricerca voli per Zelarino…',174,258,21,'#002362',307);
      box(g,'#c1d5e6',22,269,290,15,8);
      box(g,'#00b888',22,269,281,15,8);
      label(g,'✈ 97% completato',400,255,16,'#002362',132);
      label(g,'TAGLIA  +3',400,284,19,'#cf0644');
    }else{
      label(g,'TAGLIA LO SPOT',115,263,19,'#002362',192);
      label(g,'+3 PUNTI',115,288,23,'#cf0644');
      const shine=g.createLinearGradient(0,244,0,292);
      shine.addColorStop(0,'#ff8065');shine.addColorStop(.48,'#ff3841');shine.addColorStop(1,'#d00041');
      const {x,y,w,h}=booking;
      box(g,'#940034',x,y+5,w,h,24);
      box(g,shine,x,y,w,h,24);
      label(g,'PRENOTA ORA ›',342,274,23,'white',211);
    }
    return c;
  }
  function layout(a){
    const w=Math.min(W*.90,H*.82,Math.sqrt(W*H*.30*width/height),760);
    const k=w/width,h=height*k;
    const age=elapsed-a.start;
    const x=(W-w)/2+(reduce?0:Math.pow(Math.max(0,1-age/.30),3)*W);
    return {x,y:Math.max(68,(H-h)*.46),w,h,k,age};
  }
  const corners=[[451,29],[29,279],[451,128],[29,29]];
  function overBooking(e){
    if(!ad?.image||ad.flight||ending||modal.open||mode!=='game')return false;
    const {x,y,k,age}=layout(ad);
    const u=(e.clientX-x)/k,v=(e.clientY-y)/k;
    const {x:left,y:top,w,h}=booking;
    const dx=Math.max(left+h/2-u,0,u-(left+w-h/2));
    return age<5&&Math.hypot(dx,v-top-h/2)<=h/2;
  }
  function dodge(e){
    if(!ad||modal.open||mode!=='game')return;
    const {x,y,k}=layout(ad),[u,v]=corners[ad.corner];
    if(Math.hypot(e.clientX-x-u*k,e.clientY-y-v*k)<Math.max(24,30*k)){
      ad.corner=(ad.corner+1)%corners.length;
    }
  }
  function hover(e){
    if(!ad)return;
    dodge(e);
    screenCanvas.style.cursor=overBooking(e)?'pointer':'';
    const tap=ad?.tap;
    if(tap&&tap.id===e.pointerId&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>10)ad.tap=null;
  }
  function drawCard(a){
    ctx.drawImage(a.image,-pad,-pad,width+2*pad,height+2*pad);
    const [x,y]=corners[a.corner];
    ctx.fillStyle='#07162b';ctx.strokeStyle='white';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(x,y,17,0,2*Math.PI);ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.moveTo(x-6,y-6);ctx.lineTo(x+6,y+6);
    ctx.moveTo(x+6,y-6);ctx.lineTo(x-6,y+6);ctx.stroke();
  }
  function draw(){
    if(ending)flight=null;
    if(ad&&(elapsed-ad.start>=5||ending)){clearBooking();ad=null}
    if(ad){
      const {x,y,k,age}=layout(ad);
      if(!ad.image||(!ad.loaded&&photo.naturalWidth)){
        ad.image=poster(ad);ad.loaded=!!photo.naturalWidth;
      }
      ctx.save();ctx.translate(x,y);ctx.scale(k,k);
      ctx.globalAlpha=Math.min(1,(5-age)*5);
      drawCard(ad);ctx.restore();
    }
    if(cut)drawCut();
    if(flight){
      const {x,y,k,age}=flightLayout();
      updateFlight(flight,age);
      ctx.save();ctx.translate(x,y);ctx.scale(k,k);
      ctx.globalAlpha=Math.min(1,age*9);
      drawBar(flight,age);ctx.restore();
    }
  }
  const barHeight=80,barPad=16;
  function flightLayout(){
    const {w,y,h,age}=layout(flight);
    const k=Math.min(1.25,Math.max(w,Math.min(360,W*.94))/width);
    return {x:(W-width*k)/2,y:Math.min(y+h+12,H-barHeight*k-8),
      w:width*k,h:barHeight*k,k,age};
  }
  // Once the search stalls at 97%, reuse the finished bitmap until sliced.
  function updateFlight(flight,age){
    if(flight.progress===.97)return;
    const progress=reduce||age>=1.6 ? .97 : .97*(1-(1-age/1.6)**3);
    if(!flight.image){
      flight.image=canvas((width+2*barPad)*2,(barHeight+2*barPad)*2);
      const g=flight.image.getContext('2d');
      g.scale(2,2);g.translate(barPad,barPad);
      g.shadowColor='#00142c66';g.shadowBlur=14;g.shadowOffsetY=5;
      box(g,'white',0,0,width,barHeight,16);
      g.shadowColor='transparent';
      box(g,'#002362',4,4,width-8,72,12);
      g.textBaseline='middle';g.fillStyle='white';g.font='900 23px "Avenir Next",Arial,sans-serif';
      g.fillText('Caricando i voli per Zelarino',20,29,340);
    }
    const g=flight.image.getContext('2d');
    g.fillStyle='#002362';g.fillRect(382,10,82,38);
    g.textAlign='right';g.fillStyle='#ffde28';
    g.fillText(Math.round(progress*100)+'%',460,29);
    box(g,'#496390',20,51,440,12,6);
    box(g,'#00d6a0',20,51,440*progress,12,6);
    flight.progress=progress;
  }
  function drawBar(bar,age){
    ctx.drawImage(bar.image,-barPad,-barPad,width+2*barPad,barHeight+2*barPad);
    if(bar.progress!==.97)return;
    // Keep the bar cached and spin only the ring with the game clock.
    const angle=reduce?0:age*2*Math.PI/.9;
    ctx.lineWidth=3.5;ctx.lineCap='round';
    ctx.strokeStyle='#496390';
    ctx.beginPath();ctx.arc(382,29,10.5,0,2*Math.PI);ctx.stroke();
    ctx.strokeStyle='#00d6a0';
    ctx.beginPath();ctx.arc(382,29,10.5,angle,angle+Math.PI*1.35);ctx.stroke();
  }
  function drawCut(){
    const {x,y,w,h,k,angle,start,points}=cut,t=elapsed-start;
    if(t>.72){cut=null;return}
    const cx=x+w/2,cy=y+h/2;
    ctx.save();ctx.globalAlpha=Math.min(1,(.72-t)*4);
    if(!reduce)for(const side of [-1,1]){
      ctx.save();
      ctx.translate(cx-side*Math.sin(angle)*t*w*.65,cy+side*Math.cos(angle)*t*h+H*t*t*2);
      ctx.rotate(angle+side*t*1.6);
      ctx.beginPath();ctx.rect(-w,side>0?0:-w,2*w,w);ctx.clip();
      ctx.rotate(-angle);ctx.translate(-w/2,-h/2);ctx.scale(k,k);
      if(points)drawCard(cut);else drawBar(cut,cut.age);
      ctx.restore();
    }
    if(!points){ctx.restore();return}
    ctx.font='900 44px Arial';ctx.textAlign='center';ctx.lineWidth=7;
    ctx.strokeStyle='#041945';ctx.fillStyle='#ffe42b';
    ctx.strokeText('+'+points,cx,cy-54*t);ctx.fillText('+'+points,cx,cy-54*t);
    ctx.restore();
  }
  function destroy(angle,target=ad||flight){
    if(!target?.image||(target===ad&&elapsed-ad.start>=5))return false;
    startInternCountdown();
    if(target===flight){
      cut={...flight,...flightLayout(),angle,start:elapsed};
      flight=null;
      splish(false);
      return true;
    }
    const points=Math.min(3,STROKES-score);
    cut={...ad,...layout(ad),angle,points,start:elapsed};
    // The swipe that cut the poster must not also dismiss its loading bar.
    flight??={start:elapsed,gesture,distance:0};
    clearBooking();
    ad=null;
    award(points,null,angle);
    splish(true);
    return true;
  }
  function swipe(a,b){
    if(flight&&gesture!==flight.gesture&&flight.image&&crosses(flight,flightLayout(),a,b))return true;
    if(!ad||gesture===ad.gesture||elapsed-ad.start<.22)return false;
    return crosses(ad,layout(ad),a,b);
  }
  function crosses(target,{x,y,w,h},a,b){
    const length=distanceInside(a,b,x,y,w,h);
    if(!length){target.distance=0;return false}
    target.distance+=length;
    if(target.distance>=Math.min(48,w*.15,h*.5))destroy(Math.atan2(b.y-a.y,b.x-a.x),target);
    return true;
  }
  function press(e){
    gesture++;
    if(flight)flight.distance=0;
    if(!ad)return;
    ad.distance=0;
    const corner=ad.corner;
    dodge(e);
    // A tap on the fleeing × must never activate the button behind it.
    ad.tap=e.button===0&&corner===ad.corner&&overBooking(e)
      ?{x:e.clientX,y:e.clientY,id:e.pointerId}:null;
  }
  function finish(e){
    const tap=ad?.tap;
    if(!tap||tap.id!==e.pointerId)return;
    ad.tap=null;
    if(!overBooking(e)||Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>10)return;
    window.open(destination,'_blank','noopener,noreferrer');
    pause();
  }
  // The birthday card has its own search, independent of the playable ad.
  function downloadBanner(container){
    const bar={},start=performance.now();
    updateFlight(bar,0);
    container.replaceChildren(bar.image);
    function tick(now){
      if(!bar.image.isConnected)return;
      updateFlight(bar,(now-start)/1000);
      if(bar.progress<.97)requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
  return {reset,show,draw,swipe,press,hover,finish,destroy,downloadBanner};
})();
