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
const POMEGRANATE=9;
const GOLD_FACE=10;
const FIRST_FACE=GOLD_FACE+1;
// Atlas order: moustache, cowboy hat, red jumper, dessert, square.
const MARCO_FACES=new Set([FIRST_FACE+1,FIRST_FACE+2]);
const isFace=kind=>kind>=FIRST_FACE;
const ready = Promise.all([
  image('assets/fruit.webp'),image('assets/pomegranate.webp'),image('assets/friends.webp'),
  image('assets/gold.webp')
]).then(([atlas,pom,faces,gold])=>{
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
async function artwork(entry){
  const img=await image(entry.src);
  const q=entry.turn||0, portrait=Math.abs(q)%2;
  const scale=Math.min(1,1448/Math.max(img.width,img.height));
  const w=Math.round(img.width*scale),h=Math.round(img.height*scale);
  const c=canvas(portrait?h:w,portrait?w:h),g=c.getContext('2d');
  g.translate(c.width/2,c.height/2);g.rotate(q*Math.PI/2);
  g.drawImage(img,-w/2,-h/2,w,h);
  if(entry.photo) oilPaint(c);
  return c;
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
const strokes=[];
let regions;

// The low-resolution study only chooses stroke boundaries. The brush
// samples the exact full-size canvas that will be shown and downloaded.
function preparePaint(source,focus=[.5,.5]){
  paint.width=source.width;paint.height=source.height;
  brush.strokeStyle=brush.fillStyle=brush.createPattern(source,'no-repeat');
  brush.imageSmoothingEnabled=false;
  strokes.length=0;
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
  const sx=74*cols/w,sy=74*rows/h;
  for(let pass=0;pass<3;pass++){
    for(const region of regions)region.points.length=0;
    for(const p of samples){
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
}
// Keep each batch of patches and every subject reveal in its original place
// in the sequence. Within that batch, prefer a patch close to the impact.
function nearbyPatch(pool,index,hit,w,h,batch=6){
  const end=Math.min(pool.length,(Math.floor(index/batch)+1)*batch);
  let best=index,distance=Infinity;
  for(let i=index;i<end;i++){
    const q=pool[i];
    if(q.nearSubject!==pool[index].nearSubject)continue;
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
  q.angle=hit?angle:random(-1.3,1.3);
  const dx=Math.cos(q.angle),dy=Math.sin(q.angle);
  for(const p of q.points)p.order=p.x*dx+p.y*dy+random(-1,1);
  q.points.sort((a,b)=>a.order-b.order);
  strokes.push({region:q,age:-delay,drawn:0});
}
function paintFrame(dt){
  if(!strokes.length)return;
  brush.lineCap='round';
  const cells=new Path2D();
  brush.beginPath();
  let changed=false;
  for(let k=strokes.length-1;k>=0;k--){
    const s=strokes[k],q=s.region;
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

// A burst at the catch point, then two smaller fireworks over the reveal.
// The overlay has its own clock so changing rounds can cancel it immediately.
function goldBurst(x,y,w,h,action){
  const ratio=Math.min(2,window.devicePixelRatio||1);
  const overlay=canvas(w*ratio,h*ratio),g=overlay.getContext('2d');
  overlay.className='gold-burst';
  $('#stage').append(overlay);
  g.scale(ratio,ratio);
  const unit=Math.min(w,h,850);
  const palette=['#fffce2','#ffd029','#ffa10b','#fff181','#ffcb38'];
  function firework(cx,cy,start,scale,count){
    const sparks=Array.from({length:count},(_,i)=>{
      const a=i*2*Math.PI/count+random(-.09,.09);
      const speed=unit*scale*random(.16,.84);
      return {dx:speed*Math.cos(a),dy:speed*Math.sin(a),life:random(.6,1.45),
        width:random(1.3,4.6)*scale,bright:palette[i%palette.length],twinkle:random(0,6)};
    });
    return {cx,cy,start,scale,sparks};
  }
  const bursts=[firework(x,y,0,1,132),firework(w*.19,h*.37,.34,.49,62),
    firework(w*.81,h*.31,.53,.52,64)];
  const star=new Path2D('M0 -1 Q.1 -.1 .78 0 Q.1 .1 0 1 Q-.1 .1 -.78 0 Q-.1 -.1 0 -1');
  const start=performance.now();
  function frame(now){
    const t=(now-start)/1000;
    if(!overlay.isConnected||t>2){overlay.remove();return}
    g.clearRect(0,0,w,h);
    if(t<.32){
      g.save();g.globalAlpha=Math.max(0,1-t/.32);
      g.fillStyle='#faf4e5';g.fillRect(0,0,w,h);
      const fit=Math.min(w/paint.width,h/paint.height);
      g.drawImage(paint,(w-fit*paint.width)/2,(h-fit*paint.height)/2,fit*paint.width,fit*paint.height);
      g.drawImage(action,0,0,w,h);g.restore();
    }
    for(const {cx,cy,start,scale,sparks} of bursts){
      const age=t-start;
      if(age<0||age>1.45)continue;
      g.save();g.translate(cx,cy);g.lineCap='round';
      if(age<.58){
        const u=age/.58,r=unit*scale*(.11+.69*(1-(1-u)**3));
        const glow=g.createRadialGradient(0,0,0,0,0,r);
        glow.addColorStop(0,'#fffef3');glow.addColorStop(.24,'#fff382');
        glow.addColorStop(.54,'#ffb30099');glow.addColorStop(1,'#ffac0000');
        g.globalAlpha=1-u;g.fillStyle=glow;g.fillRect(-r,-r,r*2,r*2);
        for(const mult of [.75,1]){
          g.beginPath();g.arc(0,0,r*mult,0,Math.PI*2);
          g.lineWidth=(1-u)*7+1;g.strokeStyle='#ffae18';g.stroke();
          g.lineWidth=(1-u)*3+1;g.strokeStyle='#fff9b4';g.stroke();
        }
      }
      for(const s of sparks){
        const f=age/s.life;
        if(f>=1)continue;
        const dist=1-Math.exp(-4.4*age);
        const before=1-Math.exp(-4.4*Math.max(0,age-.095*(1-f)));
        const fall=unit*.32*age**2;
        const px=s.dx*dist,py=s.dy*dist+fall;
        g.globalAlpha=Math.min(1,2*(1-f));
        g.beginPath();g.moveTo(s.dx*before,s.dy*before+fall-14*age);g.lineTo(px,py);
        g.strokeStyle='#ce7605';g.lineWidth=s.width*1.6;g.stroke();
        g.strokeStyle=s.bright;g.lineWidth=s.width;g.stroke();
        const radius=s.width*(1.9+1.5*Math.sin(16*age+s.twinkle));
        if(radius>4){
          g.save();g.translate(px,py);g.scale(radius,radius);
          g.fillStyle='#fff9c6';g.fill(star);g.restore();
        }
      }
      g.restore();
    }
    requestAnimationFrame(frame);
  }
  frame(start);
}
