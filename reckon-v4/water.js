/* water.js — the water itself, in screen space.
   Two coupled simulations:
   - a height field (the wave equation on a grid) that refracts the scene behind it: ripples, wakes, drops;
   - a coarse incompressible velocity field (advect, decay, project) that carries the particles, fish,
     kelp, bubbles and the puffer, so stirring the water with the cursor leaves swirls that drift and fade.
   WaterView draws the scene canvas through the height field with WebGL (refraction, caustics, glints). */
(function(){
"use strict";
const cl=(v,a,b)=>v<a?a:v>b?b:v;

function Water(){this.W=0;this.H=0;this.acc=0;this.facc=0;}
Water.prototype.size=function(W,H,mobile){
  this.W=W;this.H=H;
  const c=this.c=mobile?7:5;this.gw=Math.ceil(W/c)+2;this.gh=Math.ceil(H/c)+2;const n=this.gw*this.gh;
  this.a=new Float32Array(n);this.b=new Float32Array(n);this.tex=new Uint8Array(n);
  const F=this.F=mobile?28:22;this.fw=Math.ceil(W/F)+2;this.fh=Math.ceil(H/F)+2;const m=this.fw*this.fh;
  this.u=new Float32Array(m);this.v=new Float32Array(m);this.u0=new Float32Array(m);this.v0=new Float32Array(m);this.p=new Float32Array(m);this.dv=new Float32Array(m);
  this.stepAcc=0;};
// a soft dent in the surface (negative = pushed down)
Water.prototype.dent=function(x,y,rad,amt){const c=this.c,gw=this.gw,gh=this.gh,a=this.a,R=rad/c,cx=x/c+1,cy=y/c+1;
  const x0=Math.max(1,Math.floor(cx-R)),x1=Math.min(gw-2,Math.ceil(cx+R)),y0=Math.max(1,Math.floor(cy-R)),y1=Math.min(gh-2,Math.ceil(cy+R));
  for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){const dx=i-cx,dy=j-cy,d2=(dx*dx+dy*dy)/(R*R);if(d2<1){const f=(1-d2);a[j*gw+i]+=amt*f*f;}}};
// a push in the flow (px/s), gaussian
Water.prototype.push=function(x,y,rad,fx,fy){const F=this.F,fw=this.fw,fh=this.fh,R=rad/F,cx=x/F+1,cy=y/F+1;
  const x0=Math.max(1,Math.floor(cx-R*1.5)),x1=Math.min(fw-2,Math.ceil(cx+R*1.5)),y0=Math.max(1,Math.floor(cy-R*1.5)),y1=Math.min(fh-2,Math.ceil(cy+R*1.5));
  for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){const dx=i-cx,dy=j-cy,g=Math.exp(-(dx*dx+dy*dy)/(R*R));this.u[j*fw+i]+=fx*g;this.v[j*fw+i]+=fy*g;}};
// the cursor moving through: a wake along the path and a drag on the flow
Water.prototype.drag=function(x0,y0,x1,y1,vx,vy,k){const d=Math.hypot(x1-x0,y1-y0),sp=Math.hypot(vx,vy);if(sp<4)return;
  const steps=Math.max(1,Math.ceil(d/(this.c*1.5))),amt=-cl(sp/1400,0,1)*2.8*k;
  for(let s=1;s<=steps;s++){const t=s/steps;this.dent(x0+(x1-x0)*t,y0+(y1-y0)*t,22*Math.sqrt(k),amt/steps*2.2);}
  const f=cl(sp,0,2400)/sp;this.push(x1,y1,30*Math.sqrt(k),vx*f*.32*k,vy*f*.32*k);};
// a drop: a sharp dent, and the water pushed outward from it
Water.prototype.drop=function(x,y,s){s=s||1;this.dent(x,y,16+12*Math.sqrt(s),-8*Math.min(2.2,s));
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2;this.push(x+Math.cos(a)*30,y+Math.sin(a)*30,26,Math.cos(a)*120*s,Math.sin(a)*120*s);}};
// the page scrolled: the water slides past you
Water.prototype.scroll=function(dy){this.acc+=dy/this.c;this.facc+=dy/this.F;
  const sh=(arr,w,h,n)=>{if(!n)return;if(Math.abs(n)>=h){arr.fill(0);return;}if(n>0){arr.copyWithin(0,n*w);arr.fill(0,(h-n)*w);}else{arr.copyWithin(-n*w,0,(h+n)*w);arr.fill(0,0,-n*w);}};
  const n=this.acc|0;if(n){this.acc-=n;sh(this.a,this.gw,this.gh,n);sh(this.b,this.gw,this.gh,n);}
  const m=this.facc|0;if(m){this.facc-=m;for(const f of [this.u,this.v])sh(f,this.fw,this.fh,m);}};
Water.prototype.step=function(dt){
  // waves at a fixed 60 Hz, so their speed and damping never depend on the frame rate
  this.stepAcc=Math.min(this.stepAcc+dt,4/60);
  const gw=this.gw,gh=this.gh;
  while(this.stepAcc>=1/60){this.stepAcc-=1/60;const a=this.a,b=this.b;
    for(let j=1;j<gh-1;j++){let i=j*gw+1;for(let x=1;x<gw-1;x++,i++){b[i]=((a[i-1]+a[i+1]+a[i-gw]+a[i+gw])*.5-b[i])*.982;}}
    this.a=b;this.b=a;}
  // the flow: advect, lose energy to viscosity, then remove divergence so it swirls instead of spreading
  const fw=this.fw,fh=this.fh,u=this.u,v=this.v,u0=this.u0,v0=this.v0,F=this.F,k=dt/F;
  u0.set(u);v0.set(v);
  for(let j=1;j<fh-1;j++)for(let i=1;i<fw-1;i++){const id=j*fw+i;let x=i-u0[id]*k,y=j-v0[id]*k;x=cl(x,.5,fw-1.5);y=cl(y,.5,fh-1.5);
    const x0=x|0,y0=y|0,sx=x-x0,sy=y-y0,i00=y0*fw+x0,i10=i00+1,i01=i00+fw,i11=i01+1;
    u[id]=(u0[i00]*(1-sx)+u0[i10]*sx)*(1-sy)+(u0[i01]*(1-sx)+u0[i11]*sx)*sy;
    v[id]=(v0[i00]*(1-sx)+v0[i10]*sx)*(1-sy)+(v0[i01]*(1-sx)+v0[i11]*sx)*sy;}
  const decay=Math.exp(-dt*.85);for(let id=0;id<u.length;id++){u[id]*=decay;v[id]*=decay;}
  const p=this.p,dv=this.dv;
  for(let j=1;j<fh-1;j++)for(let i=1;i<fw-1;i++){const id=j*fw+i;dv[id]=-.5*(u[id+1]-u[id-1]+v[id+fw]-v[id-fw]);p[id]=0;}
  for(let it=0;it<14;it++)for(let j=1;j<fh-1;j++)for(let i=1;i<fw-1;i++){const id=j*fw+i;p[id]=(dv[id]+p[id-1]+p[id+1]+p[id-fw]+p[id+fw])*.25;}
  for(let j=1;j<fh-1;j++)for(let i=1;i<fw-1;i++){const id=j*fw+i;u[id]-=.5*(p[id+1]-p[id-1]);v[id]-=.5*(p[id+fw]-p[id-fw]);}
  for(let i=0;i<fw;i++){u[i]=v[i]=u[(fh-1)*fw+i]=v[(fh-1)*fw+i]=0;}for(let j=0;j<fh;j++){u[j*fw]=v[j*fw]=u[j*fw+fw-1]=v[j*fw+fw-1]=0;}};
// flow velocity at a screen point, px/s
Water.prototype.flow=function(x,y,out){out=out||{u:0,v:0};const F=this.F,fw=this.fw,fh=this.fh;if(!fw){out.u=out.v=0;return out;}
  let gx=cl(x/F+1,0,fw-1.001),gy=cl(y/F+1,0,fh-1.001);const x0=gx|0,y0=gy|0,sx=gx-x0,sy=gy-y0,i=y0*fw+x0;
  out.u=(this.u[i]*(1-sx)+this.u[i+1]*sx)*(1-sy)+(this.u[i+fw]*(1-sx)+this.u[i+fw+1]*sx)*sy;
  out.v=(this.v[i]*(1-sx)+this.v[i+1]*sx)*(1-sy)+(this.v[i+fw]*(1-sx)+this.v[i+fw+1]*sx)*sy;return out;};
Water.prototype.energy=function(){let e=0;const a=this.a;for(let i=0;i<a.length;i+=7)e+=a[i]*a[i];return e;};
Water.prototype.pack=function(f){const a=this.a;if(f){const t=this.texF||(this.texF=new Float32Array(a.length));for(let i=0;i<a.length;i++)t[i]=a[i]*(14/255)+.5;return t;}
  const t=this.tex;for(let i=0;i<a.length;i++){const v=a[i]*14+128;t[i]=v<0?0:v>255?255:v;}return t;};

/* ---------- the view: scene canvas -> refracted through the surface ---------- */
const VS="attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const FS=["#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif",
"uniform sampler2D scene,hmap;uniform vec2 res,htex,hscale;uniform float refr,lit,time,caus,scroll;",
"float H(vec2 uv){return texture2D(hmap,uv).r;}",
// pool-floor caustics: an iterated, tileable interference pattern (after joltz0r's well-known shader)
"float caustic(vec2 uv,float t){vec2 p=mod(uv*6.28318,6.28318)-250.;vec2 i=p;float c=1.;",
" for(int n=0;n<4;n++){float tt=t*(1.-(3.5/float(n+1)));i=p+vec2(cos(tt-i.x)+sin(tt+i.y),sin(tt-i.y)+cos(tt+i.x));",
"  c+=1./length(vec2(p.x/(sin(i.x+tt)/.005),p.y/(cos(i.y+tt)/.005)));}",
" c/=4.;c=1.17-pow(c,1.4);return pow(abs(c),8.);}",
"void main(){vec2 uv=vec2(gl_FragCoord.x/res.x,1.-gl_FragCoord.y/res.y);vec2 hu=uv*hscale+htex;",
" float c=H(hu),l=H(hu-vec2(htex.x,0.)),r=H(hu+vec2(htex.x,0.)),u=H(hu-vec2(0.,htex.y)),d=H(hu+vec2(0.,htex.y));",
" vec2 g=vec2(r-l,d-u);float lap=l+r+u+d-4.*c;",
" vec2 q=vec2(uv.x*res.x/res.y,uv.y);",
// looking through moving water: the whole view sways a little
" vec2 wob=vec2(sin(q.y*11.+time*1.3)+sin(q.x*7.-time*.8),cos(q.x*9.+time*1.1)+cos(q.y*6.+time*.7))*.0005;",
" vec2 off=g*refr+wob;",
" vec3 col=vec3(texture2D(scene,uv+off*1.03).r,texture2D(scene,uv+off).g,texture2D(scene,uv+off*.97).b);",
" vec2 cp=vec2(q.x,q.y+scroll)*.62+g*2.2;",
" float k=caustic(cp,time*.42+23.)*.7+caustic(cp*1.37+.31,time*.33+11.)*.45;",
" k=min(k,1.6);col=col*(1.-caus*.32)+col*k*caus*.95+vec3(.82,1.,1.)*k*caus*.22;",
" vec3 n=normalize(vec3(-g*10.,1.));float s=pow(max(0.,dot(n,normalize(vec3(-.35,-.55,.76)))),40.);",
" col+=vec3(.92,1.,1.)*(max(0.,-lap)*4.5+s*.7)*lit;col*=1.-max(0.,lap)*1.4*lit;",
" gl_FragColor=vec4(col,1.);}"].join("\n");
function WaterView(canvas){this.c=canvas;this.ok=false;this.dpr=1;
  canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();this.ok=false;this.lost=true;});
  canvas.addEventListener("webglcontextrestored",()=>{this.lost=false;this.init();if(this.ok&&this.W)this.size(this.W,this.H,this.dpr);});
  this.init();}
WaterView.prototype.init=function(){const canvas=this.c,o={alpha:false,antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:false,powerPreference:"high-performance"};
  // WebGL2 stores the height as a filterable float; WebGL1 falls back to 8 bits, which shows faint contours
  let gl=this.gl||canvas.getContext("webgl2",o);this.v2=typeof WebGL2RenderingContext!=="undefined"&&gl instanceof WebGL2RenderingContext;if(!gl)gl=canvas.getContext("webgl",o);this.gl=gl;
  if(!gl){this.ok=false;return;}
  // a machine with no GPU renders this in software, which costs far more than the effect is worth
  const dbg=gl.getExtension("WEBGL_debug_renderer_info"),name=dbg?String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)):"";
  if(/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)){this.ok=false;this.soft=true;return;}
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o;};
  const pr=this.pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);
  if(!gl.getProgramParameter(pr,gl.LINK_STATUS)){this.ok=false;return;}gl.useProgram(pr);
  const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const loc=gl.getAttribLocation(pr,"p");gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  const mk=()=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;};
  this.ts=mk();this.th=mk();gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  this.U={};["scene","hmap","res","htex","hscale","refr","lit","time","caus","scroll"].forEach(n=>this.U[n]=gl.getUniformLocation(pr,n));
  gl.uniform1i(this.U.scene,0);gl.uniform1i(this.U.hmap,1);this.ok=true;this.hw=0;this.hh=0;};
WaterView.prototype.size=function(W,H,dpr){this.W=W;this.H=H;this.dpr=dpr;if(!this.ok)return;this.c.width=Math.round(W*dpr);this.c.height=Math.round(H*dpr);this.c.style.width=W+"px";this.c.style.height=H+"px";this.gl.viewport(0,0,this.c.width,this.c.height);};
WaterView.prototype.draw=function(scene,water,lit,time,caus,scroll){const gl=this.gl,U=this.U;
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.ts);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,scene);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.th);
  const fresh=this.hw!==water.gw||this.hh!==water.gh;this.hw=water.gw;this.hh=water.gh;
  if(this.v2){if(fresh)gl.texImage2D(gl.TEXTURE_2D,0,gl.R16F,water.gw,water.gh,0,gl.RED,gl.FLOAT,water.pack(true));else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,water.gw,water.gh,gl.RED,gl.FLOAT,water.pack(true));}
  else if(fresh)gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,water.gw,water.gh,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,water.pack());
  else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,water.gw,water.gh,gl.LUMINANCE,gl.UNSIGNED_BYTE,water.pack());
  // the grid has a one-cell border; map the screen onto its inner part
  gl.uniform2f(U.res,this.c.width,this.c.height);gl.uniform2f(U.htex,1/water.gw,1/water.gh);
  gl.uniform2f(U.hscale,(water.W/water.c)/water.gw,(water.H/water.c)/water.gh);
  gl.uniform1f(U.refr,.17);gl.uniform1f(U.lit,lit);gl.uniform1f(U.time,time);gl.uniform1f(U.caus,caus);gl.uniform1f(U.scroll,scroll);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);};
window.Water=Water;window.WaterView=WaterView;
})();
