# 联机测试：两个浏览器真的对战。先在仓库根目录运行 npx wrangler dev --port 8787，再运行 python3 test/online.py
import json,os,http.server,threading,functools,sys
from playwright.sync_api import sync_playwright
os.chdir(os.path.dirname(os.path.abspath(__file__))+'/..');OUT='/tmp/shots/';os.makedirs(OUT,exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
  def log_message(s,*a):pass
sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Q);threading.Thread(target=sv.serve_forever,daemon=True).start();URL='http://127.0.0.1:%d/'%sv.server_port
D=json.load(open('../experiments/recognition/js.json'));bad=[]
def ok(n,c,x=''):
  print('通过' if c else '失败',n,x);c or bad.append(n)
with sync_playwright() as p:
  b=p.chromium.launch();pages=[]
  def page(loc='zh-CN',url=URL,w=390,h=700):
    g=b.new_context(viewport=dict(width=w,height=h),locale=loc,permissions=['clipboard-read','clipboard-write']).new_page();g.er=[];g.on('pageerror',lambda e:g.er.append(str(e)));g.route('**/fonts.g*/**',lambda r:r.abort());g.goto(url);pages.append(g);return g
  a=page();pick={t:[x['s'] for x in D if x['l']==t] for t in range(4)}
  for t in pick:pick[t]=[s for s,r in zip(pick[t],a.evaluate('d=>d.map(s=>recognize(s).type)',pick[t])) if r==t]
  def draw(g,s):
    bb=g.locator('#pad').bounding_box()
    for st in s:
      f=lambda q:(bb['x']+150+q[0]*100,bb['y']+60+q[1]*100)
      g.mouse.move(*f(st[0]));g.mouse.down();[g.mouse.move(*f(q)) for q in st[1:]];g.mouse.up()
    g.wait_for_function('!strokes.length',timeout=4000)
  short=lambda g:g.evaluate('()=>{RULE.muster=20;RULE.fight=40;RULE.castle=40}')
  playing=lambda g:g.wait_for_function("mode=='play'&&duel",timeout=9000)
  state=lambda g:g.evaluate('({c:duel.sim.castle,w:duel.sim.winner,t:duel.sim.tick,d:duel.desync,n:duel.count})')
  # 约朋友
  a.click('#friend');a.wait_for_timeout(500);link=a.input_value('#url');a.screenshot(path=OUT+'N1.png');a.click('#ncopy');a.wait_for_timeout(150)
  ok('H1 生成邀请链接并能复制','#r-' in link and a.evaluate('navigator.clipboard.readText()')==link,link)
  c=page('fr-CA',link,1100,740);c.wait_for_timeout(300);ok('H1 朋友打开链接看到邀请',c.is_visible('#njoin') and 'défie' in c.inner_text('#nt'),c.inner_text('#nt'));c.screenshot(path=OUT+'N2.png')
  short(a);short(c);c.click('#njoin');playing(a);playing(c)
  for i in range(3):draw(a,pick[i+1][i]);draw(c,pick[(i+2)%4][i+5])
  a.wait_for_function('duel.sim.units.length>=6',timeout=3000);c.wait_for_function('duel.sim.units.length>=6',timeout=3000)
  ok('H1 两边都看到自己在左、对方在右',all(g.evaluate('battle.units.filter(u=>u.side==0).length==3&&battle.units.every(u=>u.side?u.x>500:u.x<500)') for g in (a,c)))
  a.screenshot(path=OUT+'N3.png');c.screenshot(path=OUT+'N4.png')
  for i in range(2):draw(c,pick[1][i+9])
  a.click('#clock');t=a.evaluate('duel.sim.tick');a.wait_for_timeout(600);ok('H4 联机时不能暂停，只问要不要退出',a.evaluate('duel.sim.tick')>t and '退出' in a.inner_text('#st'));a.click('#goon')
  for g in(a,c):g.wait_for_function('duel.sim.over',timeout=70000)
  x,y=state(a),state(c);ok('H3 两边结果完全一致',x['c']==y['c'] and x['w']==y['w'] and x['t']==y['t'] and not y['d'] and x['n']==y['n'],(x,y))
  won=[g for g in(a,c) if g.evaluate('battle.winner')==0];ok('G3 联机赢了也有欢呼',len(won)==1 and won[0].evaluate('Sound.count.win')==1,[g.evaluate('Sound.count') for g in won]);won and (won[0].wait_for_timeout(500),won[0].screenshot(path=OUT+'N6.png'))
  for g in(a,c):g.wait_for_function("mode=='end'",timeout=6000)
  ta,tc=a.inner_text('#et'),c.inner_text('#et');ok('H3 一方赢一方输（或都是平局）',(('你赢' in ta)!=('gagné' in tc)) or '平局' in ta,(ta,tc))
  a.click('#again');a.wait_for_timeout(400);w=a.evaluate("mode")=='end' and '同意' in a.inner_text('#ep');c.click('#again');playing(a);playing(c);ok('H1 双方都点再来一局才重新开始',w)
  c.click('#clock');c.click('#exit');a.wait_for_function("mode=='end'",timeout=4000);ok('H4 对方退出，立即告诉我',a.inner_text('#et')=='对方离开了' and not a.is_visible('#again'));a.click('#home');ok('退出后能照常打电脑',a.is_visible('#lv'));a.click('[data-l="0"]');a.wait_for_timeout(300);ok('打电脑不受影响',a.evaluate("mode=='play'&&!duel&&!location.hash"))
  # 等朋友时断线（切去微信发链接）
  e=page();e.click('#friend');e.wait_for_timeout(400);link=e.input_value('#url');e.context.set_offline(True);e.evaluate("()=>{}");e.context.set_offline(False)
  f=page(url=link);f.click('#njoin');playing(e);playing(f);h=page(url=link);h.click('#njoin');h.wait_for_timeout(700);ok('H1 第三个人进不来','两个人' in h.inner_text('#nt'),h.inner_text('#nt'))
  e.context.close();f.wait_for_function("mode=='end'",timeout=5000);ok('H4 对方关掉网页，立即告诉我',f.inner_text('#et')=='对方离开了')
  # 输的一方马上走，不打断赢家的庆祝
  e=page();e.click('#friend');e.wait_for_timeout(300);f=page(url=e.input_value('#url'));f.click('#njoin');playing(e);playing(f);e.evaluate("()=>{const u=duel.sim;u.castle[1]=0;duel.end={w:0,c:[280,0]};u.over=true;u.winner=0}")
  e.wait_for_function("mode=='won'");f.context.close();e.wait_for_timeout(800);k=e.evaluate('mode');e.wait_for_function("mode=='end'",timeout=5000);ok('G3 对方提前离开，庆祝照常放完',k=='won' and '你赢' in e.inner_text('#et') and not e.is_visible('#again'),k)
  # 版本不同
  e=page();e.click('#friend');e.wait_for_timeout(300);f=page(url=e.input_value('#url'));f.evaluate("()=>{const s=WebSocket.prototype.send;WebSocket.prototype.send=function(m){return s.call(this,typeof m=='string'?m.replace('\"v\":2','\"v\":1'):m)}}");f.click('#njoin');e.wait_for_function("document.getElementById('nt').textContent.includes('刷新')",timeout=6000);ok('H3 两边版本不同，提示刷新，不开战',e.evaluate("mode!='play'"))
  # 陌生人
  q=page('en-US');q.click('#online');q.wait_for_timeout(500);ok('H2 先来的等待','Finding' in q.inner_text('#nt'));q.screenshot(path=OUT+'N5.png')
  z=page('es-MX');z.click('#online');playing(q);playing(z);ok('H2 后来的一到就开始',True)
  seen=[];z.evaluate("()=>{window.got=[];const r=duel.receive.bind(duel);duel.receive=m=>{got.push(m);r(m)}}");q.evaluate("()=>{window.got=[];const r=duel.receive.bind(duel);duel.receive=m=>{got.push(m);r(m)}}")
  draw(q,pick[1][3]);draw(z,pick[2][3]);q.wait_for_timeout(500);g1=z.evaluate("got.filter(m=>'y' in m)");g2=q.evaluate("got.filter(m=>'y' in m)");ok('H2 陌生人之间不传画作',g1 and g2 and all('d' not in m for m in g1+g2),(g1,g2))
  ok('没有脚本错误',not any(g.er for g in pages),[g.er for g in pages if g.er])
print('失败：',bad or '无')
