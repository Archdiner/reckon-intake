# python3 src/record.py : records reckon-v4-scroll.mp4, a full walkthrough with interactions (a visible cursor is injected for the video only)
from playwright.sync_api import sync_playwright
import glob, subprocess, shutil, os
D="/tmp/v4vid"; shutil.rmtree(D,ignore_errors=True)
CUR="""(()=>{const c=document.createElement('div');c.style.cssText='position:fixed;left:0;top:0;width:18px;height:18px;margin:-2px 0 0 -2px;z-index:99;pointer-events:none;transition:transform .12s;background:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 18 18%27%3E%3Cpath d=%27M2 1l13 8-6 1.4L6 16z%27 fill=%27white%27 stroke=%27%2308333C%27 stroke-width=%271.2%27/%3E%3C/svg%3E") no-repeat';document.body.appendChild(c);
addEventListener('pointermove',e=>{c.style.left=e.clientX+'px';c.style.top=e.clientY+'px';});addEventListener('pointerdown',()=>c.style.transform='scale(.8)');addEventListener('pointerup',()=>c.style.transform='');})()"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    c=b.new_context(viewport={"width":1440,"height":900},record_video_dir=D,record_video_size={"width":1440,"height":900})
    pg=c.new_page(); pg.goto("http://localhost:8795/index.html"); pg.evaluate(CUR)
    def glide(js,ms):
        pg.evaluate("""([js,ms])=>new Promise(r=>{const y0=scrollY,y1=eval(js),t0=performance.now();function f(n){const t=Math.min(1,(n-t0)/ms),e=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;scrollTo(0,y0+(y1-y0)*e);t<1?requestAnimationFrame(f):r()}requestAnimationFrame(f)})""",[js,ms])
    def ctr(sel):
        r=pg.evaluate("(()=>{const r=document.querySelector('%s').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()"%sel);return r
    def puf(): return pg.evaluate("[__reckon.P.p.x,__reckon.P.p.y]")
    pg.mouse.move(300,700); pg.wait_for_timeout(2200)
    pg.mouse.move(700,250,steps=40); pg.wait_for_timeout(500)          # eyes follow the cursor; silt swirls
    pg.mouse.move(1350,620,steps=40); pg.wait_for_timeout(500)
    x,y=ctr(".hero .btn"); pg.mouse.move(x,y,steps=30); pg.wait_for_timeout(900)   # it looks at the button; button follows the cursor
    pg.mouse.down(); pg.wait_for_timeout(160); pg.mouse.move(x,y-60,steps=4); pg.mouse.up(); pg.wait_for_timeout(600)   # press feedback without following the link
    x,y=puf(); pg.mouse.move(x,y,steps=30); pg.wait_for_timeout(300); pg.mouse.click(x,y); pg.wait_for_timeout(1100); pg.mouse.click(x,y); pg.wait_for_timeout(1200)  # boop
    pg.mouse.move(1300,820,steps=20)
    glide("document.getElementById('why').offsetTop+innerHeight*.05",2600); pg.wait_for_timeout(1200)
    x,y=ctr(".stat:nth-child(2)"); pg.mouse.move(x-150,y,steps=30); pg.wait_for_timeout(1300)
    glide("document.getElementById('why').offsetTop+document.getElementById('why').offsetHeight-innerHeight*.95",2600); pg.wait_for_timeout(1000)
    st="document.getElementById('story')"
    for f,w in [(.08,1600),(.3,2600),(.45,2200),(.55,2200)]:
        glide(st+".offsetTop+("+st+".offsetHeight-innerHeight)*"+str(f),2400); pg.wait_for_timeout(w)
    x,y=ctr(".story .pill.coral") if pg.evaluate("!!document.querySelector('.story .pill.coral')") else (900,300); pg.mouse.move(x,y,steps=25); pg.wait_for_timeout(1500); pg.mouse.move(1380,840,steps=20)
    for f,w in [(.72,2200),(.86,2200),(.99,2800)]:
        glide(st+".offsetTop+("+st+".offsetHeight-innerHeight)*"+str(f),2400); pg.wait_for_timeout(w)
    glide("document.getElementById('demo').offsetTop+innerHeight*.04",2400); pg.wait_for_timeout(1500)
    x,y=ctr("#answer"); pg.mouse.click(x,y); pg.keyboard.type("It counts attempts per IP in Redis",delay=70); pg.wait_for_timeout(900)   # it leans in and follows the caret
    pg.keyboard.press("Control+A"); pg.keyboard.press("Backspace")
    x,y=ctr("#tryVague"); pg.mouse.move(x,y,steps=20); pg.mouse.click(x,y); pg.wait_for_timeout(3000)
    x,y=ctr("#tryGood"); pg.mouse.move(x,y,steps=20); pg.mouse.click(x,y); pg.wait_for_timeout(6000)
    pg.mouse.move(1380,840,steps=15)
    g="document.getElementById('grow')"
    glide(g+".offsetTop",2200); pg.wait_for_timeout(1200)
    glide(g+".offsetTop+("+g+".offsetHeight-innerHeight)*.5",2600); pg.wait_for_timeout(900)
    r=pg.evaluate("(()=>{const r=document.getElementById('week').getBoundingClientRect();return [r.left,r.top+r.height/2,r.width]})()")
    pg.mouse.move(r[0]+r[2]*.55,r[1],steps=20); pg.mouse.down(); pg.mouse.move(r[0]+r[2]*.98,r[1],steps=30); pg.wait_for_timeout(500); pg.mouse.move(r[0]+r[2]*.05,r[1],steps=40); pg.wait_for_timeout(400); pg.mouse.move(r[0]+r[2]*.9,r[1],steps=30); pg.mouse.up(); pg.wait_for_timeout(1200)
    glide("document.getElementById('how').offsetTop",2400); pg.wait_for_timeout(800)
    x,y=ctr(".facts div:nth-child(3)"); pg.mouse.move(x-150,y,steps=25); pg.wait_for_timeout(1400)
    glide("document.documentElement.scrollHeight",2800); pg.wait_for_timeout(2600)
    x,y=puf(); pg.mouse.move(x,y,steps=30); pg.mouse.click(x,y); pg.wait_for_timeout(3600)   # wake it; it falls asleep again
    pg.mouse.move(x-300,y+100,steps=20); pg.wait_for_timeout(2500)
    c.close(); b.close()
f=glob.glob(D+"/*.webm")[0]
out=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+"/reckon-v4-scroll.mp4"
subprocess.run(["ffmpeg","-y","-loglevel","error","-ss","0.8","-i",f,"-vf","fps=30,format=yuv420p","-c:v","libx264","-crf","22","-preset","slow","-movflags","+faststart",out],check=True)
print(subprocess.run(["ffprobe","-v","error","-show_entries","format=duration,size","-of","csv=p=0",out],capture_output=True,text=True).stdout)
