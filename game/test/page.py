# 在浏览器里实际玩一局。用法：python3 test/page.py
import json,os,http.server,threading,functools
from playwright.sync_api import sync_playwright
os.chdir(os.path.dirname(os.path.abspath(__file__))+'/..');X='../experiments/recognition/';OUT='/tmp/shots/';os.makedirs(OUT,exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
  def log_message(s,*a):pass
sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Q);threading.Thread(target=sv.serve_forever,daemon=True).start();URL='http://127.0.0.1:%d/'%sv.server_port
D=json.load(open(X+'js.json'));bad=[]
def ok(n,c,x=''):
  print('通过' if c else '失败',n,x);c or bad.append(n)
with sync_playwright() as p:
  b=p.chromium.launch()
  def page(**k):
    k.setdefault('locale','zh-CN');g=b.new_context(**k).new_page();g.er=[];g.net=[];g.on('pageerror',lambda e:g.er.append(str(e)));g.on('request',lambda r:g.net.append((r.method,r.url)));g.route('**/fonts.g*/**',lambda r:r.abort());g.goto(URL);return g
  g=page(viewport=dict(width=390,height=700),device_scale_factor=2)
  src=open(X+'real1.py').read().split('im=')[0];ns={};exec(src,ns)
  conv=lambda s:[[list(q) for q in zip(*[iter(map(int,k.split()))]*2)] for k in s.split('|')]
  print('真实画作：拿剑的小人 ->',g.evaluate('s=>recognize(s)',conv(ns['A'])),' 潦草弓兵 ->',g.evaluate('s=>recognize(s)',conv(ns['B'])))
  ex=g.evaluate('''()=>[...document.querySelectorAll('.eg>svg path')].map(p=>recognize(p.getAttribute('d').split(/(?=M)/).map(d=>{const e=document.createElementNS('http://www.w3.org/2000/svg','path');e.setAttribute('d',d);const L=e.getTotalLength(),n=Math.max(2,Math.ceil(L/2));return Array.from({length:n+1},(_,i)=>{const q=e.getPointAtLength(L*i/n);return[q.x,q.y]})})).type)''');ok('四个范例都认得出',ex==[0,1,2,3],ex)
  g.wait_for_timeout(2500);g.screenshot(path=OUT+'1menu.png')
  def draw(g,s):
    bb=g.locator('#pad').bounding_box();a=[q for k in s for q in k];x0=min(q[0] for q in a);y0=min(q[1] for q in a);k=.8*min(bb['width']/max(.01,max(q[0] for q in a)-x0),bb['height']/max(.01,max(q[1] for q in a)-y0))
    f=lambda q:(bb['x']+20+(q[0]-x0)*k,bb['y']+12+(q[1]-y0)*k)
    for st in s:
      g.mouse.move(*f(st[0]));g.mouse.down();[g.mouse.move(*f(q)) for q in st[1:]];g.mouse.up()
    g.wait_for_function('!strokes.length',timeout=4000);g.wait_for_timeout(30)
  pick={t:[x['s'] for x in D if x['l']==t] for t in range(5)}
  for t in pick:pick[t]=[s for s,r in zip(pick[t],g.evaluate('d=>d.map(s=>recognize(s).type)',pick[t])) if r==t]
  g.click('[data-l="1"]');mine='battle.units.filter(u=>u.side==0).length'
  for i in range(4):draw(g,pick[i][i])
  ok('画四种兵，出四个兵',g.evaluate('drawn')==[1,1,1,1],g.evaluate('drawn'))
  n=g.evaluate(mine);h=g.evaluate('battle.castle[0]');draw(g,pick[4][0]);ok('A4 乱画不出兵、有提示、画板清空',g.evaluate(mine)==n and '没认出' in g.inner_text('#say') and g.evaluate('strokes.length')==0 and g.evaluate('battle.castle[0]')==h,g.inner_text('#say'))
  s=pick[0][3];draw(g,s[:-1]) if False else None
  for i in range(4):draw(g,pick[(i+2)%4][i+4])
  g.screenshot(path=OUT+'2muster.png');ok('B1 攒兵时都在城堡旁',g.evaluate('battle.phase=="muster"&&battle.units.every(u=>u.side?u.x>850:u.x<150)'))
  g.evaluate('battle.tick=29.5*30|0');g.wait_for_timeout(900);ok('B2 开战',g.evaluate('battle.phase')=='fight',g.inner_text('#clock'))
  i=0
  while g.evaluate('battle.t')<44:
    draw(g,pick[i%4][i+9]);i+=1
    if i in(3,5):g.screenshot(path=OUT+'3fight%d.png'%i)
  t=g.evaluate('battle.tick');g.evaluate("Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))");a=g.evaluate('battle.tick');g.wait_for_timeout(700);c=g.evaluate('battle.tick')
  ok('E4 切走后暂停',a==c and g.is_visible('#stop'));g.evaluate("Object.defineProperty(document,'hidden',{value:false,configurable:true})");g.click('#goon');g.wait_for_timeout(300);ok('E4 可以继续',g.evaluate('battle.tick')>c)
  g.evaluate('battle.castle[1]=1');g.evaluate('for(let i=0;i<6;i++){const u=battle.spawn(0,1);enlist(u,doodle(1));u.x=950}');g.wait_for_timeout(4200);g.screenshot(path=OUT+'4end.png');ok('C1 推倒城堡后结算',g.is_visible('#end') and '赢' in g.inner_text('#et'),g.inner_text('#end').replace('\n',' '))
  g.click('#again');g.wait_for_timeout(200);ok('C3 再来一局会清空',g.evaluate('battle.units.length')==0 and g.evaluate('battle.castle')==[280,280])
  ok('E5 没有任何上传',all(m=='GET' and (u.startswith(URL) or 'fonts.g' in u) for m,u in g.net),len(g.net));ok('没有脚本错误',not g.er,g.er)
  ses=g.context.new_cdp_session(g);ses.send('Emulation.setCPUThrottlingRate',{'rate':4})
  fps=g.evaluate('''async()=>{battle.tick=950;battle.castle=[1e6,1e6];for(let i=0;i<100;i++){const u=battle.spawn(i%2,i%4);enlist(u,doodle(u.type));u.hp=1e6;u.x=300+Math.random()*400}let n=0;const t=performance.now();await new Promise(r=>{const k=()=>{n++;performance.now()-t<3000?requestAnimationFrame(k):r()};requestAnimationFrame(k)});return n/3}''')
  js=g.evaluate('()=>{const t=performance.now();for(let i=0;i<60;i++){battle.step();paint(performance.now())}return (performance.now()-t)/60}')
  ok('E3（部分）100 个小人，处理器降速 4 倍，每帧计算不超过 10 毫秒',js<=10,'%.1f 毫秒'%js);print('参考：无显卡降速 4 倍时',round(fps,1),'帧；真机帧数未验证')
  for name,vw,vh,dark in(('5desk',1280,800,0),('6tablet',820,1100,1),('7land',740,380,0),('8small',360,600,0)):
    q=page(viewport=dict(width=vw,height=vh),color_scheme='dark' if dark else 'light');q.click('[data-l="2"]');[draw(q,pick[t][t+2]) for t in range(4)];q.evaluate('battle.tick=890');q.wait_for_timeout(6500)
    ov=q.evaluate('document.documentElement.scrollWidth>innerWidth||document.documentElement.scrollHeight>innerHeight');ok(f'E1 {vw}x{vh} 不超出屏幕、能出兵',not ov and sum(q.evaluate('drawn'))==4 and not q.er,q.evaluate('drawn'));q.screenshot(path=OUT+name+'.png')
  # 多语言：自动选择、不超出屏幕、手动切换后记住
  wide='''()=>[...document.querySelectorAll('button,.eg b,.eg span,#say,h1,h2,.hp,#clock,select,.over p')].filter(e=>e.offsetParent&&(e.scrollWidth>e.clientWidth+1||e.getBoundingClientRect().right>innerWidth+1||e.getBoundingClientRect().left<-1)).map(e=>e.id+':'+e.textContent.slice(0,30))'''
  for loc,want in (('zh-CN','zh'),('zh-TW','zh-Hant'),('en-CA','en'),('fr-CA','fr'),('es-MX','es'),('de-DE','de'),('pt-BR','pt'),('ja-JP','ja'),('ko-KR','ko'),('sw-KE','en')):
    q=page(viewport=dict(width=360,height=600),locale=loc);q.wait_for_timeout(150);bad1=q.evaluate(wide);got=q.evaluate('document.documentElement.lang');fits=q.evaluate("(()=>{const m=document.getElementById('menu');return m.scrollHeight-m.clientHeight})()");seen=q.evaluate("(()=>{const m=document.getElementById('menu').getBoundingClientRect();return [...document.querySelectorAll('#lv button')].every(b=>b.getBoundingClientRect().bottom<=m.bottom)})()");q.screenshot(path=OUT+'L_'+want+'.png')
    q.click('[data-l="1"]');over=[]
    for k in ('begin','miss','fight','secret','beats'):q.evaluate('k=>say(k)',k);over+=q.evaluate(wide)
    for u in range(4):
      for k in ('ready','charge'):q.evaluate('([k,u])=>say(k,{u})',[k,u]);over+=q.evaluate(wide)
    q.evaluate('pause()');over+=q.evaluate(wide);q.evaluate("mode='play';battle.winner=1;battle.castle=[0,300];finish()");over+=q.evaluate(wide)
    ok(f'F1 {loc} 自动选 {want}，文字不超出，难度按钮不用滚动就看得到',got==want and seen and not bad1 and not over and not q.er,(got,bad1,over[:3],q.er,'菜单需滚动 %d'%fits if fits>0 else ''))
  q=page(viewport=dict(width=390,height=700));q.select_option('#lang','es');q.wait_for_timeout(100);a=q.inner_text('#menu h1');q.reload();q.wait_for_timeout(200)
  ok('F2 手动切换立即生效，刷新后仍记住',a=='Guerra de monigotes' and q.inner_text('#menu h1')==a and q.title()==a,a)
  q.click('[data-l="0"]');draw(q,pick[1][2]);n=q.evaluate('battle.units.length');q.click('#clock');q.select_option('#lang','fr');q.click('#goon');q.wait_for_timeout(150)
  ok('F3 对战中切换，战局不丢',q.evaluate('battle.units.length')>=n and n>=1 and 'Épée' in q.inner_text('#say') and 'Dessine' in q.inner_text('#clock'),q.inner_text('#say'))
  # 相克与暗中攒兵
  q=page(viewport=dict(width=390,height=700));q.click('[data-l="1"]');q.evaluate("()=>{for(let i=0;i<4;i++){const u=battle.spawn(1,i);enlist(u,doodle(i))}}");draw(q,pick[2][1]);q.wait_for_timeout(300);q.screenshot(path=OUT+'V1.png')
  xs=q.evaluate("battle.units.filter(u=>u.side).map(u=>[veiled(u),Math.round(looks.get(u.id).x-veilX(u.id))])");ok('I2 攒兵时对方的兵盖着，站位也看不出',len(xs)>=4 and all(v and d==0 for v,d in xs) and not q.evaluate("battle.units.filter(u=>!u.side).some(veiled)"),xs)
  q.evaluate('battle.tick=29.8*30|0');q.wait_for_timeout(700);q.screenshot(path=OUT+'V2.png');ok('I2 一开战全部揭晓',not q.evaluate('battle.units.some(veiled)'))
  ok('I1 范例旁有相克图标，卡片不溢出',q.evaluate("[...document.querySelectorAll('.eg')].filter(e=>e.querySelector('.vs')).length===3&&[...document.querySelectorAll('.eg span')].every(e=>e.scrollWidth<=e.clientWidth+1)"))
  # 停笔判定：鼠标画到一半停下来，不能被清掉
  q=page(viewport=dict(width=1200,height=760));q.click('[data-l="0"]');s=pick[1][2];bb=q.locator('#pad').bounding_box()
  def part(ks):
    for st in ks:
      f=lambda z:(bb['x']+300+z[0]*150,bb['y']+80+z[1]*150)
      q.mouse.move(*f(st[0]));q.mouse.down();[q.mouse.move(*f(z)) for z in st[1:]];q.mouse.up()
  part(s[:1]);q.wait_for_timeout(1300);k1=q.evaluate('strokes.length');part(s[1:2]);q.wait_for_timeout(800);k2=q.evaluate('strokes.length');part(s[2:]);q.wait_for_function('!strokes.length')
  ok('A3 鼠标画一半停 1.3 秒、0.8 秒都不会清掉，画完认出剑兵',k1==1 and k2==2 and q.evaluate('drawn')==[0,1,0,0],(k1,k2,q.evaluate('drawn')))
  t=q.evaluate('''async s=>{const o=document.getElementById('pad'),r=o.getBoundingClientRect(),ev=(n,p)=>o.dispatchEvent(new PointerEvent(n,{pointerId:9,pointerType:'touch',clientX:r.left+300+p[0]*150,clientY:r.top+80+p[1]*150,bubbles:true,cancelable:true}));for(const k of s){ev('pointerdown',k[0]);k.forEach(p=>ev('pointermove',p));ev('pointerup',k[k.length-1])}const t=performance.now();while(strokes.length)await new Promise(r=>setTimeout(r,10));return performance.now()-t}''',pick[0][2])
  ok('A3 手指停笔约 0.5 秒就出兵',450<t<750 and q.evaluate('drawn')==[1,1,0,0],round(t))
  # 声音
  q=b.new_page();e2=[];q.on('pageerror',lambda e:e2.append(str(e)));q.goto(URL+'sounds.html');[x.click() for x in q.query_selector_all('button')];q.wait_for_timeout(1500);ok('试听页每个按钮都能响',len(q.evaluate('Object.keys(Sound.count)'))==17 and not e2,(q.evaluate('Object.keys(Sound.count).length'),e2))
  q=page(viewport=dict(width=390,height=700));q.click('[data-l="1"]');q.wait_for_timeout(1200);draw(q,pick[1][2])
  ok('G1 画出剑兵有声音',q.evaluate('Sound.ctx.state')=='running' and q.evaluate('Sound.count.r1')==1,q.evaluate('Sound.count'))
  q.evaluate('battle.tick=26.8*30|0');q.wait_for_timeout(4600);c=q.evaluate('Sound.count');ok('G1 倒数三声，开战有号角',c.get('tick')==3 and c.get('charge')==1,c)
  q.evaluate('for(let i=0;i<8;i++){const u=battle.spawn(0,i%4),v=battle.spawn(1,i%4);enlist(u,doodle(i%4));enlist(v,doodle(i%4));u.x=480;v.x=520}');q.wait_for_timeout(3500);c=q.evaluate('Sound.count');ok('G1 交战有声音',all(c.get(k) for k in('hit','clang','arrow','fall')),c)
  q.evaluate('battle.castle[1]=0;for(const u of battle.units)if(u.side)u.hp=0');q.wait_for_timeout(60);q.wait_for_function("mode=='won'");q.wait_for_timeout(300);q.screenshot(path=OUT+'W1.png');a=(q.evaluate('Sound.count.win'),q.evaluate('Sound.count.cheer'),q.evaluate('mode'));q.wait_for_timeout(1700);q.screenshot(path=OUT+'W2.png');h=q.is_visible('#end');q.wait_for_timeout(1500);q.screenshot(path=OUT+'W3.png')
  ok('G3 赢了先响孩子的欢呼和旋律，再出成绩',a==(1,1,'won') and not h and q.is_visible('#end') and not q.er,(a,h,q.er))
  c=q.evaluate('''async()=>{const o={};for(const k of ['cheer']){await Sound.load(k);const b=Sound.tape[k].buf,d=b.getChannelData(0),rms=(s,e)=>{let v=0,n=0;for(let i=s*b.sampleRate|0;i<e*b.sampleRate&&i<d.length;i++,n++)v+=d[i]*d[i];return Math.sqrt(v/n)};o[k]=[b.duration,rms(0,.6),rms(1,3)].map(x=>+x.toFixed(2))}return o}''')
  ok('G3 欢呼录音能播，一开始就热闹，持续 4 到 6 秒',all(4<=v[0]<=6 and v[1]>.1 and v[2]>.08 for v in c.values()),c)
  q.click('#snd');n=q.evaluate('JSON.stringify(Sound.count)');q.click('#again');draw(q,pick[0][2]);ok('G2 静音后没有声音',q.evaluate('JSON.stringify(Sound.count)')==n and q.get_attribute('#snd','aria-pressed')=='false')
  q.reload();q.wait_for_timeout(200);ok('G2 刷新后仍静音',q.evaluate('Sound.muted') and q.get_attribute('#snd','aria-pressed')=='false');q.click('#snd');q.click('[data-l="0"]');q.wait_for_timeout(1000);draw(q,pick[0][2]);ok('G2 打开后恢复',bool(q.evaluate('Sound.count.r0')))
print('失败：',bad or '无')
