/* Gear Up! Trial 2.0: original rider art, articulated pose cache. No asset modification. */
const riderClamp=(n,a,b)=>Math.max(a,Math.min(b,n));
// Calibrated against the three original, side-view trial rider sprites.
const riderCache=new WeakMap();
const RIDER_RIGS={
  trial:{handY:.48,footY:.84,head:[.45,.115]},
  trial2:{handY:.452,footY:.84,head:[.45,.11]},
  trialc:{handY:.438,footY:.83,head:[.47,.11]},
};
const RIDER_DEFAULT={handY:.47,footY:.84,head:[.48,.12]};
const riderSmooth=(a,b,x)=>{const t=riderClamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
function riderProfile(v,points){
  for(let i=1;i<points.length;i++){if(v<=points[i][0]){const [a,x]=points[i-1],[b,y]=points[i];return x+(y-x)*riderSmooth(a,b,v);}}
  return points.at(-1)[1];
}
function riderDeform(u,v,lean,id='trial'){
  const rig=RIDER_RIGS[id]||RIDER_DEFAULT;
  // Head and shoulders travel as a unit; arms articulate toward fixed grips.
  // Restrained hip and knee motion preserves the original body proportions.
  const forward=lean>=0, k=Math.abs(lean);
  const x=riderProfile(v,[[0,.26],[.21,.26],[.31,.22],[.4,.145],[.51,.13],[.66,.065],[.79,.015],[rig.footY,0],[1,0]]);
  const y=riderProfile(v,[[0,forward?.046:.028],[.21,forward?.046:.028],[.36,.04],[.51,forward?.034:.044],[.65,.018],[.79,.006],[rig.footY,0],[1,0]]);
  // The gloves stay on the handlebar and the boots stay on the pegs.
  const hand=riderSmooth(.28,.86,u)*(1-riderSmooth(.025,.21,Math.abs(v-rig.handY)));
  const boot=riderSmooth(rig.footY-.10,rig.footY,v);
  const freedom=(1-hand)*(1-boot);
  return [u+lean*x*freedom,v+k*y*freedom];
}
function riderPoseImage(im,lean,id){
  const level=Math.round(riderClamp(lean,-1,1)*10);
  if(!level)return {im,pad:0,ratio:1};
  let frames=riderCache.get(im);if(!frames){frames=new Map();riderCache.set(im,frames);}
  if(frames.has(level))return frames.get(level);
  const iw=im.naturalWidth||im.width,ih=im.naturalHeight||im.height;
  const scale=Math.min(1,480/ih),w=Math.ceil(iw*scale),h=Math.ceil(ih*scale),pad=Math.ceil(w*.46);
  const canvas=document.createElement('canvas');canvas.width=w+2*pad;canvas.height=h+Math.ceil(h*.13);
  const x=canvas.getContext('2d');x.imageSmoothingQuality='high';
  const src=document.createElement('canvas');src.width=w;src.height=h;src.getContext('2d').drawImage(im,0,0,w,h);
  const us=Array.from({length:15},(_,i)=>i/14),vs=Array.from({length:22},(_,i)=>i/21);
  function dst(a){const d=riderDeform(a[0]/w,a[1]/h,level/10,id);return [d[0]*w+pad,d[1]*h];}
  function tri(a,b,c){
    const A=dst(a),B=dst(b),C=dst(c),ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1],D=ux*vy-uy*vx;
    if(Math.abs(D)<.001)return;
    const m=(B[0]-A[0])*vy-(C[0]-A[0])*uy,n=(C[0]-A[0])*ux-(B[0]-A[0])*vx,
      o=(B[1]-A[1])*vy-(C[1]-A[1])*uy,q=(C[1]-A[1])*ux-(B[1]-A[1])*vx;
    x.save();x.beginPath();x.moveTo(...A);x.lineTo(...B);x.lineTo(...C);x.closePath();x.clip();
    x.transform(m/D,o/D,n/D,q/D,A[0]-(m*a[0]+n*a[1])/D,A[1]-(o*a[0]+q*a[1])/D);x.drawImage(src,0,0);x.restore();
  }
  for(let i=0;i<us.length-1;i++)for(let j=0;j<vs.length-1;j++){
    const a=[us[i]*w,vs[j]*h],b=[us[i+1]*w,vs[j]*h],c=[us[i]*w,vs[j+1]*h],d=[us[i+1]*w,vs[j+1]*h];tri(a,b,c);tri(b,d,c);
  }
  const f={im:canvas,pad:pad/w,ratio:canvas.height/h};
  frames.set(level,f);return f;
}
function trialLeanInput(){return ((input.leanF||keys.KeyE||keys.KeyW)?1:0)-((input.leanB||keys.KeyQ||keys.KeyS)?1:0);}
function drawArticulatedRider(c,sp,im,R){
  const real=c===car&&state!=='menu'&&state!=='title';
  const trial=!!RIDER_RIGS[c.def.id], preview=!real&&!c.thumbnail&&state==='menu'&&!!c.def.rp;
  const manual=real&&map.trial?trialLeanInput():0;
  let target=preview?trialPreviewLean:real?(map.trial?(manual||c.leanPose||0):riderClamp(-(c.lastInp||0)*.33-Math.sin(c.a)*.28+(c.grounded?0:.18),-.65,.65)):0;
  c.visualLean=preview?target:(c.visualLean||0)+(target-(c.visualLean||0))*.34;
  // Keep the original subtle motion for non-trial bikes.
  const f=riderPoseImage(im,trial?c.visualLean:c.visualLean*.52,c.def.id),rw=R[2]*sp.w,rh=R[3]*sp.h;
  drawImgLocal(f.im,sp.x0+R[0]*sp.w-f.pad*rw,sp.y0-R[1]*sp.h,rw*(1+2*f.pad),rh*f.ratio);
}
const TRIAL_LABEL={assist:'Asistido',normal:'Normal',expert:'Experto'};
function trialMode(){return ['assist','normal','expert'].includes(save.trialMode)?save.trialMode:'normal';}
function trialRecordKey(mi,z,mode=trialMode()){return TRIAL_MAPS[mi].id+':'+z+':'+mode;}
function trialClearInputs(){for(const ids of pedalPointers)ids.clear();for(const k in keys)keys[k]=false;for(const k in input)input[k]=false;for(const id of ['gas','brake','nitroBtn','leanB','leanF'])document.getElementById(id)?.classList.remove('on');}
function trialUpdatePose(dt,lean,auto,a){
  const front=car.wheels.at(-1),rear=car.wheels[0],sl=Math.atan2(terr.H(front.x)-terr.H(rear.x),Math.max(.3,front.x-rear.x));
  const autoLean=riderClamp((a-sl)*1.15+car.w*.10+(auto?sl*.32:0),-.68,.68);
  const pose=lean||(trialCtx?.mode==='assist'?autoLean:0);
  car.leanPose=(car.leanPose||0)+(pose-(car.leanPose||0))*Math.min(1,dt*14);
  // Actual collision position of helmet, instead of original handlebar pivot.
  if(car.def.rp){const R=car.def.rp,sp=car.def.spr,d=[.48+(car.leanPose||0)*.20,.12+Math.abs(car.leanPose||0)*.035];
    car.head[0]=sp.x0+(R[0]+d[0]*R[2])*sp.w;
    car.head[1]=sp.y0-(R[1]+d[1]*R[3])*sp.h-car.com;
    car.head[2]=.145;
  }
}
function buildTrialCourse(t,m){
  const R=makeRng(m.seed),z=m.zone;let scale=1+Math.min(z,7)*.12+Math.max(0,z-7)*.03+Math.max(0,(m.seed%13)-5)*.012,scaleM=0;
  if(m.surf===S_MUD)scale*=.9;   // en barro los obstáculos un poco más bajos: agarra menos
   // zonas 9 y 10: más largas y densas, no más altas
  t.L=0;t.obs=[];t.sc=2.2+z*.18;
  // Designed sequences: each teaches a new skill, with environment-specific art.
  const recipes=[
    'roll block climb roll step finish',
    'block roll steps balance descent block finish',
    'steps block climb double descent balance finish',
    'roll double steps balance block descent double finish',
    'climb gap roll steps double balance descent finish',
    'steps stack balance gap climb double descent finish',
    'double climb stack gap steps balance double descent finish',
    'steps stack gap balance climb double stack descent gap finish',
    'steps double stack balance gap climb stack descent double gap finish',
    'double stack gap steps balance climb double stack gap descent steps finish'];
  const palette=m.obs.filter(k=>!isBigRamp(k)&&TOB[k]);
  const mat=k=>/^nat|ram14|ram27/.test(k)?S_ROCK:/^ram25|gen4/.test(k)?S_WOOD:/^des|est|gen/.test(k)?S_DIRT:m.surf;
  const place=(x,h,width,lift=0)=>{
    const k=palette[Math.floor(R()*palette.length)],T=TOB[k],ph=Math.max(...T.p);
    const H=h/ph,w=Math.min(width,H*T.ar),actualH=w/T.ar;
    const o={t:'img',x0:x,w,h:actualH,T,sink:0,dirt:TOB_DIRT.has(k),lift,surf:mat(k)};
    t.obs.push(o);if(!o.dirt)t.deco.push({t:'tob',x0:x,x1:x+w,w,h:actualH,sink:0,lift,n:T.n});
    return w;
  };
  const slab=(x,up,flat,dn,h,surf=m.surf)=>{const w=up+flat+dn;t.obs.push({t:'slab',x0:x,w,up,flat,dn,h,surf});return w;};
  const step=(x,w,h)=>{t.obs.push({t:'step',x0:x,w,h,surf:S_ROCK});return w;};
  const hole=(x,w,h)=>{t.obs.push({t:'gap',x0:x,w,h,exit:Math.max(.67,h*.80),surf:m.surf});return w;};
  let x=8;
  const sequence=recipes[z].split(' ');
  const style={t_cantera:0,t_bosque:1,t_desguace:2,t_rio:3,t_estadio:4}[m.id.replace(/_\d+$/,'')]||0;
  if(style&&sequence.length>4){const i=1+(style-1)%(sequence.length-3),j=i+1;[sequence[i],sequence[j]]=[sequence[j],sequence[i]];}
  // zonas el doble de largas: el recorrido se repite con los obstáculos en otro orden antes de la meta
  {const body=sequence.filter(k=>k!=='finish'),n=body.length,rot=body.map((_,i)=>body[(i+2+style)%n]);sequence.length=0;sequence.push(...body,...rot,'finish');}
  for(const kind of sequence){
    let w=0;
    if(kind==='roll')w=slab(x,1.3,1.2,1.6,.38*scale);
    if(kind==='block')w=place(x,.58*scale,2.6);
    if(kind==='climb')w=slab(x,1.6,1.8,1.8,.82*scale);
    if(kind==='step')w=step(x,2.6,.37*scale);
    if(kind==='steps'){const n=3+(z>4?1:0),sw=1.05;for(let i=0;i<n;i++)step(x+i*sw,sw*(n-i)+1,Math.min(.25*scale,.42)*(i+1));w=n*sw+1;}
    if(kind==='double'){const a=place(x,.52*scale,2.25),rest=z>=5?2.45:1.55;w=a+rest+place(x+a+rest,(z>=5?.57:.66)*scale,2.6);}
    if(kind==='balance'){
      if(z<3)w=slab(x,1.8,2.5,1.8,.65*scale,m.surf===S_MUD?S_ROCK:S_WOOD);
      else{const o={t:'beam',x0:x,w:5.8,up:1.15,flat:3.5,dn:1.15,h:.48*scale,surf:S_WOOD,angle:0,vel:0};t.obs.push(o);t.deco.push({t:'trialBeam',x0:x,x1:x+o.w,o});w=o.w;}
    }
    if(kind==='descent')w=slab(x,2.7,.8,1.35,.72*scale);
    if(kind==='gap'){const zg=Math.min(z,m.surf===S_MUD?4.5:6);/* en barro cuesta más salir del hueco */w=hole(x,2.5+zg*.23,.66+zg*.09);}
    if(kind==='stack'){const a=slab(x,1.6,2.1,1.4,.58*scale);place(x+1.85,Math.min(.45*scale,.62),1.65,.58*scale);w=a;}
    if(kind==='finish')w=slab(x,1.5,1.8,1.7,.42*scale);
    x+=w+Math.max(kind==='gap'?4.2:3,5-z*.22)+R()*1.1;   // tras un hueco, sitio para aterrizar antes del siguiente obstáculo
  }
  t.L=Math.ceil(x+5);
}
// Balancín dinámico: plataforma con pivote, inclinación limitada y amortiguación.
// Se actualiza sólo el caché de muestras de terreno bajo su extensión.
function trialBeamHeight(o,u){
  const half=o.flat/2,pivot=o.up+half;
  if(u<o.up)return Math.max(0,(o.h-Math.tan(o.angle)*half)*u/o.up);
  if(u>o.up+o.flat)return Math.max(0,(o.h+Math.tan(o.angle)*half)*(o.w-u)/o.dn);
  return Math.max(.05,o.h+Math.tan(o.angle)*(u-pivot));
}
function updateTrialBeams(dt){
  if(!trialCtx||state!=='play'||!terr||!car)return;
  for(const o of terr.obs){
    if(o.t!=='beam'||Math.abs(car.x-o.x0)>15)continue;
    const midpoint=o.x0+o.up+o.flat/2;
    const loads=car.wheels.filter(w=>w.contact&&w.x>=o.x0+o.up&&w.x<=o.x0+o.up+o.flat);
    const target=loads.length?riderClamp(-loads.reduce((v,w)=>v+(w.x-midpoint),0)/loads.length*.21,-.19,.19):0;
    const old=o.angle;o.vel+=(target-o.angle)*dt*18;o.vel*=Math.exp(-dt*5);o.angle=riderClamp(o.angle+o.vel*dt,-.21,.21);
    if(Math.abs(o.angle-old)<.00001)continue;
    const i0=Math.max(0,Math.floor((o.x0+terr.off)/terr.step)-1),i1=Math.min(terr.h.length-1,Math.ceil((o.x0+o.w+terr.off)/terr.step)+1);
    for(let i=i0;i<=i1;i++){terr.gen(i);terr.h[i]=terr.h.pop();terr.s[i]=terr.s.pop();terr.v[i]=terr.v.pop();}
  }
}
// Renderer only — never writes terrain heights or collision information.
function drawTrialSurfaceDetails(x0,x1){
  const s=cam.s;
  for(const o of terr.obs){
    if(o.x0>x1||o.x0+o.w<x0||!['step','slab'].includes(o.t))continue;
    const ax=o.x0,bx=ax+o.w, base=x=>terr.base(x);
    const top=x=>{
      const u=x-ax,ed=Math.min(u,o.w-u);
      if(o.t==='step')return base(x)+Math.min(o.h,.04+ed*terr.sc);
      const hy=u<o.up?o.h*u/o.up:u<o.up+o.flat?o.h:o.h*(1-(u-o.up-o.flat)/o.dn);
      const q=riderClamp(hy/o.h,0,1);return base(x)+o.h*(.15*q*q*(3-2*q)+.85*q);
    };
    ctx.save();ctx.beginPath();ctx.moveTo(wx(ax),wy(base(ax)));
    for(let i=0;i<=Math.ceil(o.w/.08);i++){const x=Math.min(bx,ax+i*.08);ctx.lineTo(wx(x),wy(top(x)));}
    ctx.lineTo(wx(bx),wy(base(bx)));for(let x=bx;x>ax;x-=.15)ctx.lineTo(wx(x),wy(base(x)));ctx.closePath();ctx.clip();
    // Subtle shadow inside the terrain face, with the original map texture visible.
    const y=wy(base((ax+bx)/2)+o.h),g=ctx.createLinearGradient(0,y,0,y+Math.max(1,o.h*s));
    g.addColorStop(0,'rgba(255,244,219,.07)');g.addColorStop(.24,'rgba(0,0,0,.06)');g.addColorStop(1,'rgba(0,0,0,.28)');
    ctx.fillStyle=g;ctx.fillRect(wx(ax),y-s,o.w*s,3*s+o.h*s);
    // Material-specific construction, aligned to the same sampled contour as the tyres.
    const wood=o.surf===S_WOOD, indoor=map.art==='trial_estadio', scrap=map.art==='trial_desguace', wet=map.art==='trial_rio';
    const built=wood||indoor||scrap;
    if(built){
      const gr=ctx.createLinearGradient(0,y-s*.12,0,y+o.h*s);
      gr.addColorStop(0,wood?'#ba9663':indoor?'#939da1':'#777168');
      gr.addColorStop(.45,wood?'#96754a':indoor?'#687477':'#5f5a53');
      gr.addColorStop(1,wood?'#4b3825':indoor?'#42484b':'#393831');
      ctx.globalAlpha=wood?.90:.68;ctx.fillStyle=gr;ctx.fillRect(wx(ax),y-s,o.w*s,3*s+o.h*s);ctx.globalAlpha=1;
      const interval=wood?.46:indoor?.9:.7;
      for(let xx=ax+interval;xx<bx;xx+=interval){
        const X=wx(xx),Y=wy(top(xx));ctx.strokeStyle=wood?'rgba(52,30,17,.57)':'rgba(24,28,30,.46)';
        ctx.lineWidth=Math.max(1,s*.026);ctx.beginPath();ctx.moveTo(X,Y);ctx.lineTo(X,wy(base(xx)));ctx.stroke();
        ctx.strokeStyle='rgba(255,244,218,.22)';ctx.lineWidth=Math.max(1,s*.014);ctx.beginPath();ctx.moveTo(X+2,Y+2);ctx.lineTo(X+2,wy(base(xx)));ctx.stroke();
        if(wood){ctx.fillStyle='#50483d';ctx.beginPath();ctx.arc(X+s*.09,Y+s*.10,Math.max(1,s*.022),0,Math.PI*2);ctx.fill();}
      }
    }else if(wet){ctx.fillStyle='rgba(52,83,83,.19)';ctx.fillRect(wx(ax),y-s,o.w*s,3*s+o.h*s);}
    ctx.restore();
    // Highlight the rideable edge; the lower soil texture remains visible on earth banks.
    ctx.save();ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=Math.max(1,s*(built?.058:.028));
    ctx.strokeStyle=built?(wood?'#dbc08b':indoor?'#e1ba51':'#aaa79c'):(wet?'rgba(185,211,196,.48)':'rgba(232,219,192,.27)');
    ctx.beginPath();for(let i=0;i<=Math.ceil(o.w/.08);i++){const x=Math.min(bx,ax+i*.08),Y=top(x);
      // Do not outline hidden lower steps or objects superimposed on a platform.
      const visible=Y>=terr.H(x)-.10;if(!visible){ctx.stroke();ctx.beginPath();continue;}if(i===0)ctx.moveTo(wx(x),wy(Y));else ctx.lineTo(wx(x),wy(Y));}ctx.stroke();ctx.restore();
  }
}
function drawTrialObject(d,im){
  const s=cam.s,w=d.w*s,h=d.h*s,x=d.x0,mid=x+d.w/2,lift=d.lift||0,sink=d.sink||0;
  const by=terr.base(mid)+lift-sink;
  // Contact follows the bank underneath each individual obstacle, not a floating midpoint.
  ctx.save();ctx.translate(wx(mid),wy(by));ctx.scale(1,.17);
  const local=ctx.createRadialGradient(0,0,0,0,0,Math.max(1,w*.56));
  local.addColorStop(0,'rgba(15,13,10,.3)');local.addColorStop(1,'rgba(15,13,10,0)');
  ctx.fillStyle=local;ctx.fillRect(-w*.6,-w*.58,w*1.2,w*1.16);ctx.restore();
  const fi=fit(im,w*DPR),iw=fi.width||fi.naturalWidth,ih=fi.height||fi.naturalHeight;
  const n=Math.max(2,Math.min(18,Math.ceil(d.w/.12)));
  ctx.save();
  // Texture colors remain faithful to the original art; only the wet river gets a slight tone correction.
  if(map.art==='trial_rio')ctx.filter='brightness(.93) saturate(.91)';
  for(let i=0;i<n;i++){
    const u=i/n,v=(i+1)/n,xx=x+u*d.w,xe=x+v*d.w,
      ya=wy(terr.base(xx)+lift-sink+d.h),yb=wy(terr.base(xe)+lift-sink+d.h),dx=(v-u)*w;
    ctx.save();ctx.translate(wx(xx),ya);ctx.transform(1,(yb-ya)/Math.max(.01,dx),0,1,0,0);
    ctx.drawImage(fi,u*iw,0,(v-u)*iw,ih,0,0,dx+.35,h);ctx.restore();
  }
  ctx.restore();
}
function driverPoseIndex(c){
  if(c.thumbnail)return 0;
  if(c!==car)return state==='menu'?(trialPreviewLean>0?1:trialPreviewLean<0?2:0):0;
  const target=!c.grounded?2:(c.lastInp<0&&Math.abs(c.vx)>1?1:
    c.lastInp>0&&(Math.abs(c.vx)<5.5||c.a>.26)?2:c.a<-.25&&Math.abs(c.vx)>2?1:0);
  // brief hysteresis keeps the driver from flickering on bumpy ground
  if(c.poseWanted!==target){c.poseWanted=target;c.poseFrames=0;}
  if(++c.poseFrames>=5||c.driverPose===undefined)c.driverPose=target;
  return c.driverPose;
}
function drawTrialBeam(d){
  const o=d.o,x0=o.x0+o.up,x1=x0+o.flat,ya=terr.H(x0),yb=terr.H(x1),cy=(ya+yb)/2;
  const gy=terr.base((x0+x1)/2),s=cam.s,X=wx((x0+x1)/2),Y=wy(cy),L=Math.hypot(o.flat,yb-ya)*s;
  const theta=Math.atan2(yb-ya,o.flat);
  ctx.save();
  // Steel tripod with shaded flanks and a round, visible pivot.
  const g=ctx.createLinearGradient(X-.45*s,0,X+.45*s,0);
  g.addColorStop(0,'#2d3235');g.addColorStop(.45,'#9b9b91');g.addColorStop(.55,'#656b6d');g.addColorStop(1,'#272b2c');
  ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(X-.44*s,wy(gy));ctx.lineTo(X-.10*s,Y+.10*s);ctx.lineTo(X+.10*s,Y+.10*s);ctx.lineTo(X+.44*s,wy(gy));ctx.closePath();ctx.fill();
  ctx.translate(X,Y);ctx.rotate(-theta);
  const wood=img('map/trial_estadio/border'),depth=.20*s;
  const wg=ctx.createLinearGradient(0,0,0,depth);wg.addColorStop(0,'#b59a72');wg.addColorStop(.45,'#96724c');wg.addColorStop(1,'#503921');
  ctx.fillStyle=wg;ctx.fillRect(-L/2,0,L,depth);
  if(wood){const iw=wood.naturalWidth||wood.width,ih=wood.naturalHeight||wood.height;
    for(let a=-L/2;a<L/2-.01;a+=s*1.35){const len=Math.min(s*1.35,L/2-a);ctx.drawImage(wood,0,ih*.08,iw*len/(s*1.35),ih*.24,a,0,len,depth);}}
  ctx.fillStyle='rgba(15,9,4,.28)';ctx.fillRect(-L/2,depth*.7,L,depth*.3);
  ctx.strokeStyle='rgba(255,238,199,.55)';ctx.lineWidth=Math.max(1,s*.016);ctx.beginPath();ctx.moveTo(-L/2,0);ctx.lineTo(L/2,0);ctx.stroke();
  for(let a=-L/2+.24*s;a<L/2;a+=.53*s){ctx.fillStyle='#35383a';ctx.beginPath();ctx.arc(a,depth*.53,Math.max(1.3,s*.023),0,Math.PI*2);ctx.fill();}
  ctx.fillStyle='#b9bfc2';ctx.beginPath();ctx.arc(0,depth*.73,Math.max(2,s*.065),0,Math.PI*2);ctx.fill();
  ctx.restore();
}
