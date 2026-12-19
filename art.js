'use strict';
const $ = selector => document.querySelector(selector);
const random = (a,b) => a + Math.random()*(b-a);
function seeded(seed){
  return () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
function canvas(w,h){
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
async function image(src){
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

const sprites = [];
const ROTTEN='rotten';
const POMEGRANATE=9;
const GOLD_FACE=10;
const FIRST_FACE=GOLD_FACE+1;
// Atlas order: moustache (Andrea, bald), cowboy hat (Marco), red jumper (Marco), dessert (Andrea), square (Massimo).
const MARCO_FACES=new Set([FIRST_FACE+1,FIRST_FACE+2]);
const isFace=kind=>kind>=FIRST_FACE;
const ready = Promise.all([
  image('assets/fruit.webp'),image('assets/pomegranate.webp'),image('assets/friends.webp'),
  image('assets/gold.webp'),image('assets/rotten.webp')
]).then(([atlas,pom,faces,gold,rotten])=>{
  sprites[ROTTEN]=rotten;
  for(let i=0;i<9;i++){
    const c = canvas(418,418);
    c.getContext('2d').drawImage(atlas,i%3*418,Math.floor(i/3)*418,418,418,0,0,418,418);
    sprites.push(c);
  }
  sprites[POMEGRANATE]=pom;
  sprites[GOLD_FACE]=gold;
  const side=faces.height;
  for(let x=0;x<faces.width;x+=side){
    const c=canvas(side,side);
    c.getContext('2d').drawImage(faces,x,0,side,side,0,0,side,side);
    sprites.push(c);
  }
  decorate();
});
function paper(){
  const c=canvas(200,200),ctx=c.getContext('2d'), noise=ctx.createImageData(200,200);
  for(let i=0;i<noise.data.length;i+=4){
    noise.data[i]=noise.data[i+1]=noise.data[i+2]=Math.random()*255;
    noise.data[i+3]=255;
  }
  ctx.putImageData(noise,0,0);
  document.body.style.setProperty('--grain','url('+c.toDataURL()+')');
}
paper();

// A sweep of individual bristles with a scattering of paint flecks.
function flourish(c,color,curve=0,scatter=true){
  const g=c.getContext('2d'), rng=seeded(87),w=c.width,h=c.height;
  g.strokeStyle=g.fillStyle=color;
  for(let i=0;i<300;i++){
    const v=rng()-.5, y=h*(.5+v*.41);
    const x0=w*(rng()*.09+Math.abs(v)*.08),x1=w*(1-rng()**3*.22-Math.abs(v)*.07);
    g.globalAlpha=rng()*.7;
    g.beginPath();g.moveTo(x0,y+h*.13);
    g.quadraticCurveTo(w*.36,y-h*(.32+curve),x1,y+h*(rng()*.13+.06-v*.22));
    g.lineWidth=1+rng()*h*.035;g.stroke();
  }
  if(!scatter)return;
  for(let i=0;i<55;i++){
    const r=(rng()**4*9+1.5)*w/800;
    g.globalAlpha=.25+rng()*.75;
    g.beginPath();g.ellipse(w*rng(),h*rng(),r*1.4,r,rng()*3,0,7);g.fill();
  }
}
flourish($('#underline'),'#e55230',0,false);

function decorate(){
  if(!sprites.length)return;
  const {clientWidth:w,clientHeight:h}=$('#stage');
  const tall=w/h<=.8, unit=tall?Math.min(w,h*.55):Math.min(w,h*1.68);
  const root=$('#decor');
  root.replaceChildren();
  function place(c,x,y,size,angle,opacity=1){
    Object.assign(c.style,{left:x+'%',top:y+'%',width:(unit*size/100)+'px',rotate:angle+'deg',opacity,
      animationDelay:(-x%6)+'s',animationDuration:(5+y%4)+'s'});
    root.append(c);
  }
  function dab(color,...args){
    const c=canvas(900,320);
    flourish(c,color,.16);
    place(c,...args);
  }
  function fruit(i,...args){
    const c=canvas(418,418);
    c.getContext('2d').drawImage(sprites[i],0,0,c.width,c.height);
    place(c,...args);
  }
  if(tall){
    dab('#eea822',5,21,48,-32,.75);
    dab('#ec6a5a',99,82,52,-42,.67);
    dab('#a680b7',8,84,47,29,.62);
    fruit(3,11,20,h<720?26:30,-14);
    fruit(2,87,h<720?19:22,h<720?22:25,19);
    fruit(7,57,15,10,-115);
    fruit(POMEGRANATE,12,h<720?87:84,h<720?30:35,-9);
    fruit(1,91,83,32,15);
    fruit(7,53,91,13,52);
  }else{
    dab('#f6ac20',10,29,32,-32,.73);
    dab('#e37865',94,75,32,-39,.68);
    dab('#9972a2',11,80,34,32,.68);
    dab('#eca228',94,26,27,34,.72);
    fruit(3,13,26,15.7,-16);
    fruit(2,58,13,9.2,22);
    fruit(1,89,26,16.8,14);
    fruit(POMEGRANATE,12,75,19.8,-7);
    fruit(5,87,75,15.5,-14);
    fruit(7,32,15,5.8,-104);
    fruit(7,76,86,6.8,29);
    fruit(7,6,53,5.1,95);
    fruit(7,72,25,3.7,-13);
    fruit(8,42,91,10.6,24);
  }
}

// Painting orientation is independent of the orientation of the source file.
async function artwork(entry,{deferShout=false}={}){
  const img=await image(entry.src);
  const q=entry.turn||0, portrait=Math.abs(q)%2;
  const scale=Math.min(1,1448/Math.max(img.width,img.height));
  const w=Math.round(img.width*scale),h=Math.round(img.height*scale);
  const c=canvas(portrait?h:w,portrait?w:h),g=c.getContext('2d');
  g.translate(c.width/2,c.height/2);g.rotate(q*Math.PI/2);
  g.drawImage(img,-w/2,-h/2,w,h);
  if(entry.photo) oilPaint(c);
  if(entry.shout){
    try{await document.fonts.load(shoutStyle(c).font,'?!')}catch{}
    if(!deferShout)shout(c,entry.shout);
  }
  return c;
}

// The painted fig stands for “Fico” in “Ma quanto sono Fico ?!”
function shoutStyle(c){
  const px=Math.round(c.width*.17);
  return {px,font:'italic 600 '+px+'px Fraunces,Georgia,serif'};
}
function shout(c,[x,y]){
  const {px,font}=shoutStyle(c);
  const g=c.getContext('2d');
  g.save();
  g.setTransform(1,0,0,1,0,0);
  g.translate(c.width*x,c.height*y);g.rotate(.12);
  g.font=font;g.textAlign='center';g.textBaseline='alphabetic';
  g.lineJoin='round';g.lineWidth=px*.12;g.strokeStyle='#fff6e6';
  g.strokeText('?!',0,0);
  g.fillStyle='#000';g.fillText('?!',0,0);
  g.restore();
}

// For ordinary photographs, lay down three passes of shorter, finer strokes
// following local contours. Sample each pass from the original pixels.
function oilPaint(c){
  const w=c.width,h=c.height,ctx=c.getContext('2d'),rng=seeded(872);
  const pixels=ctx.getImageData(0,0,w,h).data;
  const index=(x,y)=>4*(Math.min(h-1,Math.max(0,Math.round(y)))*w+Math.min(w-1,Math.max(0,Math.round(x))));
  function value(x,y){
    const i=index(x,y);
    return .3*pixels[i]+.6*pixels[i+1]+.1*pixels[i+2];
  }
  ctx.save();ctx.resetTransform();ctx.lineCap='round';
  for(const scale of [.023,.011,.005]){
    const size=Math.max(2.2,scale*Math.max(w,h));
    for(let k=0;k<2.3*w*h/size**2;k++){
      const x=rng()*w,y=rng()*h,i=index(x,y);
      const dx=value(x+size,y)-value(x-size,y),dy=value(x,y+size)-value(x,y-size);
      if(scale<.01 && Math.abs(dx)+Math.abs(dy)<30 && rng()<.85)continue;
      const a=Math.atan2(-dx,dy)+.6*(rng()-.5);
      const u=Math.cos(a)*size,v=Math.sin(a)*size;
      const [r,g,b]=[pixels[i],pixels[i+1],pixels[i+2]];
      ctx.strokeStyle='rgb('+r+','+g+','+b+')';
      ctx.globalAlpha=.72;ctx.lineWidth=size;
      ctx.beginPath();ctx.moveTo(x-u,y-v);
      ctx.quadraticCurveTo(x-v*.36,y+u*.36,x+u,y+v);ctx.stroke();
      ctx.lineWidth=size*.09;ctx.globalAlpha=.1;
      ctx.strokeStyle=rng()>.5?'#fff6de':'#352435';
      ctx.beginPath();ctx.moveTo(x-u-v*.25,y-v+u*.25);
      ctx.lineTo(x+u-v*.25,y+v+u*.25);ctx.stroke();
    }
  }
  ctx.restore();
}

const STROKES=36;
const paint=$('#painting'), brush=paint.getContext('2d');
const strokes=[], dissolves=new Map();
let regions;

// The low-resolution study only chooses stroke boundaries. The brush
// samples the full-size painting before any finish-screen lettering.
function preparePaint(source,focus=[.5,.5],faceRadii){
  paint.width=source.width;paint.height=source.height;
  brush.strokeStyle=brush.fillStyle=brush.createPattern(source,'no-repeat');
  brush.imageSmoothingEnabled=false;
  strokes.length=0;dissolves.clear();
  const w=Math.max(24,Math.round(144*paint.width/Math.max(paint.width,paint.height)));
  const h=Math.max(24,Math.round(144*paint.height/Math.max(paint.width,paint.height)));
  const study=canvas(w,h).getContext('2d');
  study.drawImage(source,0,0,w,h);
  const rgb=study.getImageData(0,0,w,h).data;
  const cols=w/h>1.3?9:h/w>1.3?4:6, rows=STROKES/cols;
  const samples=[];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=4*(y*w+x);
    // Warp the distance field, leaving the sampled image coordinates intact.
    const u=x+2.7*Math.sin(y*.19+x*.11)+1.8*Math.sin(y*.38);
    const v=y+3.1*Math.sin(x*.17-y*.1)+1.5*Math.sin(x*.33);
    samples.push({x,y,u,v,r:rgb[i],g:rgb[i+1],b:rgb[i+2]});
  }
  regions=Array.from({length:STROKES},(_,i)=>{
    const x=Math.floor((i%cols+random(.23,.77))*w/cols);
    const y=Math.floor((Math.floor(i/cols)+random(.23,.77))*h/rows);
    return {...samples[y*w+x],w,h,points:[]};
  });
  // Reserve the closest seed for the portrait's last stroke. Leave room
  // for neighboring bristles (2.1 cells plus the round cap).
  let face;
  let background=samples;
  if(faceRadii){
    const x=focus[0]*w,y=focus[1]*h;
    const rx=faceRadii[0]*w+3,ry=faceRadii[1]*h+3;
    const distance=q=>Math.hypot((q.x+.5-x)/rx,(q.y+.5-y)/ry);
    face=regions.reduce((a,b)=>distance(a)<distance(b)?a:b);
    regions.splice(regions.indexOf(face),1);
    face.finalFace=true;
    background=[];
    for(const p of samples)(distance(p)<=1?face.points:background).push(p);
  }
  const sx=74*cols/w,sy=74*rows/h;
  for(let pass=0;pass<3;pass++){
    for(const region of regions)region.points.length=0;
    for(const p of background){
      let best,nearest=Infinity;
      for(const q of regions){
        const d=((p.u-q.u)*sx)**2+((p.v-q.v)*sy)**2+
          .36*((p.r-q.r)**2+(p.g-q.g)**2+(p.b-q.b)**2);
        if(d<nearest){nearest=d;best=q}
      }
      best.points.push(p);
    }
    for(const q of regions){
      if(!q.points.length)continue;
      for(const key of ['x','y','u','v','r','g','b']){
        let sum=0;
        for(const p of q.points)sum+=p[key];
        q[key]=sum/q.points.length;
      }
    }
  }
  for(const q of regions){
    const distance=Math.hypot(q.x/w-.5,q.y/h-.5);
    q.nearSubject=q.points.some(p=>Math.hypot(p.x/w-focus[0],p.y/h-focus[1])<.115);
    const chroma=Math.max(q.r,q.g,q.b)-Math.min(q.r,q.g,q.b);
    q.priority=distance+random(-.32,.32)-chroma*.0015-(q.nearSubject?1:0);
  }
  regions.sort((a,b)=>b.priority-a.priority);
  if(face)regions.push(face);
}
// Keep each batch of patches and every subject reveal in its original place
// in the sequence. Within that batch, prefer a patch close to the impact.
function nearbyPatch(pool,index,hit,w,h,batch=6){
  const end=Math.min(pool.length,(Math.floor(index/batch)+1)*batch);
  let best=index,distance=Infinity;
  for(let i=index;i<end;i++){
    const q=pool[i];
    if(q.finalFace||q.nearSubject!==pool[index].nearSubject)continue;
    const d=((q.x/q.w-.5)*w-hit.x)**2+((q.y/q.h-.5)*h-hit.y)**2;
    if(d<distance){distance=d;best=i}
  }
  return best;
}
function addStroke(index,delay,hit,angle){
  if(hit){
    const scale=Math.min(W/paint.width,H/paint.height);
    const p=nearbyPatch(regions,index,{x:hit.x-W/2,y:hit.y-H/2},paint.width*scale,paint.height*scale);
    [regions[index],regions[p]]=[regions[p],regions[index]];
  }
  const q=regions[index];
  dissolves.delete(q);
  q.angle=hit?angle:random(-1.3,1.3);
  const dx=Math.cos(q.angle),dy=Math.sin(q.angle);
  for(const p of q.points)p.order=p.x*dx+p.y*dy+random(-1,1);
  q.points.sort((a,b)=>a.order-b.order);
  strokes.push({region:q,age:-delay,drawn:0});
}
// Regions before score are the earned patches, including any queued bonus strokes.
function undoPaint(start,end){
  for(const q of regions.slice(start,end)){
    const pending=strokes.findIndex(s=>s.region===q);
    if(pending>=0)strokes.splice(pending,1);
    const cells=q.points.slice();
    for(let i=cells.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [cells[i],cells[j]]=[cells[j],cells[i]];
    }
    dissolves.set(q,{cells,age:0});
  }
}
function paintFrame(dt){
  const erasing=dissolves.size>0;
  for(const [q,d] of dissolves){
    d.age+=dt;
    const left=reduce?0:Math.floor(d.cells.length*Math.max(0,1-d.age/.46));
    const sx=paint.width/q.w,sy=paint.height/q.h;
    while(d.cells.length>left){
      const p=d.cells.pop(),x=Math.round(p.x*sx),y=Math.round(p.y*sy);
      brush.clearRect(x,y,Math.round((p.x+1)*sx)-x,Math.round((p.y+1)*sy)-y);
    }
    if(!left)dissolves.delete(q);
  }
  // Bristles extend beyond cell boundaries. Clear their fringe at zero.
  if(erasing&&!dissolves.size&&!score)brush.clearRect(0,0,paint.width,paint.height);
  if(!strokes.length)return;
  brush.lineCap='round';
  const cells=new Path2D();
  brush.beginPath();
  let changed=false;
  for(let k=strokes.length-1;k>=0;k--){
    const s=strokes[k],q=s.region;
    // A bonus or quick combo can queue several overlapping strokes.
    if(q.finalFace&&!reduce&&strokes.length>1){
      s.age=Math.min(0,s.age+dt);
      continue;
    }
    s.age+=dt;
    if(s.age<0)continue;
    const t=reduce?1:Math.min(1,s.age/.32);
    const n=Math.ceil(q.points.length*(1-(1-t)**2));
    const sx=paint.width/q.w,sy=paint.height/q.h;
    const dx=Math.cos(q.angle)*sx,dy=Math.sin(q.angle)*sy;
    // Cover each cell fully and feather the leading edge with bristles.
    for(;s.drawn<n;s.drawn++){
      changed=true;
      const p=q.points[s.drawn],x=(p.x+.5)*sx,y=(p.y+.5)*sy;
      const len=random(.65,2.1);
      cells.rect(Math.floor(p.x*sx),Math.floor(p.y*sy),
        Math.ceil((p.x+1)*sx)-Math.floor(p.x*sx),Math.ceil((p.y+1)*sy)-Math.floor(p.y*sy));
      brush.moveTo(x-dx*len,y-dy*len);
      brush.lineTo(x+dx*len,y+dy*len);
    }
    brush.lineWidth=Math.min(sx,sy)*.7;
    if(t===1)strokes.splice(k,1);
  }
  // Batch all active strokes, including a ten-stroke pomegranate, into two draws.
  if(changed){
    brush.stroke();
    brush.fill(cells);
  }
  // Once every patch has landed, replace the accumulated antialiased edges
  // with the exact source pixels for the hold before the finish screen.
  if(!strokes.length&&score===STROKES)brush.drawImage(source,0,0);
}
function celebrate(golden){
  const palette=golden?['#ffbf00','#ed9116','#d19a2e','#ffd85b','#a76704']:
    ['#e46248','#d6991b','#904673','#7b8640','#df7970'];
  for(let i=0;i<52;i++){
    const fleck=canvas(60,26);
    flourish(fleck,palette[i%palette.length],0,false);
    fleck.className='confetti';
    fleck.style.setProperty('--breeze',random(-11,11)+'vw');
    Object.assign(fleck.style,{left:random(0,100)+'%',width:random(15,35)+'px',
      animationDuration:random(2.5,4.2)+'s',animationDelay:random(0,1.3)+'s'});
    fleck.onanimationend=()=>fleck.remove();
    $('#finish').append(fleck);
  }
}

// Draw in a centered 1000-unit square so the whole cloud fits in either orientation.
function drawGoldBlast(blast){
  const t=blast.age;
  const unit=Math.min(W/1000,H/1100,1.1);
  const clamp=x=>Math.max(0,Math.min(1,x));
  const zoom=1-clamp(1-(t+GOLD_FUSE)/.28)**3;
  const fade=clamp((BLAST_TIME-t)/(reduce ? .22 : .38));
  ctx.save();
  ctx.globalAlpha=fade*zoom;
  ctx.fillStyle='#28091df0';ctx.fillRect(0,0,W,H);
  ctx.translate(W*(.5+(blast.x-.5)*(1-zoom)),H*(.5+(blast.y-.5)*(1-zoom)));
  ctx.scale(unit,unit);
  ctx.lineJoin=ctx.lineCap='round';
  if(t<0){
    // Draw the two halves in blade coordinates, keeping the portrait upright.
    const r=size*.4/unit*(1-zoom)+210*zoom;
    const split=clamp((t+.24)/.21);
    ctx.globalAlpha=1;
    ctx.rotate(blast.angle);
    for(const side of [-1,1]){
      ctx.save();
      ctx.translate(side*split*36,side*split*split*48);
      ctx.beginPath();ctx.rect(-r,0,2*r,side*r);ctx.clip();
      ctx.rotate(-blast.angle);
      ctx.drawImage(sprites[GOLD_FACE],-r,-r,r*2,r*2);
      ctx.restore();
    }
    if(split>0){
      ctx.beginPath();ctx.moveTo(-520,0);ctx.lineTo(-520+1040*clamp(split*3),0);
      ctx.strokeStyle='#ff7500';ctx.lineWidth=28;ctx.stroke();
      ctx.strokeStyle='#fffcc5';ctx.lineWidth=12;ctx.stroke();
    }
    ctx.restore();return;
  }

  const age=reduce ? .82 : t;
  const rise=1-clamp(1-age/.74)**3;
  const shake=reduce?0:24*Math.exp(-6*age);
  ctx.translate(shake*Math.sin(age*95),shake*Math.sin(age*128));
  const glow=ctx.createRadialGradient(0,0,10,0,0,850);
  glow.addColorStop(0,'#ffec77');glow.addColorStop(.38,'#ff5100b0');glow.addColorStop(1,'#e8002f00');
  ctx.fillStyle=glow;ctx.fillRect(-850,-850,1700,1700);
  // Expanding pressure fronts and streaks behind the fireball.
  for(const delay of [0,.16]){
    const u=clamp((age-delay)/.76);
    if(u===0||u===1)continue;
    ctx.globalAlpha=fade*(1-u);
    ctx.beginPath();ctx.arc(0,0,110+Math.hypot(W,H)/unit*.55*(1-(1-u)**2),0,7);
    ctx.strokeStyle='#ff7000';ctx.lineWidth=50*(1-u);ctx.stroke();
    ctx.strokeStyle='#fffad4';ctx.lineWidth=19*(1-u);ctx.stroke();
  }
  ctx.globalAlpha=fade;
  const rand=seeded(1612);
  for(let i=0;i<60;i++){
    const a=2*Math.PI*(i+rand())/60,d=240+rand()*890;
    const x=Math.cos(a)*d,y=Math.sin(a)*d;
    ctx.beginPath();ctx.moveTo(x*rise,y*rise);
    ctx.lineTo(x*(rise-.28),y*(rise-.28));
    ctx.strokeStyle=i%3?'#ff8b21':'#fff5b4';ctx.lineWidth=2+rand()*8;ctx.stroke();
  }
  ctx.save();
  ctx.translate(0,230*rise);
  ctx.scale(.38+.62*rise,.32+.68*rise);
  mushroomCloud(age);
  ctx.restore();

  if(!reduce){
    // The red flags and broken hearts from the old gold fireworks rain back down.
    ctx.textAlign='center';ctx.textBaseline='middle';
    for(let i=0;i<86;i++){
      const a=i*2.4,speed=360+rand()*640;
      const travel=speed*(1-Math.exp(-4*age));
      const x=Math.cos(a)*travel,y=Math.sin(a)*travel*.86+520*age*age-285*age;
      const r=6+rand()*13;
      ctx.save();ctx.translate(x,y);ctx.rotate(a+age*4);
      if(i%4===0){
        ctx.font='68px sans-serif';ctx.fillText(i%8?'🚩':'💔',0,0);
      }else{
        ctx.fillStyle=i%3?'#ffc82b':'#fff7c0';ctx.strokeStyle='#f55717';ctx.lineWidth=3;
        sparkle(0,0,r);
      }
      ctx.restore();
    }
    if(age<.21){
      ctx.globalAlpha=(1-age/.21)**2;ctx.fillStyle='#fff9cd';
      ctx.fillRect(-W/unit,-H/unit,2*W/unit,2*H/unit);
    }
  }
  ctx.restore();
}

function mushroomCloud(age){
  // Draw from the incandescent stem out to the cooler edges of the cloud.
  const hot=ctx.createLinearGradient(0,-550,0,0);
  hot.addColorStop(0,'#ff5b00');hot.addColorStop(.5,'#ffbd12');hot.addColorStop(1,'#fffdb3');
  ctx.fillStyle=hot;ctx.strokeStyle='#961832';ctx.lineWidth=14;
  ctx.beginPath();ctx.moveTo(-265,-420);
  ctx.bezierCurveTo(-15,-320,-125,-80,-240,0);
  ctx.lineTo(240,0);ctx.bezierCurveTo(125,-80,15,-320,265,-420);
  ctx.closePath();ctx.stroke();ctx.fill();
  // Several lobes share one gradient to form a rolling billow.
  function puff(x,y,r,heat,phase){
    const fill=ctx.createRadialGradient(x-.16*r,y+.45*r,0,x,y,1.15*r);
    fill.addColorStop(0,heat?'#fffbd3':'#ffa614');
    fill.addColorStop(.52,heat?'#ffde28':'#ff6409');
    fill.addColorStop(.82,heat?'#ff7100':'#df2513');
    fill.addColorStop(1,heat?'#ea2906':'#891031');
    ctx.fillStyle=fill;
    ctx.beginPath();ctx.arc(x,y,r*.7,0,Math.PI*2);
    for(let i=0;i<7;i++){
      const a=i*.898+phase+age*.64;
      const radius=r*(.53+.12*Math.sin(i*2.4+phase*5+age*3));
      const u=x+.52*r*Math.cos(a),v=y+.52*r*Math.sin(a);
      ctx.moveTo(u+radius,v);ctx.arc(u,v,radius,0,Math.PI*2);
    }
    ctx.fill();
  }
  const swell=1-Math.exp(-3.5*age);
  for(let i=0;i<12;i++){
    const u=(age*1.6+i/12)%1,side=i%2?1:-1;
    puff(side*(142-70*Math.sin(Math.PI*u)),-350*u,43+32*u,true,i);
  }
  for(let i=-5;i<=5;i++){
    const r=84-Math.abs(i)*7+10*Math.sin(age*5+i*4);
    puff(i*66*swell,-8+15*Math.cos(i*5+age*3),r,Math.abs(i)<4,i);
  }
  ctx.beginPath();ctx.ellipse(0,-165,255+age*62,35,0,0,7);
  ctx.lineWidth=12;ctx.strokeStyle='#fff7b1';ctx.stroke();
  ctx.save();
  ctx.translate(0,-365-88*swell-35*age);
  ctx.scale(.62+.38*swell,.95);
  for(let i=-3;i<=3;i++){
    const wave=Math.sin(age*6+i);
    puff(i*107,-54+11*i*i+12*wave,155-Math.abs(i)*16+7*wave,false,i);
  }
  for(let i=-3;i<=3;i++){
    const wave=Math.cos(age*7+i*2);
    puff(i*106,45+22*wave,118-Math.abs(i)*9+14*wave,true,i);
  }
  ctx.restore();
}
