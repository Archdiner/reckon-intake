/* puffer.js — the Reckon pufferfish. Smooth vector drawing on a 2D canvas at device resolution.
   Real puffer locomotion: the body stays steady; pectoral fins flutter continuously, dorsal and anal fins scull,
   the small tail is only a rudder. A puff is a spring (overshoot gives squash and stretch). No outlines anywhere. */
(function(){
"use strict";
const TAU=Math.PI*2;
const cl=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
function hex(h){h=h.replace("#","");return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)];}
function mix(a,b,t){const A=hex(a),B=hex(b);return "rgb("+Math.round(lerp(A[0],B[0],t))+","+Math.round(lerp(A[1],B[1],t))+","+Math.round(lerp(A[2],B[2],t))+")";}
function mixA(a,b,t,al){const A=hex(a),B=hex(b);return "rgba("+Math.round(lerp(A[0],B[0],t))+","+Math.round(lerp(A[1],B[1],t))+","+Math.round(lerp(A[2],B[2],t))+","+al+")";}
const C={top:"#3AAFCB",mid:"#93DCEA",bel:"#F1FCFD",topG:"#22B7DA",midG:"#74D9EE",belG:"#E8FDFF",spot:"#16728C",fin:"#8ED8E8",finG:"#7FE3F5",coral:"#EE8B78",coralD:"#D9705D",blush:"#F6A796",ink:"#08333C",glow:"#3FC6E2"};
// sphere points for back spots: [azimuth offset from the facing direction, elevation, size]
const SPOTS=[[2.4,.55,.075],[2.9,.35,.06],[-2.6,.5,.07],[-2.95,.28,.055],[1.9,.75,.06],[-1.95,.72,.065],[3.14,.7,.07],[2.2,.2,.05],[-2.25,.18,.05],[1.45,.62,.045],[-1.5,.6,.045]];
function spring(s,k,target,c,dt){ // semi-implicit, stable at any frame rate
  const n=Math.max(1,Math.ceil(dt/0.008)),h=dt/n;for(let i=0;i<n;i++){s.v+=(k*(target-s.x)-c*s.v)*h;s.x+=s.v*h;}}

function Puffer(o){o=o||{};
  this.p={x:o.x||0,y:o.y||0,vx:0,vy:0};this.r=o.r||90;this.rS={x:this.r,v:0};
  this.yaw={x:.9,v:0};this.tilt={x:0,v:0};this.puff={x:0,v:0};this.alarm={x:0,v:0};this.glow={x:0,v:0};
  this.t=0;this.fin=0;this.blink=0;this.nextBlink=1.6;this.dbl=false;this.look={x:0,y:0};this.lookS={x:0,y:0};
  this.happy=0;this.sleep={x:0,v:0};this.boopT=-9;this.alpha={x:1,v:0};this.scale={x:1,v:0};this.speed=0;this.lean=0;this.spin=0;
}
Puffer.prototype.update=function(dt,g){ // g: {x,y,r,look:{x,y}|null,puff,alarm,glow,sleep,lean,alpha,scale,stiff}
  this.t+=dt;const p=this.p,k=g.stiff||26,c=2*Math.sqrt(k)*.86;
  const n=Math.max(1,Math.ceil(dt/0.008)),h=dt/n;
  for(let i=0;i<n;i++){p.vx+=(k*(g.x-p.x)-c*p.vx)*h;p.vy+=(k*(g.y-p.y)-c*p.vy)*h;p.x+=p.vx*h;p.y+=p.vy*h;}
  if(g.snap){p.x=g.x;p.y=g.y;p.vx=p.vy=0;}
  spring(this.rS,40,g.r,11,dt);this.r=this.rS.x;
  const sp=Math.hypot(p.vx,p.vy);this.speed=lerp(this.speed,sp,1-Math.exp(-dt*6));
  // where it looks: the job's focus, or you
  const L=g.look||{x:p.x+(this.yaw.x>0?200:-200),y:p.y};this.look=L;
  this.lookS.x=lerp(this.lookS.x,L.x,1-Math.exp(-dt*9));this.lookS.y=lerp(this.lookS.y,L.y,1-Math.exp(-dt*9));
  // facing: when it swims it turns toward where it goes; when it hovers it turns toward what it looks at
  let yt;const ldx=this.lookS.x-p.x,ldy=this.lookS.y-p.y,near=Math.hypot(ldx,ldy)<this.r*2.2;
  if(sp>60&&Math.abs(p.vx)>sp*.45)yt=Math.sign(p.vx)*1.2;else yt=cl(ldx/(this.r*3.2),-1,1)*(near?.5:.95);
  if(g.face!=null)yt=g.face;
  spring(this.yaw,22,yt+this.spin,8.5,dt);
  // steady body: only a small tilt from vertical speed and the lean when you type
  const tt=cl(-p.vy*.0011,-.16,.16)*Math.sign(this.yaw.x||1)+(g.lean||0);
  spring(this.tilt,30,tt,9,dt);
  spring(this.puff,58,g.puff||0,6.2,dt);   // underdamped: overshoot = squash and stretch
  spring(this.alarm,20,g.alarm||0,8,dt);spring(this.glow,12,g.glow||0,6,dt);spring(this.sleep,8,g.sleep||0,5,dt);
  spring(this.alpha,30,g.alpha==null?1:g.alpha,11,dt);spring(this.scale,46,g.scale==null?1:g.scale,9,dt);
  // fins: continuous flutter; faster when swimming or alarmed
  this.fin+=dt*(13+Math.min(sp,400)*.045+this.alarm.x*6)*(1-.6*this.sleep.x);
  // blink (sometimes twice)
  if(this.blink>0){this.blink-=dt;}else if(this.t>this.nextBlink){this.blink=.16;if(!this.dbl&&Math.random()<.25){this.dbl=true;this.nextBlink=this.t+.3;}else{this.dbl=false;this.nextBlink=this.t+2.4+Math.random()*3.6;}}
  if(this.happy>0)this.happy-=dt;
};
Puffer.prototype.boop=function(){this.puff.v+=7;this.boopT=this.t;this.blink=.18;};
Puffer.prototype.R=function(){return this.r*(1+.42*cl(this.puff.x,-.2,1.3))*this.scale.x;};
Puffer.prototype.hit=function(x,y){const R=this.R();return Math.hypot(x-this.p.x,y-this.p.y)<R*1.15&&this.alpha.x>.3;};
// the area it really covers: body, raised spines, fins and tail
Puffer.prototype.bounds=function(){const R=this.R(),r=this.r*this.scale.x,sp=r*.24*Math.max(0,Math.min(1.2,this.puff.x)),hx=Math.max(R*1.06+sp,R*1.06+r*.5),hy=R*.95+Math.max(sp,r*.28);return [this.p.x-hx,this.p.y-hy,this.p.x+hx,this.p.y+hy];};
Puffer.prototype.draw=function(ctx){
  if(this.alpha.x<.01||this.scale.x<.02)return;
  const r=this.r*this.scale.x,pf=cl(this.puff.x,-.25,1.35),R=r*(1+.42*pf),yaw=this.yaw.x,sy=Math.sin(yaw);
  const al=cl(this.alarm.x,0,1),gl=cl(this.glow.x,0,1),sl=cl(this.sleep.x,0,1),t=this.t,fin=this.fin;
  const sv=cl(this.puff.v/5,-1,1),sx=1+.13*sv,syc=1/sx; // squash & stretch from the puff spring
  const bob=Math.sin(t*1.7)*r*.025*(1-sl)+Math.sin(t*.8)*r*.01;
  const breathe=sl*Math.sin(t*1.3)*.025;
  ctx.save();ctx.globalAlpha=cl(this.alpha.x,0,1);ctx.translate(this.p.x,this.p.y+bob);ctx.rotate(this.tilt.x);ctx.scale(sx*(1+breathe),syc*(1-breathe*.5));
  const ex=1.06-.06*cl(pf,0,1),ey=.93+.07*cl(pf,0,1);
  // understood: a soft teal glow in the water around it (light = progress)
  if(gl>.01){const g=ctx.createRadialGradient(0,0,R*.6,0,0,R*2.4);g.addColorStop(0,mixA("#3FC6E2","#3FC6E2",0,.32*gl));g.addColorStop(1,"rgba(63,198,226,0)");ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,R*2.4,0,TAU);ctx.fill();}
  const finCol=mixA(C.fin,C.finG,gl,.78),finCol2=mixA(C.fin,C.finG,gl,.5);
  function petal(x,y,ang,len,wid,col){ctx.save();ctx.translate(x,y);ctx.rotate(ang);ctx.fillStyle=col;ctx.beginPath();
    ctx.moveTo(0,-wid*.25);ctx.bezierCurveTo(len*.35,-wid*.75,len*.95,-wid*.65,len,0);ctx.bezierCurveTo(len*.95,wid*.65,len*.35,wid*.75,0,wid*.25);ctx.closePath();ctx.fill();
    ctx.globalAlpha*=.45;ctx.strokeStyle="rgba(255,255,255,.7)";ctx.lineWidth=Math.max(.6,len*.025);ctx.lineCap="round";
    for(let i=-1;i<=1;i++){ctx.beginPath();ctx.moveTo(len*.12,i*wid*.08);ctx.lineTo(len*.82,i*wid*.34);ctx.stroke();}ctx.restore();}
  // tail: a small rudder behind the body; it slides behind the body as the fish turns to face you
  const tw=Math.abs(sy);if(tw>.08){const side=sy>0?-1:1,tx=side*R*ex*.86*tw,swing=Math.sin(fin*.35)*.12+cl(this.p.vy*.002,-.3,.3)*side;
    petal(tx,R*.06,(side<0?Math.PI:0)+swing,r*(.28+.3*tw),r*(.5+.12*tw),mixA(C.fin,C.finG,gl,.85));}
  // dorsal + anal fins scull together (back of the body, top and bottom)
  const dx=-sy*R*ex*.55,dsc=Math.sin(fin*.9+1)*.28;
  petal(dx,-R*ey*.82,-Math.PI/2+(sy>0?-.55:.55)+dsc,r*.3,r*.3,finCol);
  petal(dx,R*ey*.8,Math.PI/2+(sy>0?.55:-.55)-dsc,r*.26,r*.26,finCol);
  // far pectoral fin (behind the body)
  const fins=[yaw-1.3,yaw+1.3];
  // pectoral fins sit just behind the eyes; they point back along the body and flutter all the time
  function pect(az,front){const vis=Math.cos(az);if(front!==(vis>0))return;
    const fx=R*ex*Math.sin(az)*.86,fy=R*.16,out=Math.sign(fx)||1,back=-(Math.sign(sy)||1),k=Math.min(1,Math.abs(sy)*1.3),dir=Math.abs(sy)>.15&&vis>0?back:out;
    const fl=Math.sin(fin+(az>yaw?1.2:0)),wid=r*(.26+.12*Math.abs(Math.cos(fin))),base=dir>0?-.25:Math.PI+.25;
    petal(fx,fy,base+fl*.6*dir,r*(.34+.04*Math.cos(fin*.5)),wid,front?finCol:finCol2);}
  pect(fins[0],false);pect(fins[1],false);
  // spines: soft coral, they rise when it puffs (alarm about a decision nobody understands)
  if(pf>.04){const N=26,len=r*.24*cl(pf,0,1.2);for(let i=0;i<N;i++){const a=i/N*TAU+.12,w=Math.sin(t*2.3+i*1.7)*.05;
      const ca=Math.cos(a+w),sa=Math.sin(a+w),bx=ca*R*ex*.9,by=sa*R*ey*.9,tx2=ca*(R*ex+len),ty2=sa*(R*ey+len),nx=-sa*r*.055,ny=ca*r*.055;
      ctx.fillStyle=mixA(C.mid,C.coral,al,.95);ctx.beginPath();ctx.moveTo(bx+nx,by+ny);ctx.quadraticCurveTo(tx2*.97+nx*.3,ty2*.97+ny*.3,tx2,ty2);ctx.quadraticCurveTo(tx2*.97-nx*.3,ty2*.97-ny*.3,bx-nx,by-ny);ctx.closePath();ctx.fill();}}
  // body: countershaded (darker back, pale belly), lit from above
  ctx.beginPath();ctx.ellipse(0,0,R*ex,R*ey,0,0,TAU);
  const bg=ctx.createLinearGradient(0,-R,0,R);bg.addColorStop(0,mix(C.top,C.topG,gl));bg.addColorStop(.42,mix(C.mid,C.midG,gl));bg.addColorStop(.72,mix(C.bel,C.belG,gl));bg.addColorStop(1,mix("#CDEFF4","#C2F3FA",gl));
  ctx.fillStyle=bg;ctx.fill();
  ctx.save();ctx.clip();
  // spots ride on the sphere and slide as it turns
  for(const s of SPOTS){const az=yaw+s[0],ca=Math.cos(az);if(ca<.05)continue;const px=R*ex*Math.sin(az)*Math.cos(s[1]),py=-R*ey*Math.sin(s[1]),ss=r*s[2]*(1+.25*pf);
    ctx.fillStyle=mixA(C.spot,"#1A9DC0",gl,.5*Math.min(1,ca*2));ctx.beginPath();ctx.ellipse(px,py,ss*Math.sqrt(ca),ss*Math.cos(s[1])*.9+ss*.1,0,0,TAU);ctx.fill();}
  // soft top light and a rim of bounced light on the belly
  let hg=ctx.createRadialGradient(R*.15*sy-R*.25,-R*.55,0,R*.15*sy-R*.25,-R*.55,R*.9);hg.addColorStop(0,"rgba(255,255,255,.55)");hg.addColorStop(1,"rgba(255,255,255,0)");ctx.fillStyle=hg;ctx.fillRect(-R*1.2,-R*1.2,R*2.4,R*2.4);
  hg=ctx.createRadialGradient(0,R*1.1,R*.2,0,R*1.1,R*.9);hg.addColorStop(0,"rgba(255,255,255,.35)");hg.addColorStop(1,"rgba(255,255,255,0)");ctx.fillStyle=hg;ctx.fillRect(-R*1.2,-R*1.2,R*2.4,R*2.4);
  ctx.restore();
  // eyes: two dots on the front of the sphere, they track what it looks at
  const lx=cl((this.lookS.x-this.p.x)/(r*6),-1,1),ly=cl((this.lookS.y-this.p.y)/(r*6),-1,1);
  const eyes=[yaw-.44,yaw+.44],el=.2-.04*pf,es=r*(.15+.02*al)*(1-.1*pf);
  const blinkAmt=this.blink>0?Math.abs(Math.cos((1-this.blink/.16)*Math.PI)):1,happy=this.happy>0,closed=sl>.5;
  // cheeks: a little coral flush when alarmed, pink when happy
  const blushA=Math.max(al*.35,happy?.45:0,gl*.12);
  for(const az of eyes){const ca=Math.cos(az);if(ca<.04)continue;const fx=Math.sqrt(ca);
    const exx=R*ex*Math.sin(az)*Math.cos(el)*.9+lx*r*.05*fx,eyy=-R*ey*Math.sin(el)+ly*r*.04;
    if(blushA>.02){ctx.fillStyle=mixA(C.blush,C.coral,al,blushA*fx);ctx.beginPath();ctx.ellipse(exx+Math.sign(Math.sin(az))*es*.4,eyy+es*1.75,es*1.05*fx,es*.55,0,0,TAU);ctx.fill();}
    ctx.fillStyle=C.ink;
    if(happy||closed){ctx.strokeStyle=C.ink;ctx.lineWidth=es*.5;ctx.lineCap="round";ctx.beginPath();
      if(happy)ctx.arc(exx,eyy+es*.35,es*.7*fx+es*.1,Math.PI*1.15,Math.PI*1.85);else ctx.arc(exx,eyy-es*.2,es*.65*fx+es*.1,Math.PI*.15,Math.PI*.85);ctx.stroke();continue;}
    ctx.beginPath();ctx.ellipse(exx,eyy,es*fx,es*Math.max(.08,blinkAmt),0,0,TAU);ctx.fill();
    if(blinkAmt>.5){ctx.fillStyle="rgba(255,255,255,.95)";ctx.beginPath();ctx.arc(exx-es*.32*fx+lx*es*.1,eyy-es*.38,es*.3,0,TAU);ctx.fill();}}
  pect(fins[0],true);pect(fins[1],true);
  ctx.restore();
};
// soft bubble used by the page (bubbles = progress, breath)
function bubble(ctx,x,y,r,a){if(a<=0)return;ctx.save();ctx.globalAlpha=a;const g=ctx.createRadialGradient(x-r*.3,y-r*.35,r*.1,x,y,r);g.addColorStop(0,"rgba(255,255,255,.75)");g.addColorStop(.6,"rgba(220,250,255,.18)");g.addColorStop(1,"rgba(255,255,255,.55)");
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();ctx.restore();}
window.Puffer=Puffer;Puffer.bubble=bubble;Puffer.mix=mix;Puffer.mixA=mixA;Puffer.C=C;
})();
