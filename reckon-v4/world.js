/* world.js — the water you descend through. One full-bleed canvas behind the page.
   Depth colour is tied to document position, so each section always sits in its own water:
   surface light -> shallows -> silty depths (unexplained decisions) -> clear water -> seabed.
   Layers, back to front: depth gradient, god rays, far/mid/near parallax reef, silt fog, marine snow + silt particles. */
(function(){
"use strict";
const TAU=Math.PI*2,cl=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,sm=(a,b,v)=>{const t=cl((v-a)/(b-a),0,1);return t*t*(3-2*t);};
function hx(h){h=h.replace("#","");return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)];}
function rgb(c,a){return a==null?"rgb("+(c[0]|0)+","+(c[1]|0)+","+(c[2]|0)+")":"rgba("+(c[0]|0)+","+(c[1]|0)+","+(c[2]|0)+","+a+")";}
function mixc(a,b,t){return [lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];}
function rnd(seed){let s=seed>>>0||1;return function(){s=(s*1664525+1013904223)>>>0;return s/4294967296;};}

function World(canvas){this.c=canvas;this.x=canvas.getContext("2d");this.stops=[[0,hx("#E2F7F9")],[1,hx("#062A33")]];this.t=0;
  this.parts=[];this.silt=[];this.props=[];this.ripples=[];this.murk=0;this.clarity=0;this.pointer={x:-999,y:-999,vx:0,vy:0,on:false};this.docH=1;this.sy=0;this.dpr=1;}
World.prototype.size=function(W,H,docH,stops){
  this.W=W;this.H=H;this.docH=docH;this.stops=stops.map(s=>[s[0],hx(s[1])]);
  this.dpr=W>1000?.7:.85; /* the water is soft (gradients, light, silt, far reef): drawing it under 1x reads as depth of field and costs a third as much per frame */this.c.width=Math.round(W*this.dpr);this.c.height=Math.round(H*this.dpr);this.c.style.width=W+"px";this.c.style.height=H+"px";
  const R=rnd(7),n=Math.round(cl(W*H/9000,60,170));this.parts=[];for(let i=0;i<n;i++)this.parts.push({x:R()*W,y:R()*H,z:.3+R()*.7,r:.5+R()*1.4,ph:R()*TAU,dx:0,dy:0});
  this.silt=[];const m=Math.round(cl(W*H/11000,50,140));for(let i=0;i<m;i++)this.silt.push({x:R()*W,y:R()*H,z:.4+R()*.6,r:1.6+R()*3.6,ph:R()*TAU,dx:0,dy:0,a:.3+R()*.5});
  this.buildProps(W,docH);
  // small schools of fish: shallows near the top, clear water near the end (none in the silt)
  const F=rnd(5);this.schools=[];const zones=[[H*.45,1],[H*1.4,.8],[docH-H*1.9,.7],[docH-H*1.05,.6]];
  zones.forEach((z,i)=>{const fish=[];const n=mobile2(W)?5:9;for(let k=0;k<n;k++)fish.push({ox:(F()-.5)*120,oy:(F()-.5)*50,ph:F()*TAU,dx:0,dy:0,s:.8+F()*.5});
    this.schools.push({y:z[0],z:z[1],x:F()*W,dir:i%2?-1:1,sp:14+F()*10,fish});});};
function mobile2(W){return W<760;}
World.prototype.colorAt=function(y){const s=this.stops;if(y<=s[0][0])return s[0][1];for(let i=1;i<s.length;i++)if(y<=s[i][0]){const t=(y-s[i-1][0])/Math.max(1,s[i][0]-s[i-1][0]);return mixc(s[i-1][1],s[i][1],t*t*(3-2*t));}return s[s.length-1][1];};
// reef props live in layer space; a layer with depth z scrolls at z times the page speed
World.prototype.buildProps=function(W,docH){const R=rnd(31),P=[];const mobile=W<760;
  const zs=mobile?[.35,.62]:[.3,.55,.8];
  zs.forEach((z,li)=>{const span=docH*z+this.H;let y=this.H*.75;
    while(y<span){const side=R()<.5?0:1,type=R()<.45?"kelp":R()<.7?"rock":R()<.88?"coral":"fan";
      const edge=mobile?W*.16:W*.15;const x=side?W-R()*edge:R()*edge;
      P.push({z,li,x,y,type,s:(mobile?.6:1)*(.6+R()*.8)*(.7+z*.6),ph:R()*TAU,seed:(R()*1e9)|0,side});y+=(mobile?260:200)+R()*(mobile?420:300);}});
  // composed clusters: a reef edge framing the hero, and a garden on the seabed for the footer
  const zN=zs[zs.length-1],zF=zs[0],H=this.H,end=docH-H;
  const add=(z,x,y,type,s,seed)=>P.push({z,li:0,x,y,type,s:s*(mobile?.6:1),ph:seed,seed:seed*7919,side:x>W/2?1:0});
  [[zN,.95,"kelp",1.25],[zN,.9,"coral",1.1],[zN,.99,"rock",1.3],[zN,.83,"kelp",.9],[zF,.66,"kelp",1],[zF,.74,"fan",.9],[zN,.04,"kelp",1.1],[zN,.0,"rock",1.2]].forEach((c,i)=>add(c[0],W*c[1],H*1.02,c[2],c[3],i+11));
  [[zN,.07,"kelp",1.3],[zN,.15,"coral",1],[zN,.58,"rock",1.4],[zN,.7,"kelp",1.1],[zN,.93,"kelp",1.4],[zN,.86,"fan",1.1],[zF,.4,"kelp",1],[zF,.3,"rock",1.1]].forEach((c,i)=>add(c[0],W*c[1],H-30+end*c[0],c[2],c[3],i+31));
  this.props=P;};
World.prototype.ripple=function(x,y,s){if(this.ripples.length>24)this.ripples.shift();this.ripples.push({x,y,t:0,s:s||1});
  // the water moves: push nearby particles away
  const k=s||1;for(const a of [this.parts,this.silt])for(const p of a){const dx=p.x-x,dy=p.y-y,d2=dx*dx+dy*dy;if(d2<160*160*k){const d=Math.sqrt(d2)+1,f=(1-d/(160*Math.sqrt(k)))*18*k;p.dx+=dx/d*f;p.dy+=dy/d*f;}}};
World.prototype.update=function(dt,sy,murk,clarity,reduce){this.t+=reduce?0:dt;const dsy=sy-this.sy;this.sy=sy;
  this.murk=lerp(this.murk,murk,1-Math.exp(-dt*2.2));this.clarity=lerp(this.clarity,clarity,1-Math.exp(-dt*2));
  const W=this.W,H=this.H,P=this.pointer,t=this.t;if(reduce)return;
  const stir=(p)=>{if(!P.on)return;const dx=p.x-P.x,dy=p.y-P.y,d2=dx*dx+dy*dy;if(d2<120*120){const d=Math.sqrt(d2)+1,f=(1-d/120);
      p.dx+=(P.vx*.05+dx/d*30*Math.min(1,Math.hypot(P.vx,P.vy)/400))*f*dt*6;p.dy+=(P.vy*.05+dy/d*30*Math.min(1,Math.hypot(P.vx,P.vy)/400))*f*dt*6;
      p.dx+=-dy/d*f*dt*14;p.dy+=dx/d*f*dt*14;}}; // a little swirl around the cursor
  for(const p of this.parts){stir(p);p.x+=(Math.sin(t*.3+p.ph)*4+p.dx)*dt;p.y+=(6*p.z+Math.cos(t*.25+p.ph)*3+p.dy)*dt-dsy*p.z*.9;
    p.dx*=Math.exp(-dt*1.6);p.dy*=Math.exp(-dt*1.6);if(p.y>H+10)p.y-=H+20;if(p.y<-10)p.y+=H+20;if(p.x<-10)p.x+=W+20;if(p.x>W+10)p.x-=W+20;}
  for(const p of this.silt){stir(p);p.x+=(Math.sin(t*.2+p.ph)*7+p.dx)*dt;p.y+=(Math.sin(t*.17+p.ph*2)*5+2+p.dy)*dt-dsy*p.z;
    p.dx*=Math.exp(-dt*1.1);p.dy*=Math.exp(-dt*1.1);if(p.y>H+10)p.y-=H+20;if(p.y<-10)p.y+=H+20;if(p.x<-10)p.x+=W+20;if(p.x>W+10)p.x-=W+20;}
  this.ripples=this.ripples.filter(r=>(r.t+=dt)<1.6);
  for(const s of this.schools||[]){s.x+=s.dir*s.sp*dt;if(s.x>W+160)s.x=-160;if(s.x<-160)s.x=W+160;const sy0=s.y-sy*s.z;
    for(const f of s.fish){const fx=s.x+f.ox+Math.sin(t*.7+f.ph)*10,fy=sy0+f.oy+Math.sin(t*.9+f.ph*2)*6;
      if(P.on){const dx=fx+f.dx-P.x,dy=fy+f.dy-P.y,d=Math.hypot(dx,dy);if(d<130){const k=(1-d/130)*260*dt;f.dx+=dx/(d+1)*k;f.dy+=dy/(d+1)*k;}} // they dart away from your cursor
      f.dx*=Math.exp(-dt*.9);f.dy*=Math.exp(-dt*.9);}}};
World.prototype.draw=function(){const x=this.x,W=this.W,H=this.H,sy=this.sy,t=this.t,d=this.dpr;x.setTransform(d,0,0,d,0,0);
  // 1. water colour by depth
  const g=x.createLinearGradient(0,0,0,H);for(let i=0;i<=6;i++){const yy=i/6*H;g.addColorStop(i/6,rgb(this.colorAt(sy+yy)));}
  x.fillStyle=g;x.fillRect(0,0,W,H);
  const depth=cl(sy/Math.max(1,this.docH-H),0,1);
  // 2. the surface, seen from just below (only at the top of the page)
  if(sy<H){const yS=-sy+2;x.save();x.globalAlpha=1-sy/H;const sg=x.createLinearGradient(0,yS-10,0,yS+90);sg.addColorStop(0,"rgba(255,255,255,.95)");sg.addColorStop(.35,"rgba(255,255,255,.35)");sg.addColorStop(1,"rgba(255,255,255,0)");
    x.fillStyle=sg;x.beginPath();x.moveTo(0,yS-20);for(let X=0;X<=W;X+=24)x.lineTo(X,yS+10+Math.sin(X*.011+t*1.1)*5+Math.sin(X*.027-t*.7)*3);x.lineTo(W,yS-20);x.fill();
    // caustic shimmer under the surface
    x.globalCompositeOperation="lighter";for(let i=0;i<26;i++){const cx=(i*137.5%W)+Math.sin(t*.5+i)*30,cy=yS+40+((i*61)%260)+Math.cos(t*.4+i*1.3)*14,rr=40+(i*17%50);
      const cg=x.createRadialGradient(cx,cy,0,cx,cy,rr);cg.addColorStop(0,"rgba(255,255,255,"+(.05+.03*Math.sin(t*1.3+i))+")");cg.addColorStop(1,"rgba(255,255,255,0)");x.fillStyle=cg;x.fillRect(cx-rr,cy-rr,rr*2,rr*2);}
    x.restore();}
  // 3. god rays: strong near the surface, fade into the silt, return when the water is clear
  const rayI=cl((1-depth*1.6),0,1)*.55+this.clarity*.35*(1-this.murk);
  if(rayI>.02){x.save();x.globalCompositeOperation="lighter";
    for(let i=0;i<7;i++){const bx=W*(.08+i*.15)+Math.sin(t*.13+i*1.7)*W*.03,w=W*(.05+.03*Math.sin(i*2.1)),lean=W*.22,a=rayI*(.06+.04*Math.sin(t*.4+i*1.3));
      const rg=x.createLinearGradient(0,0,0,H);rg.addColorStop(0,"rgba(255,255,255,"+a+")");rg.addColorStop(1,"rgba(255,255,255,0)");x.fillStyle=rg;
      x.beginPath();x.moveTo(bx,-10);x.lineTo(bx+w,-10);x.lineTo(bx+w*2.4+lean,H);x.lineTo(bx+lean*.9,H);x.closePath();x.fill();}x.restore();}
  // 4. parallax reef (far layers fade into the water colour)
  for(const p of this.props){const yy=p.y-sy*p.z;if(yy<-260||yy>H+260)continue;const wc=this.colorAt(sy+yy),fade=1-p.z*.85;this.prop(x,p,yy,wc,fade);}
  // fish
  for(const s of this.schools||[]){const sy0=s.y-sy*s.z;if(sy0<-120||sy0>H+120)continue;const wc=this.colorAt(sy+sy0),col=rgb(mixc([14,110,130],wc,.45));x.fillStyle=col;
    for(const f of s.fish){const fx=s.x+f.ox+Math.sin(t*.7+f.ph)*10+f.dx,fy=sy0+f.oy+Math.sin(t*.9+f.ph*2)*6+f.dy,L=9*f.s,d=s.dir*(Math.abs(f.dx)>8?Math.sign(f.dx)*s.dir:1),wag=Math.sin(t*9+f.ph)*.35;
      x.save();x.translate(fx,fy);x.scale(d,1);x.beginPath();x.ellipse(0,0,L,L*.38,0,0,TAU);x.fill();x.beginPath();x.moveTo(-L*.8,0);x.lineTo(-L*1.5,-L*.45+wag*L*.3);x.lineTo(-L*1.5,L*.45+wag*L*.3);x.closePath();x.fill();x.restore();}}
  // seabed at the very bottom of the document
  const bed=this.docH-sy;if(bed<H+260)this.seabed(x,bed);
  // 5. silt fog: how much is unexplained right now
  const mk=this.murk;if(mk>.01){x.save();for(let i=0;i<6;i++){const fx=W*(.15+i*.16)+Math.sin(t*.07+i*2)*W*.08,fy=H*(.3+.5*((i*.37)%1))+Math.cos(t*.06+i)*H*.08,fr=Math.max(W,H)*.32;
      const fg=x.createRadialGradient(fx,fy,0,fx,fy,fr);fg.addColorStop(0,"rgba(122,134,112,"+(.22*mk)+")");fg.addColorStop(1,"rgba(122,134,112,0)");x.fillStyle=fg;x.fillRect(fx-fr,fy-fr,fr*2,fr*2);}x.restore();}
  // 6. particles: marine snow everywhere, silt where decisions are unexplained
  const dark=(()=>{const c=this.colorAt(sy+H*.5);return (c[0]*.3+c[1]*.59+c[2]*.11)<140;})();
  x.fillStyle=dark?"rgba(220,248,252,.55)":"rgba(255,255,255,.75)";
  for(const p of this.parts){x.globalAlpha=.35+.5*p.z;x.beginPath();x.arc(p.x,p.y,p.r*p.z+.3,0,TAU);x.fill();}
  x.globalAlpha=1;if(mk>.02)for(const p of this.silt){const a=p.a*mk;if(a<.02)continue;x.fillStyle="rgba(150,152,124,"+a+")";x.beginPath();x.ellipse(p.x,p.y,p.r,p.r*.7,p.ph,0,TAU);x.fill();}
};
World.prototype.prop=function(x,p,yy,wc,fade){const s=p.s,t=this.t,base=p.type==="kelp"?[40,120,110]:p.type==="coral"?[232,140,122]:p.type==="fan"?[90,170,190]:[38,96,108];
  // coral props are desaturated toward the water: they are scenery, not the coral that means "not understood"
  let col=p.type==="coral"?mixc([70,150,150],wc,.35):base;col=mixc(col,wc,cl(fade+.15,0,.92));x.fillStyle=rgb(col);x.strokeStyle=rgb(col);
  const X=p.x,Y=yy;
  if(p.type==="rock"){const R=rnd(p.seed),n=9,rw=70*s,rh=46*s;x.beginPath();for(let i=0;i<=n;i++){const a=Math.PI+i/n*Math.PI,k=.75+R()*.35;const px=X+Math.cos(a)*rw*k,py=Y+Math.sin(a)*rh*k;i?x.lineTo(px,py):x.moveTo(px,py);}x.lineTo(X+rw,Y+20*s);x.lineTo(X-rw,Y+20*s);x.fill();}
  else if(p.type==="kelp"){x.lineCap="round";const R=rnd(p.seed),blades=2+(R()*3|0);for(let b=0;b<blades;b++){const L=(160+R()*180)*s,bx=X+(b-blades/2)*14*s;x.lineWidth=(7+R()*5)*s;x.beginPath();x.moveTo(bx,Y);
      for(let k=1;k<=8;k++){const f=k/8,sw=Math.sin(t*.9+p.ph+b+f*2.2)*f*f*26*s;x.lineTo(bx+sw,Y-L*f);}x.stroke();}}
  else if(p.type==="coral"){x.lineCap="round";const R=rnd(p.seed);const br=(px,py,a,len,w,dep)=>{const ex=px+Math.cos(a)*len,ey=py+Math.sin(a)*len;x.lineWidth=w;x.beginPath();x.moveTo(px,py);x.lineTo(ex,ey);x.stroke();
      if(dep>0){br(ex,ey,a-.45-R()*.2+Math.sin(t*.6+p.ph)*.03,len*.72,w*.72,dep-1);br(ex,ey,a+.45+R()*.2,len*.72,w*.72,dep-1);}else{x.beginPath();x.arc(ex,ey,w*.9,0,TAU);x.fill();}};br(X,Y,-Math.PI/2,48*s,10*s,3);}
  else{const R=rnd(p.seed);x.globalAlpha=.85;x.lineWidth=2*s;for(let i=0;i<14;i++){const a=-Math.PI+.25+i/13*(Math.PI-.5),L=(70+R()*40)*s,sw=Math.sin(t*.7+p.ph)*.04;x.beginPath();x.moveTo(X,Y);x.quadraticCurveTo(X+Math.cos(a+sw)*L*.5,Y+Math.sin(a+sw)*L*.6,X+Math.cos(a+sw)*L,Y+Math.sin(a+sw)*L);x.stroke();}x.globalAlpha=1;}
};
World.prototype.seabed=function(x,bed){const W=this.W,t=this.t,top=bed-190;
  const sg=x.createLinearGradient(0,top,0,bed);sg.addColorStop(0,"#1C5E66");sg.addColorStop(1,"#0B3B43");x.fillStyle=sg;
  x.beginPath();x.moveTo(0,bed+10);for(let X=0;X<=W;X+=20)x.lineTo(X,top+40+Math.sin(X*.004+1)*26+Math.sin(X*.013)*8);x.lineTo(W,bed+10);x.fill();
  x.fillStyle="rgba(140,200,196,.12)";for(let i=0;i<7;i++){x.beginPath();x.ellipse(W*(.1+i*.14)+Math.sin(t*.3+i)*12,top+90+i%3*22,90,5,0,0,TAU);x.fill();} // light on the sand
};
World.prototype.drawRipples=function(x){for(const r of this.ripples){const k=r.t/1.6,rad=10+k*90*Math.sqrt(r.s);x.strokeStyle="rgba(255,255,255,"+(.28*(1-k)*Math.min(1,r.s))+")";x.lineWidth=1.4*(1-k)+.4;x.beginPath();x.ellipse(r.x,r.y,rad,rad*.62,0,0,TAU);x.stroke();}};
window.World=World;World.sm=sm;World.cl=cl;
})();
