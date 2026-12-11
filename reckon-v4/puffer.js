/* puffer.js — the Reckon pufferfish, drawn as a character on a 2D canvas.
   Motion follows how puffers really swim (median and paired fin swimming): the body stays steady while the
   pectoral fins run a travelling wave from front edge to back; dorsal and anal fins scull in antiphase so
   their sideways forces cancel; the tail is a rudder at low speed and only beats when it really swims, when
   the pectorals fold flat. Every fin ray bends passively behind its own motion. The body is a soft outline
   that squashes along its acceleration and jiggles after a bump. It breathes through its mouth. */
(function(){
"use strict";
const TAU=Math.PI*2;
const cl=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
function hex(h){h=h.replace("#","");return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)];}
function mix(a,b,t){const A=hex(a),B=hex(b);return "rgb("+Math.round(lerp(A[0],B[0],t))+","+Math.round(lerp(A[1],B[1],t))+","+Math.round(lerp(A[2],B[2],t))+")";}
function mixA(a,b,t,al){const A=hex(a),B=hex(b);return "rgba("+Math.round(lerp(A[0],B[0],t))+","+Math.round(lerp(A[1],B[1],t))+","+Math.round(lerp(A[2],B[2],t))+","+al+")";}
const C={top:"#3AAFCB",mid:"#93DCEA",bel:"#F1FCFD",topG:"#22B7DA",midG:"#74D9EE",belG:"#E8FDFF",spot:"#16728C",fin:"#8ED8E8",finG:"#7FE3F5",coral:"#EE8B78",coralD:"#D9705D",blush:"#F6A796",ink:"#08333C",glow:"#3FC6E2",lip:"#BDEAF2",mouth:"#0B3A44"};
// sphere points for back spots: [azimuth offset from the facing direction, elevation, size]
const SPOTS=[[2.4,.55,.075],[2.9,.35,.06],[-2.6,.5,.07],[-2.95,.28,.055],[1.9,.75,.06],[-1.95,.72,.065],[3.14,.7,.07],[2.2,.2,.05],[-2.25,.18,.05],[1.45,.62,.045],[-1.5,.6,.045]];
function spring(s,k,target,c,dt){const n=Math.max(1,Math.ceil(dt/0.008)),h=dt/n;for(let i=0;i<n;i++){s.v+=(k*(target-s.x)-c*s.v)*h;s.x+=s.v*h;}}
const S=(x)=>({x:x||0,v:0});
// a smooth, cheap noise (sum of incommensurate sines), so idle motion never visibly loops
const wob=(t,s)=>Math.sin(t*1.13+s)*.5+Math.sin(t*.61+s*2.3)*.3+Math.sin(t*2.07+s*.7)*.2;

function Puffer(o){o=o||{};
  this.p={x:o.x||0,y:o.y||0,vx:0,vy:0};this.r=o.r||90;this.rS={x:this.r,v:0};
  this.yaw=S(.9);this.tilt=S();this.puff=S();this.alarm=S();this.glow=S();this.sleep=S();this.alpha=S(1);this.scale=S(1);
  this.t=0;this.fin=0;this.finD=0;this.finC=0;this.blink=0;this.nextBlink=1.6;this.dbl=false;this.look={x:0,y:0};this.lookS={x:0,y:0};
  this.happy=0;this.boopT=-9;this.speed=0;this.lean=0;this.spin=0;
  this.ax=0;this.ay=0;this.pvx=0;this.pvy=0;this.j2=S();this.j3=S();this.jA=0;this.tail=S();this.fold=S();this.yawRate=0;this.pyaw=.9;
  this.mouth=S();this.smile=S();this.lid=S();this.brow=S();this.squint=S();this.eyeW=S(1);this.gaze={x:0,y:0};this.gazeS={x:0,y:0};this.cock=S();
  this.idle={kind:null,t:0,dur:0,next:2.2};this.events=[];this.cur={u:0,v:0};this.breath=0;
}
Puffer.prototype.startIdle=function(){const r=Math.random(),I=this.idle;
  I.kind=r<.3?"glance":r<.5?"tilt":r<.66?"bubble":r<.8?"wiggle":r<.9?"yawn":"chew";
  I.dur={glance:.9,tilt:1.6,bubble:1.1,wiggle:.7,yawn:1.7,chew:1.2}[I.kind];I.t=0;
  if(I.kind==="glance"){const a=Math.random()*TAU;this.gaze.x=Math.cos(a)*1.3;this.gaze.y=Math.sin(a)*.8;}
  if(I.kind==="wiggle"){this.j2.v+=2.4;this.yaw.v+=(Math.random()<.5?-1:1)*2.2;}};
Puffer.prototype.update=function(dt,g){ // g: {x,y,r,look,puff,alarm,glow,sleep,lean,alpha,scale,stiff,snap,face,cur:{u,v},calm}
  this.t+=dt;const p=this.p,k=g.stiff||26,c=2*Math.sqrt(k)*.86,cu=g.cur||this.cur;
  const n=Math.max(1,Math.ceil(dt/0.008)),h=dt/n;
  for(let i=0;i<n;i++){p.vx+=(k*(g.x-p.x)-c*p.vx+cu.u*1.6)*h;p.vy+=(k*(g.y-p.y)-c*p.vy+cu.v*1.6)*h;p.x+=p.vx*h;p.y+=p.vy*h;}
  if(g.snap){p.x=g.x;p.y=g.y;p.vx=p.vy=0;}
  spring(this.rS,40,g.r,11,dt);this.r=this.rS.x;
  const sp=Math.hypot(p.vx,p.vy);this.speed=lerp(this.speed,sp,1-Math.exp(-dt*6));
  // acceleration (smoothed) drives squash and stretch; a sudden change sets the body jiggling
  const ax=(p.vx-this.pvx)/Math.max(dt,1e-3),ay=(p.vy-this.pvy)/Math.max(dt,1e-3);this.pvx=p.vx;this.pvy=p.vy;
  const nax=lerp(this.ax,ax,1-Math.exp(-dt*10)),nay=lerp(this.ay,ay,1-Math.exp(-dt*10));
  const jerk=Math.hypot(nax-this.ax,nay-this.ay);this.ax=nax;this.ay=nay;
  if(!g.snap){this.j2.v+=cl(jerk*.0009,0,.5);this.j3.v+=cl(jerk*.0005,0,.3);}
  spring(this.j2,150,0,4.2,dt);spring(this.j3,240,0,5,dt);
  const L=g.look||{x:p.x+(this.yaw.x>0?200:-200),y:p.y};this.look=L;
  this.lookS.x=lerp(this.lookS.x,L.x,1-Math.exp(-dt*9));this.lookS.y=lerp(this.lookS.y,L.y,1-Math.exp(-dt*9));
  let yt;const ldx=this.lookS.x-p.x,ldy=this.lookS.y-p.y,near=Math.hypot(ldx,ldy)<this.r*2.2;
  if(sp>60&&Math.abs(p.vx)>sp*.45)yt=Math.sign(p.vx)*1.2;else yt=cl(ldx/(this.r*3.2),-1,1)*(near?.5:.95);
  if(g.face!=null)yt=g.face;
  spring(this.yaw,22,yt+this.spin+wob(this.t*.35,1)*.06,8.5,dt);
  this.yawRate=lerp(this.yawRate,(this.yaw.x-this.pyaw)/Math.max(dt,1e-3),1-Math.exp(-dt*12));this.pyaw=this.yaw.x;
  const tt=cl(-p.vy*.0011,-.16,.16)*Math.sign(this.yaw.x||1)+(g.lean||0)+this.cock.x;
  spring(this.tilt,30,tt,9,dt);
  spring(this.puff,58,g.puff||0,6.2,dt);
  spring(this.alarm,20,g.alarm||0,8,dt);spring(this.glow,12,g.glow||0,6,dt);spring(this.sleep,8,g.sleep||0,5,dt);
  spring(this.alpha,30,g.alpha==null?1:g.alpha,11,dt);spring(this.scale,46,g.scale==null?1:g.scale,9,dt);
  const al=cl(this.alarm.x,0,1),sl=cl(this.sleep.x,0,1),pf=cl(this.puff.x,0,1.3),gl=cl(this.glow.x,0,1);
  // fins. Pectorals: a fast travelling wave, faster when it works harder; folded flat at speed.
  const sw=cl((sp-140)/260,0,1);spring(this.fold,30,sw*.85,9,dt);
  this.fin+=dt*(15+Math.min(sp,300)*.02+al*7+wob(this.t,3)*2.5)*(1-.65*sl);
  this.finD+=dt*(8.5+sp*.035+al*3)*(1-.7*sl);
  this.finC+=dt*(6+sp*.05)*(1-.8*sl);
  // tail: a rudder that swings against the turn and trails vertical motion; beats only when swimming fast
  spring(this.tail,60,cl(-this.yawRate*.22,-.7,.7)+Math.sin(this.finC)*.45*sw,7,dt);
  // breathing: puffers pump water through the mouth and out of the gills
  this.breath+=dt*(4.2+al*3)*(1-.5*sl);
  // idle life: an occasional small behaviour when nothing else needs its face
  const I=this.idle,busy=g.calm===false||al>.3||pf>.25||sl>.4||this.happy>0||this.scale.x<.5;
  if(I.kind){I.t+=dt;if(I.t>I.dur||busy){if(I.kind==="glance"){this.gaze.x=this.gaze.y=0;}I.kind=null;I.next=this.t+2.5+Math.random()*4.5;}}
  else if(!busy&&this.t>I.next)this.startIdle();
  const ik=I.kind,ip=I.kind?I.t/I.dur:0,bell=Math.sin(Math.PI*cl(ip,0,1));
  // face targets
  let mouthT=.08+.06*(.5+.5*Math.sin(this.breath)),smileT=0,lidT=0,browT=0,squintT=0,eyeT=1,cockT=0;
  if(al>.05){browT=al;mouthT=Math.max(mouthT,.18+.12*al);eyeT=1+.12*al;}
  if(pf>.4){mouthT=Math.max(mouthT,.35*cl(pf,0,1));eyeT+=.1;}
  if(gl>.4&&al<.3){smileT=gl;squintT=.25*gl;}
  if(this.happy>0){smileT=1;squintT=.7;mouthT=.28;}
  if(sl>.05){lidT=sl;mouthT=lerp(mouthT,.05,sl);}
  if(g.lean&&Math.abs(g.lean)>.05){lidT=Math.max(lidT,.22);browT=Math.max(browT,-.25);}
  if(ik==="tilt"){cockT=.16*bell*(Math.sign(this.yaw.x)||1);eyeT=1+.15*bell;}
  if(ik==="yawn"){mouthT=.15+1*bell;lidT=Math.max(lidT,.55*bell);this.j2.x=lerp(this.j2.x,-.05*bell,.2);}
  if(ik==="chew"){mouthT=.1+.22*Math.abs(Math.sin(I.t*11));}
  if(ik==="bubble"){mouthT=ip<.55?.08+.4*cl(ip/.55,0,1):.12;if(ip>.55&&!I.blown){I.blown=true;this.events.push({type:"bubble"});}}else I.blown=false;
  if(this.t-this.boopT<.35){mouthT=.55;eyeT=1.25;browT=Math.max(browT,.4);}
  spring(this.mouth,90,mouthT,12,dt);spring(this.smile,60,smileT,11,dt);spring(this.lid,70,lidT,13,dt);spring(this.brow,60,browT,11,dt);
  spring(this.squint,70,squintT,12,dt);spring(this.eyeW,120,eyeT,10,dt);spring(this.cock,30,cockT,8,dt);
  this.gazeS.x=lerp(this.gazeS.x,this.gaze.x,1-Math.exp(-dt*18));this.gazeS.y=lerp(this.gazeS.y,this.gaze.y,1-Math.exp(-dt*18));
  if(this.blink>0){this.blink-=dt;}else if(this.t>this.nextBlink){this.blink=.16;if(!this.dbl&&Math.random()<.25){this.dbl=true;this.nextBlink=this.t+.3;}else{this.dbl=false;this.nextBlink=this.t+2.4+Math.random()*3.6;}}
  if(this.happy>0)this.happy-=dt;
};
Puffer.prototype.boop=function(){this.puff.v+=7;this.boopT=this.t;this.blink=.18;this.j2.v+=3;this.j3.v+=2;};
Puffer.prototype.R=function(){return this.r*(1+.42*cl(this.puff.x,-.2,1.3))*this.scale.x;};
Puffer.prototype.hit=function(x,y){const R=this.R();return Math.hypot(x-this.p.x,y-this.p.y)<R*1.15&&this.alpha.x>.3;};
Puffer.prototype.bounds=function(){const R=this.R(),r=this.r*this.scale.x,sp=r*.24*Math.max(0,Math.min(1.2,this.puff.x)),hx=Math.max(R*1.06+sp,R*1.06+r*.5),hy=R*.95+Math.max(sp,r*.28);return [this.p.x-hx,this.p.y-hy,this.p.x+hx,this.p.y+hy];};
// where the mouth is, in page coordinates (for bubbles it blows)
Puffer.prototype.mouthAt=function(){const R=this.R(),sy=Math.sin(this.yaw.x);return {x:this.p.x+R*1.02*sy*Math.cos(-.2),y:this.p.y+R*.2};};

/* A fin: a membrane stretched between rays. Each ray swings on a travelling wave (phase lags along the fin),
   and bends behind its own angular velocity, the way a flexible ray does in water. */
function fin(ctx,x,y,dir,len,spread,baseW,n,phase,lag,amp,col,rayCol,shape){
  const tips=[],ctrl=[],bases=[];const px=-Math.sin(dir),py=Math.cos(dir);
  for(let i=0;i<n;i++){const s=n>1?i/(n-1):.5,ph=phase-s*lag,a=dir+(s-.5)*spread+amp*Math.sin(ph),bend=-amp*Math.cos(ph)*.55;
    const L=len*(shape?shape(s):(.78+.22*Math.sin(Math.PI*s)));const bx=x+px*(s-.5)*baseW,by=y+py*(s-.5)*baseW;bases.push([bx,by]);
    tips.push([bx+Math.cos(a)*L,by+Math.sin(a)*L]);ctrl.push([bx+Math.cos(a-bend)*L*.55,by+Math.sin(a-bend)*L*.55]);}
  ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(bases[0][0],bases[0][1]);ctx.quadraticCurveTo(ctrl[0][0],ctrl[0][1],tips[0][0],tips[0][1]);
  for(let i=1;i<n;i++){const a=tips[i-1],b=tips[i],mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,bx=(bases[i-1][0]+bases[i][0])/2,by=(bases[i-1][1]+bases[i][1])/2;
    ctx.quadraticCurveTo(lerp(mx,bx,-.04),lerp(my,by,-.04),b[0],b[1]);} // a faint scallop between rays
  ctx.quadraticCurveTo(ctrl[n-1][0],ctrl[n-1][1],bases[n-1][0],bases[n-1][1]);ctx.closePath();ctx.fill();
  if(rayCol){ctx.strokeStyle=rayCol;ctx.lineCap="round";ctx.lineWidth=Math.max(.6,len*.028);
    for(let i=0;i<n;i++){ctx.beginPath();ctx.moveTo(bases[i][0],bases[i][1]);ctx.quadraticCurveTo(ctrl[i][0],ctrl[i][1],lerp(bases[i][0],tips[i][0],.9),lerp(bases[i][1],tips[i][1],.9));ctx.stroke();}}}

Puffer.prototype.draw=function(ctx){
  if(this.alpha.x<.01||this.scale.x<.02)return;
  const r=this.r*this.scale.x,pf=cl(this.puff.x,-.25,1.35),R=r*(1+.42*pf),yaw=this.yaw.x,sy=Math.sin(yaw),cy=Math.cos(yaw);
  const al=cl(this.alarm.x,0,1),gl=cl(this.glow.x,0,1),sl=cl(this.sleep.x,0,1),t=this.t;
  const bob=wob(t*.9,.4)*r*.03*(1-sl)+Math.sin(t*1.3)*r*.008;
  const breathe=sl*Math.sin(t*1.3)*.025+Math.sin(this.breath)*.006;
  // squash and stretch along the acceleration, plus the puff spring's overshoot
  const am=Math.hypot(this.ax,this.ay),st=cl(am/9000,0,.09)+cl(this.puff.v/5,-1,1)*.06,ang=am>1?Math.atan2(this.ay,this.ax):0;
  ctx.save();ctx.globalAlpha=cl(this.alpha.x,0,1);ctx.translate(this.p.x,this.p.y+bob);ctx.rotate(this.tilt.x);
  const ex=1.06-.06*cl(pf,0,1),ey=.93+.07*cl(pf,0,1);
  if(gl>.01){const g=ctx.createRadialGradient(0,0,R*.6,0,0,R*2.4);g.addColorStop(0,"rgba(63,198,226,"+(.32*gl)+")");g.addColorStop(1,"rgba(63,198,226,0)");ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,R*2.4,0,TAU);ctx.fill();}
  ctx.rotate(ang);ctx.scale(1+st+breathe,1/(1+st)-breathe*.5);ctx.rotate(-ang);
  // the body outline: a blunt head where it faces, a slight taper behind, and the jiggle modes
  const side=sy>=0?1:-1,tw=Math.abs(sy),j2=this.j2.x,j3=this.j3.x,N=64,pts=[];
  for(let i=0;i<N;i++){const a=i/N*TAU,ca=Math.cos(a),sa=Math.sin(a),front=Math.max(0,ca*side),back=Math.max(0,-ca*side);
    const k=1+.05*tw*front*front-.07*tw*back*back*(1-sa*sa*.5)+j2*Math.cos(2*a+t*.7)*.5+j3*Math.cos(3*a-t*.9)*.35+(sa>0?.015:0)*(1-pf);
    pts.push([ca*R*ex*k,sa*R*ey*k]);}
  const bodyPath=()=>{ctx.beginPath();for(let i=0;i<N;i++){const a=pts[i],b=pts[(i+1)%N],mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;i?ctx.quadraticCurveTo(a[0],a[1],mx,my):ctx.moveTo(mx,my);}ctx.closePath();};
  const finCol=mixA(C.fin,C.finG,gl,.72),finBack=mixA(C.fin,C.finG,gl,.45),rayCol="rgba(255,255,255,"+(.35+.2*gl)+")";
  const fold=this.fold.x;
  // tail (caudal): behind the body, toward the rear; spreads when it steers
  if(tw>.08){const tx=-side*R*ex*.9*tw,dir=(side>0?Math.PI:0)+this.tail.x*side,spread=.85+Math.abs(this.tail.v)*.08+fold*.15;
    fin(ctx,tx,R*.04,dir,r*(.3+.28*tw),cl(spread,.8,1.3),r*.22,8,this.finC*1.3,.9,.1+.12*fold,mixA(C.fin,C.finG,gl,.82),rayCol,s=>.72+.28*Math.abs(s-.5)*2);}
  // dorsal and anal fins: on the back half, sculling in antiphase
  const dx=-sy*R*ex*.5,dAmp=.34*(1-.4*sl);
  fin(ctx,dx,-R*ey*.86,-Math.PI/2-side*.6,r*.32,.9,r*.2,6,this.finD,1.4,dAmp,finCol,rayCol);
  fin(ctx,dx,R*ey*.84,Math.PI/2+side*.6,r*.27,.85,r*.18,6,this.finD+Math.PI,1.4,dAmp,finCol,rayCol);
  // pectorals: just behind the eyes on each side; they point back along the body and fold at speed
  const pect=(az,front)=>{const vis=Math.cos(az);if(front!==(vis>0))return;
    // in 3D the fin points back along the body. Seen on the flank facing you that reads as "toward the tail";
    // seen at the edge of the sphere it reads as "outward". Blend the two by where the fin sits.
    const fx=R*ex*Math.sin(az)*.84,fy=R*.14,out=Math.sign(Math.sin(az))||1,dx2=-side*tw*Math.max(0,vis)+out*Math.abs(Math.sin(az))*(1-tw*.6);
    const pd=Math.sign(dx2)||out,dir=(pd>0?0:Math.PI)+pd*(-.22+fold*.55),fore=.55+.45*Math.min(1,Math.abs(dx2));
    const amp=(.55+.25*al)*(1-.7*fold)*(1-.6*sl),len=r*(.44+.04*Math.cos(this.fin*.5))*(1-.35*fold)*fore*(front?1:.9);
    fin(ctx,fx,fy,dir,len,1.05-.3*fold,r*.2,8,this.fin+(az>yaw?1.1:0),2.1,amp*pd*.6,front?finCol:finBack,front?rayCol:null);};
  const fins=[yaw-1.3,yaw+1.3];pect(fins[0],false);pect(fins[1],false);
  // spines: rise from the skin when it puffs; back ones first, front ones after the body
  // spines: a ring that rises from the skin when it puffs, each a slightly different length, swaying a little
  const spLen=r*.24*cl(pf,0,1.2),spCol=mixA(C.mid,C.coral,al,.95);
  const drawSpines=()=>{if(pf<.04)return;const N=30;for(let i=0;i<N;i++){const a=i/N*TAU+.12+yaw*.35,w=Math.sin(t*2.3+i*1.7)*.05,L=spLen*(.82+.32*((i*7)%5)/4);
    const ca=Math.cos(a+w),sa=Math.sin(a+w),bx=ca*R*ex*.9,by=sa*R*ey*.9,tx2=ca*(R*ex+L),ty2=sa*(R*ey+L),nx=-sa*r*.05,ny=ca*r*.05;
    ctx.fillStyle=spCol;ctx.beginPath();ctx.moveTo(bx+nx,by+ny);ctx.quadraticCurveTo(tx2*.97+nx*.3,ty2*.97+ny*.3,tx2,ty2);ctx.quadraticCurveTo(tx2*.97-nx*.3,ty2*.97-ny*.3,bx-nx,by-ny);ctx.closePath();ctx.fill();}};
  drawSpines();
  // body: countershaded, lit from above
  bodyPath();
  const bg=ctx.createLinearGradient(0,-R,0,R);bg.addColorStop(0,mix(C.top,C.topG,gl));bg.addColorStop(.42,mix(C.mid,C.midG,gl));bg.addColorStop(.72,mix(C.bel,C.belG,gl));bg.addColorStop(1,mix("#CDEFF4","#C2F3FA",gl));
  ctx.fillStyle=bg;ctx.fill();
  ctx.save();ctx.clip();
  for(const s of SPOTS){const az=yaw+s[0],ca=Math.cos(az);if(ca<.05)continue;const px=R*ex*Math.sin(az)*Math.cos(s[1]),py=-R*ey*Math.sin(s[1]),ss=r*s[2]*(1+.25*pf);
    ctx.fillStyle=mixA(C.spot,"#1A9DC0",gl,.5*Math.min(1,ca*2));ctx.beginPath();ctx.ellipse(px,py,ss*Math.sqrt(ca),ss*Math.cos(s[1])*.9+ss*.1,0,0,TAU);ctx.fill();}
  // caustic light dancing on its back
  ctx.globalCompositeOperation="lighter";for(let i=0;i<5;i++){const cx=Math.sin(t*.7+i*2.1)*R*.6,cy2=-R*.45+Math.cos(t*.5+i*1.3)*R*.2,cr=R*(.18+.06*Math.sin(t+i));
    const cg=ctx.createRadialGradient(cx,cy2,0,cx,cy2,cr);cg.addColorStop(0,"rgba(255,255,255,"+(.07+.04*Math.sin(t*1.7+i))+")");cg.addColorStop(1,"rgba(255,255,255,0)");ctx.fillStyle=cg;ctx.fillRect(cx-cr,cy2-cr,cr*2,cr*2);}
  ctx.globalCompositeOperation="source-over";
  let hg=ctx.createRadialGradient(R*.15*sy-R*.25,-R*.55,0,R*.15*sy-R*.25,-R*.55,R*.9);hg.addColorStop(0,"rgba(255,255,255,.55)");hg.addColorStop(1,"rgba(255,255,255,0)");ctx.fillStyle=hg;ctx.fillRect(-R*1.3,-R*1.3,R*2.6,R*2.6);
  hg=ctx.createRadialGradient(0,R*1.1,R*.2,0,R*1.1,R*.9);hg.addColorStop(0,"rgba(255,255,255,.35)");hg.addColorStop(1,"rgba(255,255,255,0)");ctx.fillStyle=hg;ctx.fillRect(-R*1.3,-R*1.3,R*2.6,R*2.6);
  // a soft shadow under the far edge gives it volume
  hg=ctx.createRadialGradient(-sy*R*.5,R*.2,R*.5,-sy*R*.5,R*.2,R*1.25);hg.addColorStop(0,"rgba(8,51,60,0)");hg.addColorStop(1,"rgba(8,51,60,.16)");ctx.fillStyle=hg;ctx.fillRect(-R*1.3,-R*1.3,R*2.6,R*2.6);
  // gill openings: a small crescent behind each visible eye, opening with each breath
  const gillO=.4+.6*(.5+.5*Math.sin(this.breath-1.2));
  for(const gz of [yaw-1.05,yaw+1.05]){const ca=Math.cos(gz);if(ca<.1)continue;const gx=R*ex*Math.sin(gz)*.9,gy=R*.02,gs=r*.09*Math.sqrt(ca);
    ctx.strokeStyle="rgba(8,51,60,"+(.22*ca)+")";ctx.lineWidth=r*.018*(1+gillO*.6);ctx.lineCap="round";const a0=Math.sin(gz)>0?0:Math.PI;ctx.beginPath();ctx.arc(gx,gy,gs,a0-1.1,a0+1.1);ctx.stroke();}
  ctx.restore();
  // face. Eyes on the front of the sphere; they track what it looks at, plus a quick idle glance.
  const lx=cl((this.lookS.x-this.p.x)/(r*6)+this.gazeS.x*.5,-1,1),ly=cl((this.lookS.y-this.p.y)/(r*6)+this.gazeS.y*.5,-1,1);
  const eyes=[yaw-.44,yaw+.44],el=.2-.04*pf,es=r*(.15+.02*al)*(1-.1*pf)*this.eyeW.x;
  const blinkAmt=this.blink>0?Math.abs(Math.cos((1-this.blink/.16)*Math.PI)):1,happy=this.happy>0;
  const lid=Math.max(this.lid.x,1-blinkAmt),brow=this.brow.x,sq=cl(this.squint.x,0,1);
  const blushA=Math.max(al*.35,happy?.45:0,gl*.12,this.smile.x*.3);
  const skin=mix(C.top,C.topG,gl),skinL=mix(C.mid,C.midG,gl);
  for(const az of eyes){const ca=Math.cos(az);if(ca<.04)continue;const fx=Math.sqrt(ca),outer=Math.sign(Math.sin(az)-Math.sin(yaw))||1;
    const exx=R*ex*Math.sin(az)*Math.cos(el)*.9+lx*r*.05*fx,eyy=-R*ey*Math.sin(el)+ly*r*.04;
    if(blushA>.02){ctx.fillStyle=mixA(C.blush,C.coral,al,blushA*fx);ctx.beginPath();ctx.ellipse(exx+outer*es*.4,eyy+es*1.75,es*1.05*fx,es*.55,0,0,TAU);ctx.fill();}
    if(sl>.6&&lid>.9){ctx.strokeStyle=C.ink;ctx.lineWidth=es*.45;ctx.lineCap="round";ctx.beginPath();ctx.arc(exx,eyy-es*.2,es*.65*fx+es*.1,Math.PI*.15,Math.PI*.85);ctx.stroke();continue;}
    if(happy&&sq>.6){ctx.strokeStyle=C.ink;ctx.lineWidth=es*.5;ctx.lineCap="round";ctx.beginPath();ctx.arc(exx,eyy+es*.35,es*.7*fx+es*.1,Math.PI*1.15,Math.PI*1.85);ctx.stroke();continue;}
    ctx.save();ctx.beginPath();ctx.ellipse(exx,eyy,es*fx,es,0,0,TAU);ctx.clip();
    ctx.fillStyle=C.ink;ctx.fillRect(exx-es*2,eyy-es*2,es*4,es*4);
    // iris ring and two catchlights
    ctx.strokeStyle="rgba(63,198,226,"+(.25+.3*gl)+")";ctx.lineWidth=es*.16;ctx.beginPath();ctx.ellipse(exx+lx*es*.12,eyy+ly*es*.1,es*.72*fx,es*.72,0,0,TAU);ctx.stroke();
    ctx.fillStyle="rgba(255,255,255,.95)";ctx.beginPath();ctx.arc(exx-es*.32*fx+lx*es*.1,eyy-es*.36,es*.3,0,TAU);ctx.fill();
    ctx.fillStyle="rgba(255,255,255,.6)";ctx.beginPath();ctx.arc(exx+es*.3*fx,eyy+es*.32,es*.12,0,TAU);ctx.fill();
    // upper lid (skin coloured), tilted by the brow: worried lifts the inner corner
    if(lid>.01||Math.abs(brow)>.02){const top=eyy-es-es*.2,cut=eyy-es+es*2*lid,tiltIn=brow*es*.55;
      ctx.fillStyle=skin;ctx.beginPath();ctx.moveTo(exx-es*1.4,top-es);ctx.lineTo(exx+es*1.4,top-es);
      ctx.lineTo(exx+es*1.4,cut+(outer>0?tiltIn:-tiltIn)*.9);ctx.quadraticCurveTo(exx,cut+es*.25*(1-lid),exx-es*1.4,cut+(outer>0?-tiltIn:tiltIn)*.9);ctx.closePath();ctx.fill();}
    // lower lid pushes up when it smiles
    if(sq>.02){ctx.fillStyle=skinL;ctx.beginPath();ctx.ellipse(exx,eyy+es*(1.7-sq*.75),es*1.5*fx,es,0,0,TAU);ctx.fill();}
    ctx.restore();}
  // mouth: small and fleshy, at the front, below the eyes. Breathes, smiles, gasps, yawns.
  const mz=yaw,mca=Math.cos(mz);if(mca>.08){const mfx=Math.sqrt(mca),mx=R*ex*Math.sin(mz)*Math.cos(-.2)*.98,my=R*ey*.2+R*.02,m=cl(this.mouth.x,0,1.2),smi=cl(this.smile.x,0,1),ms=r*.145;
    const w=ms*(.75+.35*m-.15*smi*(1-m))*mfx,hgt=ms*(.12+.95*m);
    ctx.fillStyle=mixA(C.lip,C.belG,gl,.95);ctx.beginPath();ctx.ellipse(mx,my,w*1.45+ms*.12,hgt*.5+ms*.32,0,0,TAU);ctx.fill();
    ctx.fillStyle=C.mouth;ctx.beginPath();
    if(smi>.3&&m<.45){const cw=w*(1+.5*smi),cd=ms*(.25+.35*smi);ctx.moveTo(mx-cw,my-cd*.15);ctx.quadraticCurveTo(mx,my+cd*(1+m*2),mx+cw,my-cd*.15);ctx.quadraticCurveTo(mx,my+cd*.35,mx-cw,my-cd*.15);}
    else ctx.ellipse(mx,my+hgt*.08,w,Math.max(ms*.08,hgt*.5),0,0,TAU);
    ctx.fill();
    if(m>.35){ctx.fillStyle="rgba(238,139,120,.55)";ctx.beginPath();ctx.ellipse(mx,my+hgt*.28,w*.55,hgt*.18,0,0,TAU);ctx.fill();}}
  pect(fins[0],true);pect(fins[1],true);
  ctx.restore();
};
function bubble(ctx,x,y,r,a){if(a<=0)return;ctx.save();ctx.globalAlpha=a;const g=ctx.createRadialGradient(x-r*.3,y-r*.35,r*.1,x,y,r);g.addColorStop(0,"rgba(255,255,255,.75)");g.addColorStop(.6,"rgba(220,250,255,.18)");g.addColorStop(1,"rgba(255,255,255,.55)");
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();ctx.restore();}
window.Puffer=Puffer;Puffer.bubble=bubble;Puffer.mix=mix;Puffer.mixA=mixA;Puffer.C=C;
})();
