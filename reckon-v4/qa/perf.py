# python3 qa/perf.py W H : frame-time p50/p95 per section while the page sits still in each section
import sys,json
from playwright.sync_api import sync_playwright
W,H=int(sys.argv[1]),int(sys.argv[2])
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]);pg=b.new_page(viewport={"width":W,"height":H})
    pg.goto("http://localhost:8795/index.html");pg.wait_for_timeout(1500)
    for sel,f in [("#top",0),("#why",.3),("#story",.5),("#demo",0),("#grow",.5),("#how",0),("#foot",0)]:
        pg.evaluate("(()=>{const e=document.querySelector('%s');scrollTo(0,e.getBoundingClientRect().top+scrollY+Math.max(0,e.offsetHeight-innerHeight)*%f)})()"%(sel,f));pg.wait_for_timeout(800)
        d=pg.evaluate("new Promise(r=>{const a=[];let l=performance.now();function f(n){a.push(n-l);l=n;if(a.length<120)requestAnimationFrame(f);else r(a)}requestAnimationFrame(f)})")
        d=sorted(d[2:]);print(sel,round(d[len(d)//2],1),round(d[int(len(d)*.95)],1),round(max(d),1))
    b.close()
