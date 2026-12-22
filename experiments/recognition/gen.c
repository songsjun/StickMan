// 模拟画作: gen N seed out.img out.lab [strokes.json]   类别 0小兵 1剑 2盾 3弓 4都不是
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#define S 48
typedef struct{float x,y;}P; static P s[64][80]; static int n[64],ns;
static unsigned long long r_; static float U(){r_^=r_<<13;r_^=r_>>7;r_^=r_<<17;return (r_>>40)/16777216.f;}
static float R(float a,float b){return a+(b-a)*U();} static int B(float p){return U()<p;}
static float wob;
static float J(){return (U()+U()+U()-1.5f)*wob;}
static void add(float x,float y){if(n[ns]<80)s[ns][n[ns]++]=(P){x,y};}
static void beg(){n[ns]=0;} static void end(){if(ns<62)ns++;}
static void seg(P a,P b){float L=hypotf(b.x-a.x,b.y-a.y),c=J()*1.5f*L,nx=-(b.y-a.y)/(L+1e-5),ny=(b.x-a.x)/(L+1e-5);
 int k=8;for(int i=0;i<=k;i++){float t=i/(float)k,q=4*t*(1-t)*c;add(a.x+(b.x-a.x)*t+nx*q+J()*.12f,a.y+(b.y-a.y)*t+ny*q+J()*.12f);}}
static P jp(P a){return (P){a.x+J()*.5f,a.y+J()*.5f};}
static void line(P a,P b){beg();seg(jp(a),jp(b));end();}
static void line3(P a,P b,P c){beg();a=jp(a);b=jp(b);c=jp(c);seg(a,b);seg(b,c);end();}
static void ell(P c,float rx,float ry,float over){float t0=R(0,6.28),d=B(.5)?1:-1,p1=R(0,6.28),a=J()*.9f,b=J()*.6f,dr=J()*.6f;beg();int k=26;
 for(int i=0;i<=k;i++){float f=i/(float)k,t=t0+d*f*6.283f*over,m=1+a*cosf(2*t+p1)+b*cosf(3*t)+dr*f;add(c.x+rx*m*cosf(t),c.y+ry*m*sinf(t));}end();}
static void poly(P*p,int k,int cl){beg();for(int i=0;i<k-1+cl;i++)seg(p[i],p[(i+1)%k]);end();}
static P hand[2],sh,hip,hd;static float hr;static int armless;
static void body(int parts){ // 1头 2躯干 4臂 8腿
 hr=R(.12,.29);hd=(P){0,0};float th=R(.28,.65),lean=R(-.1,.1);
 P nk={R(-.03,.03),hr*R(.85,1.15)};hip=(P){lean,nk.y+th};float f=R(.08,.45);sh=(P){nk.x+(hip.x-nk.x)*f,nk.y+th*f};
 int con=(parts&3)==3&&B(.4);P foot={0,0};int leg1=con&&(parts&8)&&B(.6);float ll=R(.28,.6),w=R(.12,.42);
 foot=(P){hip.x-w*R(.2,1.2),hip.y+ll*R(.85,1.1)};
 if(con){ // 头、身体、一条腿一笔连画，头常常不封口
  float d=B(.5)?1:-1,ov=R(.68,1.2),a=J()*.9f,p1=R(0,6.28),rx=hr*R(.8,1.2),ry=hr*R(.8,1.15);beg();
  for(int i=0;i<=22;i++){float t=1.5708f-d*(1-i/22.f)*6.283f*ov,m=1+a*cosf(2*t+p1);add(rx*m*cosf(t),ry*m*sinf(t));}
  seg((P){J()*.2f,ry},hip);if(leg1)seg(hip,jp(foot));end();}
 if(parts&1){if(!con)ell(hd,hr*R(.85,1.15),hr*R(.85,1.15),B(.3)?R(.7,.92):R(.9,1.15));
  if(B(.18)){for(int k=-1;k<2;k+=2){P e={k*hr*.35f,-hr*.2f};line(e,(P){e.x+.01f,e.y+.03f});}if(B(.6))line3((P){-hr*.4f,hr*.3f},(P){0,hr*.55f},(P){hr*.4f,hr*.3f});}}
 for(int k=0;k<2;k++){float d=k?1:-1,al=R(.22,.5),an=B(.7)?R(-.5,.8):R(-1.2,1.2);hand[k]=(P){sh.x+d*al*cosf(an),sh.y+al*sinf(an)};}
 if((parts&2)&&!con)line(nk,hip);
 if(parts&4){int st=U()*3;if(st==0)line3(hand[0],sh,hand[1]);else if(st==1){line(hand[0],hand[1]);}
  else for(int k=0;k<2;k++){if(B(.25)){P e={(sh.x+hand[k].x)/2+R(-.05,.05),(sh.y+hand[k].y)/2+R(-.02,.14)};line3(sh,e,hand[k]);}else line(sh,hand[k]);}}
 if(leg1){line(hip,(P){hip.x+w*R(.7,1.2),hip.y+ll*R(.85,1.1)});}
 else if(parts&8){P a={hip.x-w*R(.7,1.2),hip.y+ll*R(.85,1.1)},b={hip.x+w*R(.7,1.2),hip.y+ll*R(.85,1.1)};
  if(B(.45))line3(a,hip,b);else{line(hip,a);line(hip,b);}
  if(B(.15)){line(a,(P){a.x-.1f,a.y});line(b,(P){b.x+.1f,b.y});}}}
static void sword(int k){float d=k?1:-1;P h=hand[k];h.x+=R(-.03,.08)*d;h.y+=R(-.06,.06);float L=R(.38,.95),an=B(.8)?R(-.35,.9):R(-.6,1.9),bk=B(.6)?R(.02,.2):0;
 float dx=d*sinf(an),dy=-cosf(an);P a={h.x-dx*bk,h.y-dy*bk},b={h.x+dx*L,h.y+dy*L};
 if(B(.15)){float w=R(.02,.05);P q[3]={{h.x-dy*w,h.y+dx*w},b,{h.x+dy*w,h.y-dx*w}};poly(q,3,1);if(bk>0)line(h,a);}else line(a,b);
 if(B(.55)){float w=R(.05,.14),o=R(0,.1);P c={h.x+dx*o,h.y+dy*o};line((P){c.x-dy*w,c.y+dx*w},(P){c.x+dy*w,c.y-dx*w});}}
static void shield(int k){float d=k?1:-1,r=R(.12,.32);P c={hand[k].x+d*r*R(-.5,1.0),hand[k].y+R(-.1,.15)};float ry=r*R(.9,1.7);int t=U()*10;
 if(t<6){ // 骑士盾：上平下尖，画快了尖角会变圆，也可能没完全封口
  beg();float pw=R(.9,2.4),e=R(-.12,.15),top=R(-.15,.15);int o=n[ns];(void)o;for(int i=0;i<=6;i++){float u=-1+i/3.f;add(c.x+r*u+J()*.12f,c.y-ry+ry*top*(1-u*u)+J()*.1f);}
  for(int i=1;i<=16;i++){float v=i/8.f,q=v<=1?v:2-v,sg=v<=1?1:-1;if(v>2-fmaxf(0,e))break;add(c.x+sg*r*(1-powf(q,pw))+J()*.12f,c.y-ry+2*ry*q+J()*.1f);}end();}
 else if(t<8)ell(c,r,ry,R(.9,1.15));else{P q[4]={{c.x-r,c.y-ry},{c.x+r,c.y-ry},{c.x+r*R(.85,1),c.y+ry},{c.x-r*R(.85,1),c.y+ry}};poly(q,4,1);}
 if(B(.2)){line((P){c.x-r*.7f,c.y},(P){c.x+r*.7f,c.y});if(B(.8))line((P){c.x,c.y-ry*.7f},(P){c.x,c.y+ry*.7f});}}
static void bow(int k,int free_){float d=k?1:-1,H=R(.2,.5),D=R(.09,.34),t=R(-.35,.35),side=B(.88)?1:-1;P c={hand[k].x+d*R(-.08,.14)-(B(.5)?d*D*.8f:0),hand[k].y+R(-.08,.08)};if(free_)c=(P){0,0};
 float ct=cosf(t),st=sinf(t);
 #define Q(u,v) (P){c.x+(u)*ct-(v)*st,c.y+(u)*st+(v)*ct}
 beg();float pw=R(1.1,2.8);for(int i=0;i<=16;i++){float v=-1+i/8.f;P p=Q(d*side*D*(1-powf(fabsf(v),pw)),v*H);add(p.x+J()*.15f,p.y+J()*.15f);}end();
 int arrow=B(.93);if(arrow&&B(.12))line(Q(0,-H),Q(0,H));
 if(arrow){float a=R(.0,.35),b=D+R(.03,.35),v=R(-.25,.25)*H,s2=d*side;P e=Q(s2*b,v+R(-.06,.06));line(Q(-s2*a,v),e);if(B(.75)){float w=R(.04,.11);line3(Q(s2*(b-w),v-w),e,Q(s2*(b-w),v+w));}}}
static void junk(){int t=U()*15;P o={0,0};
 if(t==0){beg();float x=0,y=0,a=R(0,6.28);int k=R(20,79);float c=R(.3,1.6);for(int i=0;i<k;i++){a+=R(-c,c);x+=.15f*cosf(a);y+=.15f*sinf(a);add(x,y);}end();}
 else if(t==1){int k=R(1,4);while(k--)ell((P){R(-.5,.5),R(-.5,.5)},R(.1,.5),R(.1,.5),R(.8,1.2));}
 else if(t==2){int k=R(1,6);while(k--)line((P){R(-.6,.6),R(-.6,.6)},(P){R(-.6,.6),R(-.6,.6)});}
 else if(t==3){int k=R(3,8);P q[8];float a=R(0,6),r=R(.3,.6);for(int i=0;i<k;i++)q[i]=(P){r*cosf(a+i*6.283f/k),r*sinf(a+i*6.283f/k)};poly(q,k,1);}
 else if(t==4){P q[5];for(int i=0;i<5;i++){float a=-1.57f+i*2.513f;q[i]=(P){.5f*cosf(a),.5f*sinf(a)};}poly(q,5,1);}
 else if(t==5){int k=R(3,8);P q[8];for(int i=0;i<k;i++)q[i]=(P){R(-.5,.5),R(-.6,.6)};poly(q,k,0);}
 else if(t==6)body(1);
 else if(t==7)body(3);
 else if(t==8)body(7);
 else if(t==9)body(B(.5)?11:14);
 else if(t==10){body(0);int k=U()*3;if(k==0)sword(1);else if(k==1)shield(1);else bow(1,1);}
 else if(t==11){beg();for(int i=0;i<70;i++){float a=i*.3f,r=.008f*i;add(r*cosf(a),r*sinf(a));}end();}
 else if(t==12){P q[4]={{-.4,0},{.4,0},{.4,.6},{-.4,.6}};poly(q,4,1);line3((P){-.5,0},(P){0,-.45},(P){.5,0});if(B(.5))line3((P){-.1,.6},(P){0,.3},(P){.1,.6});}
 else if(t==13){ell(o,.5,.5,1.05);for(int k=-1;k<2;k+=2)ell((P){k*.18f,-.12f},.05,.05,1);line3((P){-.22,.15},(P){0,.3},(P){.22,.15});}
 else {body(1|(B(.5)?4:8));if(B(.4))shield(1);}}
static void raster(unsigned char*im){float a=1e9,b=1e9,c=-1e9,d=-1e9;for(int i=0;i<ns;i++)for(int j=0;j<n[i];j++){P p=s[i][j];a=fminf(a,p.x);b=fminf(b,p.y);c=fmaxf(c,p.x);d=fmaxf(d,p.y);}
 float k=(S-6)/fmaxf(fmaxf(c-a,d-b),1e-4),ox=S/2.f-(a+c)/2*k,oy=S/2.f-(b+d)/2*k;static float f[S*S];memset(f,0,sizeof f);
 for(int i=0;i<ns;i++)for(int j=0;j<(n[i]>1?n[i]-1:1);j++){P p=s[i][j],q=s[i][n[i]>1?j+1:j];float x0=p.x*k+ox,y0=p.y*k+oy,dx=q.x*k+ox-x0,dy=q.y*k+oy-y0,L=dx*dx+dy*dy;
  int xa=fmaxf(0,floorf(fminf(x0,x0+dx)-2)),xb=fminf(S-1,ceilf(fmaxf(x0,x0+dx)+2)),ya=fmaxf(0,floorf(fminf(y0,y0+dy)-2)),yb=fminf(S-1,ceilf(fmaxf(y0,y0+dy)+2));
  for(int y=ya;y<=yb;y++)for(int x=xa;x<=xb;x++){float px=x+.5f-x0,py=y+.5f-y0,t=L>0?(px*dx+py*dy)/L:0;t=t<0?0:t>1?1:t;float e=hypotf(px-t*dx,py-t*dy),v=1.5f-e;v=v<0?0:v>1?1:v;if(v>f[y*S+x])f[y*S+x]=v;}}
 for(int i=0;i<S*S;i++)im[i]=f[i]*255+.5f;}
int main(int c,char**v){int N=atoi(v[1]);r_=atoll(v[2])*0x9E3779B97F4A7C15ULL+1;FILE*fi=fopen(v[3],"wb"),*fl=fopen(v[4],"wb"),*fs=c>5?fopen(v[5],"w"):0;if(fs)fputc('[',fs);
 for(int z=0;z<N;z++){ns=0;wob=B(.3)?R(.12,.3):R(.03,.14);int l=U()*5.6;if(l>4)l=4;int k=B(.7);
  if(l==4)junk();else{body(15);if(l==1)sword(k);if(l==2)shield(k);if(l==3)bow(k,0);}
  float sx=R(.75,1.3),sk=R(-.2,.2),ro=R(-.22,.22),cr=cosf(ro),sr=sinf(ro);
  for(int i=0;i<ns;i++)for(int j=0;j<n[i];j++){P p=s[i][j];p.x=p.x*sx+sk*p.y;s[i][j]=(P){p.x*cr-p.y*sr,p.x*sr+p.y*cr};}
  static unsigned char im[S*S];raster(im);fwrite(im,1,S*S,fi);fputc(l,fl);
  if(fs){fprintf(fs,"%s{\"l\":%d,\"s\":[",z?",":"",l);for(int i=0;i<ns;i++){fprintf(fs,"%s[",i?",":"");for(int j=0;j<n[i];j++)fprintf(fs,"%s[%.4f,%.4f]",j?",":"",s[i][j].x,s[i][j].y);fputc(']',fs);}fprintf(fs,"]}");}}
 if(fs)fputc(']',fs);}
