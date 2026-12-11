# python3 src/logofiles.py : renders the PNG favicons from assets/logo/reckon-puffer.svg with Chrome (crisp at 16 and 32)
from playwright.sync_api import sync_playwright
import os
V=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+"/"
svg=open(V+"assets/logo/reckon-puffer.svg").read()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    for name,size,bg in [("favicon-16.png",16,None),("favicon-32.png",32,None),("favicon-64.png",64,None),("reckon-puffer-512.png",512,None),("apple-touch-icon.png",180,"#E4F8FA")]:
        pg=b.new_page(viewport={"width":size,"height":size},device_scale_factor=1)
        inner=svg.replace("<svg ",'<svg width="%d" height="%d" '%(size*(0.86 if bg else 1),size*(0.86 if bg else 1)))
        pg.set_content('<html><body style="margin:0;display:grid;place-items:center;width:%dpx;height:%dpx;background:%s">%s</body></html>'%(size,size,bg or "transparent",inner))
        pg.screenshot(path=V+"assets/logo/"+name,omit_background=bg is None);pg.close()
    s16=open(V+"assets/logo/reckon-puffer-16.svg").read()   # hand-tuned 16 px version: eyes on whole pixels
    pg=b.new_page(viewport={"width":16,"height":16});pg.set_content('<html><body style="margin:0">%s</body></html>'%s16.replace("<svg ",'<svg width="16" height="16" '))
    pg.screenshot(path=V+"assets/logo/favicon-16.png",omit_background=True);pg.close()
    b.close()
print("ok")
