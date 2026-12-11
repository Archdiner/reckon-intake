/* app.js — Reckon v4. The story, the puffer's jobs (REASONS), the demo, and every small interaction. */
(function(){
"use strict";
const $=(s,r)=>(r||document).querySelector(s),$$=(s,r)=>[].slice.call((r||document).querySelectorAll(s));
const cl=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,sm=(a,b,v)=>{const t=cl((v-a)/(b-a),0,1);return t*t*(3-2*t);},TAU=Math.PI*2;
const mq=window.matchMedia("(prefers-reduced-motion: reduce)");let reduce=mq.matches;mq.addEventListener&&mq.addEventListener("change",e=>{reduce=e.matches;});
const worldC=$("#world"),fxC=$("#fx"),fx=fxC.getContext("2d"),world=new World(worldC),P=new Puffer({x:innerWidth*.7,y:innerHeight*.5,r:100});
const water=new Water(),view=new WaterView($("#water"));world.water=water;
if(view.ok)document.documentElement.classList.add("gl");
const fl={u:0,v:0};
const secs=$$("[data-sec]").map(el=>({el,id:el.dataset.sec,spot:$(".spot",el),label:el.dataset.label}));
const S={};secs.forEach(s=>S[s.id]=s);
let W=0,H=0,mobile=false,docH=1,dpr=1,T=0,sy=0,lastSy=0;
const pointer={x:-999,y:-999,vx:0,vy:0,t:-9,on:false,lx:0,ly:0,lt:0,down:false,seen:false};

/* ---------- decisions in the story (PR #142) ---------- */
const STORY=[
  {t:"Retry Redis 3× with backoff",m:"Retry 3×",heavy:true,slot:[-1.25,-1.9],ms:[-1.7,-2.05]},
  {t:"Limit per IP, not per account",m:"Per IP",heavy:true,slot:[1.2,-1.9],ms:[0,-2.75]},
  {t:"5 attempts per 15 minutes",m:"5 per 15 min",heavy:true,slot:[1.25,1.9],ms:[1.7,-2.05]},
  {t:"Reply 429 with Retry-After",m:"429 reply",heavy:true,slot:[-1.25,1.9],ms:[-1.7,2.05]},
  {t:"Redis client in config",m:"config",heavy:false,slot:[2.35,-.25],ms:[0,2.75]},
  {t:"README note",m:"README",heavy:false,slot:[-2.35,.15],ms:[1.7,2.05]}];
const CRIT=[
  {k:"mech",t:"how it counts",m:"how it counts",slot:[-1.3,-2.02],ms:[-1.3,-2.2],re:t=>/(window|count|counter|attempt|track|tally|bucket)/.test(t)&&/(redis|cache|store|stored|memory|kept|keeps)/.test(t)},
  {k:"key",t:"what it’s keyed on",m:"keyed on",slot:[1.3,-2.02],ms:[1.3,-2.2],re:t=>/\bips?\b|ip address|per[- ]ip|per address/.test(t)},
  {k:"effect",t:"what a blocked login gets",m:"blocked login",slot:[1.3,2.02],ms:[1.3,2.34],re:t=>/(429|retry-after|retry after|block|reject|deny|denied|lock|refuse|too many|throttl)/.test(t)},
  {k:"why",t:"why it matters",m:"why",slot:[-1.3,2.02],ms:[-1.3,2.34],re:t=>/(brute|credential|stuffing|guess|bot|attack|abuse|hammer|spray|so that|so a |prevent|protect)/.test(t)}];
function mkPill(parent,o){const el=document.createElement("span");el.className="pill murk";el.innerHTML="<i></i><b></b>";$("b",el).style.fontWeight="500";parent.appendChild(el);o.el=el;o.state="murk";o.hover=false;o.x=0;o.y=0;
  el.addEventListener("pointerenter",()=>{o.hover=true;focusPill=o;});el.addEventListener("pointerleave",()=>{o.hover=false;if(focusPill===o)focusPill=null;});return el;}
let focusPill=null;
STORY.forEach(o=>{mkPill(S.story.spot,o);o.was="murk";o.k=STORY.filter(s=>s.heavy).indexOf(o);});
CRIT.forEach(o=>{mkPill(S.demo.spot,o);o.ok=false;o.miss=false;o.was="murk";});
function setPillText(){STORY.forEach(o=>{$("b",o.el).textContent=mobile?o.m:o.t;});CRIT.forEach(o=>{$("b",o.el).textContent=mobile?o.m:o.t;});}
// a pill sits at a slot measured in puffer radii from the spot centre; labels point away from the puffer
// decisions gather around the puffer itself (so they never sit under it) and fade when it is elsewhere
function placePill(o,spot,r,dx,dy,op){const sw=spot.clientWidth,sh=spot.clientHeight,s=mobile?o.ms:o.slot,left=s[0]<0,sr=spot.getBoundingClientRect();
  o.el.classList.toggle("l",left&&!mobile);const w=o.el.offsetWidth,h=o.el.offsetHeight;
  const cx=P.p.x-sr.left,cy=P.p.y-sr.top,near=1-sm(r*.3,r*1.1,Math.hypot(cx-sw/2,cy-sh/2))*(P.scale.x>.5?1:0);op=(op==null?1:+op)*near*cl(P.scale.x*1.5-.3,0,1);
  let x=cx+s[0]*r+(dx||0),y=cy+s[1]*r+(dy||0);x=mobile?x-w/2:left?x-w+h/2:x-h/2;y-=h/2;
  if(mobile){x=cl(x,0,sw-w);y=cl(y,0,sh-h);}
  o.x=x;o.y=y;o.el.style.transform="translate3d("+x.toFixed(1)+"px,"+y.toFixed(1)+"px,0)";o.el.style.opacity=op.toFixed(3);o.el.style.pointerEvents=op>.5?"auto":"none";}
function setState(o,st){if(o.state===st)return;o.el.classList.remove(o.state);o.el.classList.add(st);o.state=st;}
const flagAt=k=>1.12+k*.2,clearAt=k=>2.1+k*.17;

/* ---------- bubbles: progress and breath ---------- */
const bubbles=[];
function blow(x,y,n,spread,big){if(reduce)return;for(let i=0;i<n;i++){const a=Math.random()*TAU,s=Math.random()*(spread||20);
  bubbles.push({x:x+Math.cos(a)*s,y:y+Math.sin(a)*s*.6,vx:(Math.random()-.5)*30,vy:-(30+Math.random()*50),r:(big?3:1.6)+Math.random()*(big?6:3.5),t:0,life:1.6+Math.random()*1.6,ph:Math.random()*TAU});}}
function burst(x,y,R){if(reduce)return;for(let i=0;i<28;i++){const a=i/28*TAU;bubbles.push({x:x+Math.cos(a)*R,y:y+Math.sin(a)*R,vx:Math.cos(a)*90,vy:Math.sin(a)*70-40,r:2+Math.random()*5,t:0,life:1.4+Math.random(),ph:Math.random()*TAU});}world.ripple(x,y,2.2);}

/* ---------- demo grading (in the browser, keyword checks) ---------- */
const ta=$("#answer"),verdict=$("#verdict"),box=$(".box");
const DEMO={mood:"idle",passT:-9,typedT:-9,result:null};
function grade(text,final){const t=" "+text.toLowerCase()+" ",shown=[],miss=[];
  CRIT.forEach(c=>{const was=c.ok;c.ok=c.re(t);c.miss=final&&!c.ok;(c.ok?shown:miss).push(c);if(c.ok&&!was)gotCrit(c);});
  const words=text.trim().split(/\s+/).filter(Boolean).length;
  const res=words<6||shown.length<=1?"vague":(shown.length>=3&&CRIT[0].ok&&CRIT[3].ok)?"pass":"partial";
  if(final){DEMO.result=res;verdict.className="verdict t3 "+(res==="pass"?"pass":"fail");
    verdict.textContent=res==="pass"?"That works. You explained how it works and why, so this would merge."
      :res==="partial"?"Close. You still need "+miss.map(c=>c.t).join(" and ")+"."
      :"That just restates the title. Say how it works, and why it’s needed.";
    DEMO.mood=res;
    if(res==="pass"){DEMO.passT=T;const c=centerOf(S.demo.spot);P.happy=1.8;spinT=T;setTimeout(()=>burst(P.p.x,P.p.y,P.R()*1.1),260);}
    else{box.classList.remove("shake");void box.offsetWidth;box.classList.add("shake");P.boop();}}
  return res;}
// a covered idea travels from your answer to its dot as a bubble
function gotCrit(c){if(reduce)return;const a=ta.getBoundingClientRect(),b=c.el.getBoundingClientRect();
  for(let i=0;i<5;i++)setTimeout(()=>{bubbles.push({x:a.right-30,y:a.top+30+Math.random()*30,tx:b.left+b.width/2,ty:b.top+b.height/2,r:2+Math.random()*2.5,t:0,life:.9,ph:Math.random()*TAU,fly:true,vx:0,vy:0});},i*50);}
let keyN=0;ta.addEventListener("input",()=>{if(++keyN%4===0){const r=ta.getBoundingClientRect();blow(r.left+30+Math.random()*(r.width-60),r.top+8,1,6);}DEMO.mood="typing";DEMO.typedT=T;DEMO.result=null;verdict.textContent="";CRIT.forEach(c=>c.miss=false);grade(ta.value,false);});
$("#check").addEventListener("click",()=>grade(ta.value,true));
let typer=0;
function typeIn(s){clearInterval(typer);if(reduce){ta.value=s;grade(s,false);grade(s,true);return;}ta.value="";DEMO.mood="typing";DEMO.result=null;verdict.textContent="";CRIT.forEach(c=>{c.ok=false;c.miss=false;});let i=0;
  typer=setInterval(()=>{i+=2;ta.value=s.slice(0,i);DEMO.typedT=T;if(i%8===0){const r=ta.getBoundingClientRect();blow(r.left+30+Math.random()*(r.width-60),r.top+8,1,6);}grade(ta.value,false);if(i>=s.length){clearInterval(typer);setTimeout(()=>grade(s,true),350);}},20);}
$("#tryVague").addEventListener("click",()=>typeIn("Adds rate limiting to make login more secure."));
$("#tryGood").addEventListener("click",()=>typeIn("It counts login attempts per IP in a Redis sliding window. After 5 in 15 minutes it replies 429 with Retry-After, so a bot with stolen credentials can’t brute-force logins."));

/* ---------- growth (example data) ---------- */
const GW={e:[4,7,10,14,18,22,25,29],a:[8,9,9,10,9,8,7,6],o:[10,9,8,7,6,5,4,3]};
const weekEl=$("#week"),readout=$("#readout");let weekTouched=false,week=1,dots=[];
for(let i=0;i<40;i++)dots.push({c:[151,152,124],a:0,x:0,y:0,on:false});
function setReadout(w){const i=w-1;readout.innerHTML="<b>Week "+w+".</b> <i class=k1></i>"+GW.e[i]+" decisions you can explain, <i class=k2></i>"+GW.a[i]+" you accepted without a word, <i class=k3></i>"+GW.o[i]+" you never looked at.";weekEl.style.setProperty("--fill",((w-1)/7*100)+"%");}
weekEl.addEventListener("input",()=>{weekTouched=true;week=+weekEl.value;setReadout(week);P.boop();});
setReadout(1);

/* ---------- reveals ---------- */
$$(".hero .copy>*").forEach((e,i)=>e.style.setProperty("--i",i));
const rvEls=$$(".gh .copy>*,.gh .cmt,.why .copy>h2,.why .coda,.why .key,.demo .copy>*,.grow .copy>*,.how-after>*,.foot .copy>*");
rvEls.forEach((e,i)=>{e.classList.add("rv");e.style.setProperty("--i",0);});
const rio=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("in");rio.unobserve(e.target);}}),{threshold:.2,rootMargin:"0px 0px -8% 0px"});
rvEls.forEach(e=>rio.observe(e));
// hovering a stat stirs the silt beside it, and the puffer looks over
let hoverStat=null;$$(".stat").forEach(s=>{s.addEventListener("pointerenter",()=>{hoverStat=s;const r=s.getBoundingClientRect();world.ripple(r.left+r.width/2,r.top+r.height/2,.8);});s.addEventListener("pointerleave",()=>{if(hoverStat===s)hoverStat=null;});});
/* ---------- stats reveal ---------- */
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("in");const r=e.target.getBoundingClientRect();world.ripple(r.left+60,r.top+30,.7);}}),{threshold:.55});
$$(".stat").forEach(s=>io.observe(s));
// how it works: scroll through the pinned stage; the pull request moves one step at a time. Click a step to jump to it.
const how={el:$(".how"),track:$(".how-track"),lis:$$(".steps li"),k:-1,p:0};
how.lis.forEach((li,k)=>li.addEventListener("click",()=>{const t=how.track,y=t.getBoundingClientRect().top+scrollY+(k+.5)/5*(t.offsetHeight-H);window.scrollTo({top:y,behavior:reduce?"auto":"smooth"});}));
function howTick(){const r=how.track.getBoundingClientRect();how.p=cl(-r.top/Math.max(1,r.height-H),0,1);const k=Math.min(4,Math.floor(how.p*5));
  how.el.style.setProperty("--p",(k/4).toFixed(3));
  if(k===how.k)return;const up=k>how.k;how.k=k;
  how.lis.forEach((li,i)=>{li.classList.toggle("on",i===k);li.classList.toggle("done",i<k);});
  for(let i=1;i<5;i++)how.el.classList.toggle("on"+i,k>=i);
  const part=$(k===0?".hw-card header":k===1?".hw-f.h":k===2?".hw-cmt":k===3?".hw-reply":".hw-merge");
  if(r.top<H&&r.bottom>0){const b=part.getBoundingClientRect();world.ripple(b.left+b.width/2,b.top+b.height/2,.6);if(k===4&&up&&job==="how"){P.happy=1.4;setTimeout(()=>burst(P.p.x,P.p.y,P.R()*1.05),200);}}}
function howPart(){return $(how.k<=0?".hw-card header":how.k===1?".hw-f.h":how.k===2?".hw-cmt":how.k===3?".hw-reply":".hw-merge");}

/* ---------- depth gauge ---------- */
const gTicks=$("#gTicks"),gFill=$("#gFill"),gDepth=$("#gDepth"),gauge=$("#gauge");
secs.forEach(s=>{const li=document.createElement("li");li.innerHTML="<span>"+s.label+"</span>";gTicks.appendChild(li);s.tick=li;});

/* ---------- buttons: tactile, with a ripple and bubbles ---------- */
$$(".btn,.chip").forEach(b=>{
  b.addEventListener("pointerdown",e=>{b.classList.add("press");if(b.classList.contains("btn")&&!reduce){const r=b.getBoundingClientRect(),s=document.createElement("i"),d=Math.max(r.width,r.height)*2.2;s.className="rip";s.style.width=s.style.height=d+"px";s.style.left=(e.clientX-r.left-d/2)+"px";s.style.top=(e.clientY-r.top-d/2)+"px";b.appendChild(s);setTimeout(()=>s.remove(),700);}
    const r=b.getBoundingClientRect();blow(e.clientX,r.top,5,14);});
  ["pointerup","pointerleave","pointercancel"].forEach(ev=>b.addEventListener(ev,()=>b.classList.remove("press")));
  b.addEventListener("pointermove",e=>{if(reduce||mobile||!b.classList.contains("btn"))return;const r=b.getBoundingClientRect(),dx=(e.clientX-r.left-r.width/2)/r.width,dy=(e.clientY-r.top-r.height/2)/r.height;b.style.transform="translate("+(dx*6).toFixed(1)+"px,"+(dy*5).toFixed(1)+"px)";});
  b.addEventListener("pointerleave",()=>{b.style.transform="";});
  b.addEventListener("pointerenter",()=>{hoverBtn=b;});b.addEventListener("pointerleave",()=>{if(hoverBtn===b)hoverBtn=null;});});
let hoverBtn=null;

/* ---------- pointer: ripples and stirred silt; tap the puffer ---------- */
addEventListener("pointermove",e=>{const now=performance.now()/1000,dt=Math.max(.008,now-pointer.lt);pointer.vx=lerp(pointer.vx,(e.clientX-pointer.x)/dt,.35);pointer.vy=lerp(pointer.vy,(e.clientY-pointer.y)/dt,.35);
  if(pointer.seen&&!reduce)water.drag(pointer.x,pointer.y,e.clientX,e.clientY,pointer.vx,pointer.vy,(pointer.down?1.8:1)*(e.pointerType==="touch"?1.3:1));
  pointer.seen=true;pointer.x=e.clientX;pointer.y=e.clientY;pointer.lt=now;pointer.t=T;pointer.on=e.pointerType!=="touch";
  world.pointer.x=pointer.x;world.pointer.y=pointer.y;world.pointer.vx=pointer.vx;world.pointer.vy=pointer.vy;world.pointer.on=pointer.on&&!reduce;
  document.body.classList.toggle("over-puffer",P.hit(pointer.x,pointer.y));},{passive:true});
pointer.lr=0;
addEventListener("pointerup",()=>{pointer.down=false;});addEventListener("pointercancel",()=>{pointer.down=false;});
addEventListener("pointerdown",e=>{pointer.down=true;pointer.seen=true;pointer.x=e.clientX;pointer.y=e.clientY;if(reduce)return;world.ripple(e.clientX,e.clientY,1);blow(e.clientX,e.clientY,2+(Math.random()*3|0),8);
  if(P.hit(e.clientX,e.clientY)){P.boop(e.clientX,e.clientY);blow(P.p.x,P.p.y-P.R()*.4,4,P.R()*.3,false);boopT=T;if(job==="foot")wakeT=T;}});
let boopT=-9,wakeT=-9,spinT=-9;

/* ---------- layout ---------- */
let stops=[];
function size(){W=document.documentElement.clientWidth;H=innerHeight;mobile=W<=760;dpr=Math.min(2,devicePixelRatio||1);
  fxC.width=Math.round(W*dpr);fxC.height=Math.round(H*dpr);fxC.style.width=W+"px";fxC.style.height=H+"px";
  docH=document.documentElement.scrollHeight;const top=id=>S[id].el.offsetTop,ht=id=>S[id].el.offsetHeight;
  // the water by depth: surface light -> shallows -> silt -> deep decisions -> clearing -> clear water -> seabed
  stops=[[0,"#E4F8FA"],[H*.9,"#CDEFF3"],[top("why")+ht("why")*.55,"#9FD9E1"],[top("why")+ht("why")-H*.15,"#5FAFBC"],[top("story")+H*.6,"#2A6F7C"],[top("story")+ht("story")*.5,"#29606A"],
    [top("story")+ht("story")-H*.3,"#175F70"],[top("demo")+ht("demo")*.5,"#104F60"],[top("grow")+H*.5,"#0F5869"],[top("how")+ht("how")*.4,"#0C4C5C"],[top("foot")+H*.3,"#093D4A"],[docH,"#062C35"]];
  world.size(W,H,docH,stops);water.size(W,H,mobile);view.size(W,H,Math.min(1.25,dpr));setPillText();}
addEventListener("resize",()=>{size();});
size();if(document.fonts&&document.fonts.ready)document.fonts.ready.then(size);setTimeout(size,600);

function centerOf(el){const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,r};}
function baseR(){return mobile?Math.min(78,W*.18):cl(118*Math.min(W/1440,H/860),78,132);}
function storyP(){const e=S.story.el,r=e.getBoundingClientRect();return cl(-r.top/Math.max(1,e.offsetHeight-H),0,1)*3;}
function growP(){const e=S.grow.el,r=e.getBoundingClientRect();return cl(-r.top/Math.max(1,e.offsetHeight-H),0,1);}

/* ============ REASONS: the puffer's job in each part of the story ============
   hero   rest just under the surface, watching you. Tap it: it puffs (boop) and blows bubbles.
   why    descends with you; looks at the stat you are reading; grows a little uneasy as silt thickens.
   story  meets each heavy decision as Reckon flags it and puffs up (coral spines); deflates one step per
          explained decision; glows bright teal and does a happy spin when the last one clears.
   demo   watches the decision you are answering; leans toward your text while you type; puffs on a vague
          answer; deflates, glows and celebrates when you are understood.
   grow   its puff and glow show the week: coral share = how puffed, explained share = how bright.
   how    relaxed in clear water; looks at the line you hover.
   foot   asleep on the seabed: the water is clear. Tap to wake it.            */
let job="hero",story={p:0,beat:-1,last:null,done:false},prevSec=null;
function goal(id){const g={puff:0,alarm:0,glow:0,sleep:0,lean:0,look:null};const near=T-pointer.t<2.5&&pointer.on;
  if(near)g.look={x:pointer.x,y:pointer.y};
  if(hoverBtn){const r=hoverBtn.getBoundingClientRect();g.look={x:r.left+r.width/2,y:r.top+r.height/2};}
  if(focusPill)g.look={x:focusPill.el.getBoundingClientRect().left+focusPill.el.offsetWidth/2,y:focusPill.el.getBoundingClientRect().top+10};
  if(id==="why"){const st=$$(".stat.in");let best=null,bd=1e9;st.forEach(s=>{const r=s.getBoundingClientRect(),d=Math.abs(r.top+r.height/2-H*.5);if(d<bd){bd=d;best=r;}});
    if(best&&!near)g.look={x:best.left+best.width/2,y:best.top+best.height*.4};if(hoverStat){const r=hoverStat.getBoundingClientRect();g.look={x:r.left+r.width/2,y:r.top+r.height*.4};}const m=world.murk;g.puff=.12*m;g.alarm=.4*m;}
  if(id==="story"){const p=story.p,coral=STORY.filter(o=>o.state==="coral").length,teal=STORY.filter(o=>o.state==="teal").length;
    g.puff=coral/4*1.05;g.alarm=coral?1:0;g.glow=story.done?1:teal/4*.5;
    if(story.last&&T-story.lastT<1.6&&!focusPill)g.look={x:story.last.el.getBoundingClientRect().left+story.last.el.offsetWidth/2,y:story.last.el.getBoundingClientRect().top+10};
    if(focusPill&&focusPill.state==="coral"){g.puff+=.15;g.alarm=1;}}
  if(id==="demo"){const cov=CRIT.filter(c=>c.ok).length,typing=T-DEMO.typedT<1.2;
    if(DEMO.result==="pass"){g.glow=1;g.puff=0;}else if(DEMO.result==="vague"){g.puff=1;g.alarm=1;}else if(DEMO.result==="partial"){g.puff=.55;g.alarm=1;}
    else{g.puff=.3*(1-cov/4);g.alarm=cov<4?.5:0;g.glow=cov/4*.6;}
    if(typing||document.activeElement===ta){const r=ta.getBoundingClientRect(),len=Math.min(1,(ta.value.length%60)/60);g.look={x:r.left+40+len*(r.width-80),y:r.top+30+Math.min(r.height-40,Math.floor(ta.value.length/60)*24)};g.lean=mobile?0:-.13;}
    if(focusPill&&focusPill.miss)g.alarm=1;}
  if(id==="grow"){const i=week-1,n=GW.e[i]+GW.a[i]+GW.o[i];g.puff=GW.a[i]/n*1.6;g.alarm=GW.a[i]/n*2;g.glow=GW.e[i]/n;}
  if(id==="gh"){g.glow=.5;const c=$$(".gh .cmt").find(d=>d.matches(":hover"))||$(".gh .checks");if(c&&!near){const r=c.getBoundingClientRect();g.look={x:r.right,y:r.top+r.height/2};}}
  if(id==="how"){const k=how.k;g.glow=k>=4?1:.3;if(k===2){g.puff=.45;g.alarm=.8;}if(k===3)g.puff=.15;if(!near){const r=howPart().getBoundingClientRect();g.look={x:r.right-30,y:r.top+r.height/2};}}
  if(id==="foot"){g.glow=.25;g.sleep=T-wakeT<4.5?0:1;if(g.sleep)g.look={x:P.p.x+(P.yaw.x>0?60:-60),y:P.p.y+40};}
  return g;}

/* ---------- where it is: desktop = its lane, blended across section boundaries; mobile = dives between spots ---------- */
let mob={i:-1,out:0,snap:true};
function target(){const vc=H*.5;let ai=0;secs.forEach((s,i)=>{const r=s.el.getBoundingClientRect();if(r.top<=vc&&r.bottom>vc)ai=i;});
  if(window.scrollY+H>=docH-4)ai=secs.length-1;
  const sp=secs.map(s=>{const c=centerOf(s.spot);return {x:c.x,y:c.y,r:baseR()*(+s.spot.dataset.r||1)*(mobile?Math.min(1,c.r.height/260)*(s.id==="story"?.85:1):1)};});
  if(!mobile){const r=secs[ai].el.getBoundingClientRect(),D=H*.4;const a=cruise(ai,sp[ai]);let x=a.x,y=a.y,rr=sp[ai].r,o=-1,s=0;
    if(ai<secs.length-1&&r.bottom-vc<D){const t=(1-(r.bottom-vc)/D)*.5;s=t*t*(3-2*t);o=ai+1;}
    else if(ai>0&&vc-r.top<D){const t=(1-(vc-r.top)/D)*.5;s=t*t*(3-2*t);o=ai-1;}
    if(o>=0){const b=cruise(o,sp[o]),dx=b.x-x,dy=b.y-y,d=Math.hypot(dx,dy)||1,arc=Math.sin(Math.PI*s)*Math.min(160,d*.35),sg=-dy/d>=0?1:-1; // text lives on the left, so the swoop always bows right
      x=lerp(x,b.x,s)-dy/d*arc*sg;y=lerp(y,b.y,s)+dx/d*arc*sg;rr=lerp(rr,sp[o].r,s);}
    ({x,y}=clear(x,y,rr));return {id:secs[ai].id,x,y,r:rr,scale:1};}
  // mobile: the nearest visible spot; switching = a quick dive out and back in (never swims across text)
  let bi=ai,bd=1e9;sp.forEach((c,i)=>{const d=Math.abs(c.y-H*.55);if(c.y>-60&&c.y<H+60&&d<bd){bd=d;bi=i;}});
  if(mob.i<0){mob.i=bi;}
  if(bi!==mob.i&&mob.out===0)mob.out=1;
  if(mob.out===1&&P.scale.x<.06){mob.i=bi;mob.out=0;mob.snap=true;}
  const c=sp[mob.i];return {id:secs[bi].id,x:c.x,y:c.y,r:c.r,scale:mob.out?0:1};}

// never swim over text: slide sideways out of any block the body would cover
let txt=[],sv=0;const txtSel="h1,h2,.lead,.cta,.hero .muted,.coda,.key,.stat .viz,.stat figcaption,.cmt,.checks,.gh .muted,.steps li.on,.how h2,.hw-card,.chips,.how-after .cta";
function clear(x,y,r){if(!txt.length)txt=$$(txtSel);const hx=r*1.6,hy=r*1.5;
  for(const e of txt){const q=e.getBoundingClientRect(),b={left:q.left,right:q.right,width:q.width,top:q.top-Math.max(0,sv)*.2,bottom:q.bottom+Math.max(0,-sv)*.2};if(b.bottom<y-hy||b.top>y+hy||b.right<x-hx||b.left>x+hx||!b.width)continue;
    const m=[[b.right+hx-x,0],[b.left-hx-x,0],[0,b.bottom+hy-y],[0,b.top-hy-y]].filter(d=>d[1]===0||(y+d[1]>hy*.8&&y+d[1]<H-hy*.8)).sort((p,q)=>Math.abs(p[0]+p[1])-Math.abs(q[0]+q[1]))[0];x+=m[0];y+=m[1];}
  return {x:cl(x,hx*.6,W-hx*.6),y};}
/* ---------- desktop: where it swims inside a section. Scroll moves it along its path, and so does time. ---------- */
function cruise(i,c){const id=secs[i].id,ph=T*.32+sy/H*1.6,lane=secs[i].spot.parentElement.getBoundingClientRect(),A=Math.min(lane.width*.2,150);
  if(id==="hero")return {x:c.x+Math.cos(ph)*A,y:c.y+Math.sin(ph*2)*70};
  if(id==="gh")return {x:c.x+Math.cos(ph)*A*.6,y:c.y+Math.sin(ph)*90};
  if(id==="why"){let best=null,bd=1e9;$$(".stat").forEach((s,k)=>{const r=s.getBoundingClientRect(),d=Math.abs(r.top+r.height/2-H*.5);if(d<bd){bd=d;best={r,k};}});
    if(!best)return c;const right=best.k%2===0,cx=right?(best.r.right+W)/2+40:best.r.left/2-40;
    let y=cl(best.r.top+best.r.height/2,H*.32,H*.68)+Math.sin(ph*2.6)*36;const R=P.R()*1.5;
    // crossing to the other side: go over the top of the stat, not through it
    if(right?P.p.x<best.r.right+R:P.p.x>best.r.left-R){const pv=$$(".stat")[best.k-1];y=pv?(pv.getBoundingClientRect().bottom+best.r.top)/2:Math.max(R,Math.min(y,best.r.top-R));}
    return {x:cx+Math.cos(ph*1.3)*50,y};}
  if(id==="how"){const b=howPart().getBoundingClientRect();return {x:c.x+Math.sin(ph*1.2)*Math.max(0,Math.min(30,lane.width/2-P.R()*1.3)),y:cl(b.top+b.height/2,H*.25,H*.78)+Math.cos(ph*2)*22};}
  return c;}

/* ---------- frame ---------- */
let lastT=performance.now()/1000,frames=0;const fps={e:1/60,t:0};
function frame(){const now=performance.now()/1000,dt=Math.min(.05,now-lastT);lastT=now;T+=dt;frames++;
  sy=window.scrollY;const dsy=sy-lastSy;lastSy=sy;sv=lerp(sv,dsy/Math.max(dt,1e-3),.25);
  const tg=target();job=tg.id;
  // story progress drives the decisions
  story.p=storyP();const p=story.p,sr=S.story.spot,rS=P.r;
  const capK=p<.98?0:p<1.98?1:2;$$(".cap").forEach(c=>c.classList.toggle("on",+c.dataset.k===capK&&job==="story"));
  STORY.forEach((o,i)=>{const e=sm(.08+i*.1,.42+i*.1,p),sl=mobile?o.ms:o.slot,sn=Math.hypot(sl[0],sl[1]);let st="murk",dy=sl[1]/sn*(1-e)*150-(1-e)*30,dx0=sl[0]/sn*(1-e)*150,op=e; // they drift in from the open water around it
    if(!o.heavy){const sk=sm(1.05,1.45,p);dy+=sk*(mobile?40:120);op=e*(1-.55*sk);if(p>1.05)st="pass";}
    else{st=p<flagAt(o.k)?"murk":p<clearAt(o.k)?"coral":"teal";}
    if(st!==o.was){if(st==="coral"||st==="teal"){story.last=o;story.lastT=T;const r=o.el.getBoundingClientRect();if(st==="teal"){blow(r.left+r.width/2,r.top,7,12);world.ripple(r.left+r.width/2,r.top+12,.8);}else{world.ripple(r.left+r.width/2,r.top+12,.5);}}o.was=st;}
    setState(o,st);placePill(o,sr,rS,dx0+Math.sin(T*.5+i)*4,dy+Math.cos(T*.4+i*2)*3,op.toFixed(3));});
  const allTeal=STORY.every(o=>!o.heavy||o.state==="teal");
  if(allTeal&&!story.done){story.done=true;if(job==="story"){P.happy=1.6;spinT=T;burst(P.p.x,P.p.y,P.R()*1.1);}}if(!allTeal)story.done=false;
  const prs=$("#prState");prs.textContent=allTeal?"merge unlocked":"merge blocked";prs.className=allTeal?"open":"blocked";
  // demo criteria
  CRIT.forEach((c,i)=>{setState(c,c.ok?"teal":c.miss?"coral":"murk");placePill(c,S.demo.spot,P.r*1.0*(job==="demo"?1:1),Math.sin(T*.6+i*1.7)*3,Math.cos(T*.5+i)*3);});
  // growth week from scroll unless you dragged the slider
  if(!weekTouched&&job==="grow"){const w=1+Math.round(growP()*7);if(w!==week){week=w;weekEl.value=w;setReadout(w);}}
  // how murky is the water right now: silt = unexplained decisions
  let murk=0,clar=0;
  if(job==="why"){const r=S.why.el.getBoundingClientRect();murk=sm(-.2,.9,(H*.6-r.top)/r.height)*.75;}
  if(job==="story"){const heavyLeft=STORY.filter(o=>o.heavy&&o.state!=="teal").length;murk=p<1?.75+.2*sm(0,1,p):heavyLeft/4*.95;clar=story.done?1:0;}
  if(job==="demo"){murk=DEMO.result==="pass"?0:.55-CRIT.filter(c=>c.ok).length*.1;clar=DEMO.result==="pass"?1:.2;}
  if(job==="grow"){const i=week-1,n=GW.e[i]+GW.a[i]+GW.o[i];murk=(GW.a[i]+GW.o[i])/n*.8;clar=GW.e[i]/n;}
  if(job==="gh"||job==="how"||job==="foot")clar=1;
  world.update(dt,sy,murk,clar,reduce);world.draw();
  if(!reduce){water.scroll(dsy);
    // the puffer moves water too: a gentle wake behind it, and the current nudges it in return
    if(P.speed>25&&P.scale.x>.5)water.drag(P.p.x-P.p.vx*dt,P.p.y-P.p.vy*dt,P.p.x,P.p.y,P.p.vx,P.p.vy,.45);
    if(P.scale.x>.5&&Math.random()<dt*3){const s=P.yaw.x>0?-1:1;water.dent(P.p.x+s*P.R()*.95,P.p.y+P.R()*.1,10,-.25);}
    water.step(dt);}
  if(view.ok){const t0=performance.now();const dep=cl(sy/Math.max(1,docH-H),0,1);view.draw(worldC,water,1-.45*dep,reduce?0:T,(.15*Math.pow(1-dep,1.6)+.03+.04*world.clarity)*(1-.6*world.murk),sy/H*.35);
    }
  // if frames really drag, trade resolution for smoothness instead of losing the water
  fps.e=lerp(fps.e,dt,.05);if(view.ok&&!reduce&&frames>120&&fps.e>.024){if(T-fps.t>2&&view.dpr>.6){fps.t=T;view.size(W,H,view.dpr*.8);}}else fps.t=T;
  document.documentElement.classList.toggle("gl",view.ok);
  // puffer
  const g=goal(job);water.flow(P.p.x,P.p.y,fl);g.cur=reduce?null:{u:fl.u*.6,v:fl.v*.6};
  // a strong current startles it a little
  const fm=Math.hypot(fl.u,fl.v);if(fm>260&&T-boopT>1.2&&!reduce){boopT=T-.45;P.blink=.16;P.j2.v+=1.2;}
  if(T-spinT<1.1)P.spin=Math.sin(sm(0,1.1,T-spinT)*Math.PI)*0+sm(0,1.1,T-spinT)*TAU;else P.spin=0;
  P.update(reduce?1/60:dt,{x:tg.x,y:tg.y,r:tg.r,look:g.look,puff:g.puff,alarm:g.alarm,glow:g.glow,sleep:g.sleep,lean:g.lean,scale:tg.scale,snap:reduce||mob.snap,stiff:mobile?60:22,cur:g.cur,calm:job!=="story"||story.done});
  while(P.events.length){const ev=P.events.shift();if(ev.type==="bubble"&&!reduce){const m=P.mouthAt();blow(m.x,m.y,3,3,false);}}
  if(mob.snap){mob.snap=false;}
  if(reduce){P.fin=0;P.blink=0;}
  // fins push a little water: rare small bubbles from the gill when it hovers, more when it swims
  if(!reduce&&Math.random()<dt*(.35+P.speed*.004)&&P.scale.x>.5)blow(P.p.x+(P.yaw.x>0?-1:1)*P.R()*.6,P.p.y-P.R()*.2,1,4);
  if(!reduce&&P.sleep.x>.6&&Math.random()<dt*.6)blow(P.p.x+P.R()*.4,P.p.y-P.R()*.9,1,3);
  // fx layer
  fx.setTransform(dpr,0,0,dpr,0,0);fx.clearRect(0,0,W,H);
  if(job==="grow"||P.scale.x>0)drawDots(dt);
  for(let i=bubbles.length-1;i>=0;i--){const b=bubbles[i];b.t+=dt;if(b.t>b.life){bubbles.splice(i,1);continue;}
    if(b.fly){const k=sm(0,1,b.t/b.life);b.x=lerp(b.x,b.tx,k*.2);b.y=lerp(b.y,b.ty,k*.2)+Math.sin(b.t*9+b.ph)*.6;}
    else{water.flow(b.x,b.y,fl);b.vy-=dt*10;b.vx*=Math.exp(-dt*2);b.vx+=fl.u*dt*2.2;b.vy+=fl.v*dt*1.4;b.x+=(b.vx+Math.sin(b.t*4+b.ph)*12)*dt;b.y+=b.vy*dt-dsy;}
    Puffer.bubble(fx,b.x,b.y,b.r,Math.min(1,(b.life-b.t)*2)*Math.min(1,b.t*6)*.9);}
  P.draw(fx);
  howTick();
  // gauge
  const depth=cl(sy/Math.max(1,docH-H),0,1);gFill.style.height=(depth*100)+"%";gDepth.textContent=Math.round(depth*38)+" m";
  secs.forEach((s,i)=>{s.tick.style.top=(s.el.offsetTop/Math.max(1,docH-H)*100).toFixed(2)+"%";s.tick.classList.toggle("on",s.id===job);});
  const deep=!S[job].el.classList.contains("ink-dark");gauge.classList.toggle("light",deep);$("#nav").classList.toggle("deep",deep);$("#nav").classList.toggle("solid",sy>30);
  requestAnimationFrame(frame);}
// growth dots ring around the puffer
function drawDots(dt){const on=job==="grow",i=week-1,e=GW.e[i],a=GW.a[i],o=GW.o[i],n=e+a+o,R=P.R();
  for(let k=0;k<dots.length;k++){const d=dots[k],vis=on&&k<n,col=k<e?[63,198,226]:k<e+a?[238,139,120]:[151,152,124];
    d.a=lerp(d.a,vis?1:0,1-Math.exp(-dt*5));for(let j=0;j<3;j++)d.c[j]=lerp(d.c[j],col[j],1-Math.exp(-dt*6));
    if(d.a<.02)continue;const ang=-Math.PI/2+k/Math.max(n,1)*TAU+T*.05,row=k%2,rad=R*(1.75+row*.22)+P.r*.25+Math.sin(T*1.3+k)*2;
    const x=P.p.x+Math.cos(ang)*rad,y=P.p.y+Math.sin(ang)*rad*.92;fx.globalAlpha=d.a;fx.fillStyle="rgb("+(d.c[0]|0)+","+(d.c[1]|0)+","+(d.c[2]|0)+")";
    fx.beginPath();fx.arc(x,y,mobile?3.4:4.6,0,TAU);fx.fill();if(k<e){fx.globalAlpha=d.a*.25;fx.beginPath();fx.arc(x,y,9,0,TAU);fx.fill();}}fx.globalAlpha=1;}
requestAnimationFrame(frame);
window.__reckon={P,world,water,view,job:()=>job,story,DEMO,vague:()=>$("#tryVague").click(),good:()=>$("#tryGood").click(),
  nogo:()=>$$("h1,h2,.lead,.cta,.hero .muted,.coda,.key,.stat .viz,.stat figcaption,.cmt,.checks,.gh .muted,.cap.on p,.pr,.q,.box,.actions,.verdict,.fine,.weeks,.readout,.steps li.on,.how h2,.hw-card,.how-after,.foot .copy,.pill").filter(e=>!e.closest(".cap:not(.on)")&&!(e.classList.contains("pill")&&(+getComputedStyle(e).opacity<.2||e.closest(".spot").getBoundingClientRect().bottom<0))).map(e=>[e.getBoundingClientRect(),(e.className||e.tagName)+""]).filter(q=>q[0].width>0&&q[0].bottom>0&&q[0].top<H&&q[0].height>0).map(q=>[q[0].left,q[0].top,q[0].right,q[0].bottom,q[1].slice(0,20)])};
})();
