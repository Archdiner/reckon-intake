# python3 qa/qa.py W H outdir : walks the page like a visitor, screenshots each puffer job, logs text overlaps, frame times, errors
import sys,json,os
from playwright.sync_api import sync_playwright
W,H,OUT=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3];os.makedirs(OUT,exist_ok=True)
PORT=os.environ.get("PORT","8795")
MON="""(()=>{window.__qa={ov:[],dts:[],jobs:[]};let last=performance.now();
function f(now){__qa.dts.push(now-last);last=now;const R=window.__reckon,P=R.P;
 if(P.alpha.x>.3&&P.scale.x>.3){const b=P.bounds();for(const r of R.nogo()){if(b[0]<r[2]&&b[2]>r[0]&&b[1]<r[3]&&b[3]>r[1]){__qa.ov.push([Math.round(scrollY),R.job(),b.map(Math.round),r.slice(0,4).map(Math.round),r[4]]);break;}}}
 const j=R.job();if(__qa.jobs[__qa.jobs.length-1]!==j)__qa.jobs.push(j);requestAnimationFrame(f);}requestAnimationFrame(f);})()"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    pg=b.new_page(viewport={"width":W,"height":H},device_scale_factor=1,is_mobile=W<600,has_touch=W<600)
    errs=[];pg.on("pageerror",lambda e:errs.append(str(e)));pg.on("console",lambda m:errs.append(m.text) if m.type=="error" else None)
    pg.goto("http://localhost:%s/index.html"%PORT);pg.wait_for_timeout(2200);pg.evaluate(MON)
    n=[0]
    def shot(name):n[0]+=1;pg.screenshot(path="%s/%02d-%s.png"%(OUT,n[0],name))
    def top(sel):return pg.evaluate("document.querySelector('%s').getBoundingClientRect().top+scrollY"%sel)
    def hgt(sel):return pg.evaluate("document.querySelector('%s').offsetHeight"%sel)
    def glide(to,ms=1600):
        y0=pg.evaluate("scrollY");k=max(1,ms//33)
        for i in range(1,k+1):
            e=i/k;e=e*e*(3-2*e);pg.evaluate("scrollTo(0,%d)"%(y0+(to-y0)*e));pg.wait_for_timeout(33)
    shot("hero")
    if W>=600:
        t=pg.evaluate("[__reckon.P.p.x,__reckon.P.p.y]");pg.mouse.move(t[0]-260,t[1]-120,steps=12);pg.wait_for_timeout(600);shot("hero-look")
        pg.mouse.click(t[0],t[1]);pg.wait_for_timeout(180);shot("hero-boop");pg.mouse.move(W-30,H-30)
    glide(top("#why")+H*0.1,1800);pg.wait_for_timeout(1400);shot("why")
    glide(top("#why")+hgt("#why")-H*0.9,1600);pg.wait_for_timeout(1200);shot("why-silt")
    st=top("#story");sh=hgt("#story")
    for k,f in enumerate([0.12,0.42,0.62,0.8,0.99]):
        glide(st+(sh-H)*f,1600);pg.wait_for_timeout(1500);shot("story-%d"%k)
    glide(top("#demo")+(0 if W<600 else H*0.05),1800);pg.wait_for_timeout(1500);shot("demo")
    if W<600: glide(top("#answer")-H*0.45,800);pg.wait_for_timeout(600)
    pg.evaluate("__reckon.vague()");pg.wait_for_timeout(600);shot("demo-typing");pg.wait_for_timeout(1500);shot("demo-vague")
    pg.evaluate("__reckon.good()");pg.wait_for_timeout(2600);shot("demo-good-a");pg.wait_for_timeout(500);shot("demo-good-b");pg.wait_for_timeout(1500)
    gt=top("#grow");gh=hgt("#grow")
    glide(gt+max(0,(gh-H))*0.2,1800);pg.wait_for_timeout(1500);shot("grow-early")
    glide(gt+max(0,(gh-H))*0.95,1800);pg.wait_for_timeout(1500);shot("grow-late")
    glide(top("#how"),1600);pg.wait_for_timeout(1500);shot("how")
    glide(pg.evaluate("document.documentElement.scrollHeight")-H,1600);pg.wait_for_timeout(2500);shot("foot")
    q=pg.evaluate("__qa");d=sorted(q["dts"][5:])
    print(json.dumps({"errors":errs,"frames":len(d),"p50":round(d[len(d)//2],2),"p95":round(d[int(len(d)*.95)],2),"p99":round(d[int(len(d)*.99)],2),"overlaps":len(q["ov"]),"ov":[o for i,o in enumerate(q["ov"]) if i%40==0][:14],"jobs":q["jobs"]}))
    b.close()
