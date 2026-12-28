// Studio glass renderer: ray-marched SDFs with refraction, dispersion, absorption, thin-film sheen.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <pthread.h>
typedef struct{float x,y,z;}V;
#define v(a,b,c) ((V){a,b,c})
static inline V ad(V a,V b){return v(a.x+b.x,a.y+b.y,a.z+b.z);} static inline V sb(V a,V b){return v(a.x-b.x,a.y-b.y,a.z-b.z);}
static inline V ml(V a,float s){return v(a.x*s,a.y*s,a.z*s);} static inline float dt(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static inline float ln(V a){return sqrtf(dt(a,a));} static inline V nm(V a){return ml(a,1/ln(a));}
static inline float cl(float x,float a,float b){return x<a?a:x>b?b:x;} static inline float mx(float a,float b){return a>b?a:b;} static inline float mn(float a,float b){return a<b?a:b;}
static inline float mix(float a,float b,float t){return a+(b-a)*t;} static inline float ss(float a,float b,float x){x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);}
static inline float sm(float a,float b,float k){float h=cl(.5f+.5f*(b-a)/k,0,1);return mix(b,a,h)-k*h*(1-h);}
#define TAU 6.2831853f
static int F;static float T;static float RX,RY,RZ,Z,CX,CY;static int W,H,AA;
static float cap(V p,V a,V b,float r0,float r1){V d=sb(b,a),q=sb(p,a);float h=cl(dt(q,d)/dt(d,d),0,1);return ln(sb(q,ml(d,h)))-mix(r0,r1,h);}
static float ell(V p,V c,V r){V q=sb(p,c);V a=v(q.x/r.x,q.y/r.y,q.z/r.z),b=v(a.x/r.x,a.y/r.y,a.z/r.z);float k=ln(a);return k*(k-1)/mx(ln(b),1e-4f);}
/* segment lists, cached in a grid */
typedef struct{V a,b;float r0,r1;int m;}S;static S sg[4000];static int ns;static float K=.03f;
#define GN 210
static int ncv;static float *grid;static float GB=2.6f;
static float segs(V p,int*m){float d=9,best=9;for(int i=0;i<ns;i++){float e=cap(p,sg[i].a,sg[i].b,sg[i].r0,sg[i].r1);if(e<best){best=e;if(m)*m=sg[i].m;}if(e<d+K&&i<ncv)d=mn(d,e);else if(e<d+K)d=sm(d,e,K);}return d;}
static float gs(V p){float f=(GN-1)/(2*GB);float x=(p.x+GB)*f,y=(p.y+GB)*f,z=(p.z+GB)*f;if(x<0||y<0||z<0||x>=GN-1||y>=GN-1||z>=GN-1)return mx(.12f,mx(mx(fabsf(p.x),fabsf(p.y)),fabsf(p.z))-GB+.1f);int i=x,j=y,k=z;x-=i;y-=j;z-=k;
#define A(a,b,c) grid[((k+c)*GN+j+b)*GN+i+a]
 return mix(mix(mix(A(0,0,0),A(1,0,0),x),mix(A(0,1,0),A(1,1,0),x),y),mix(mix(A(0,0,1),A(1,0,1),x),mix(A(0,1,1),A(1,1,1),x),y),z);}
static float nz(V p){return sinf(p.x*1.7f+1.3f*sinf(p.y*1.1f+p.z))*.5f+sinf(p.y*2.3f+1.1f*sinf(p.z*1.9f+p.x*.7f))*.3f+sinf(p.z*3.1f+p.x*1.4f)*.2f;}
static V BL[90];static float BR[90];static int BM[90],nb;
/* scenes. mat: 0 clear, 1 aqua, 2 blue, 3 coral, 4 smoke */
static int HL;
// soft weight of each facial region at a surface point
static float bl(float x,float y,float rx,float ry){float d=sqrtf(x*x/(rx*rx)+y*y/(ry*ry));return ss(1.28f,.72f,d);}
static float reg(V p,int k){float x=fabsf(p.x),y=p.y,fr=ss(.0f,.40f,p.z);
 float eye=bl(x-.29f,y-.055f,.215f,.155f)*fr,nose=bl(x,y+.03f,.150f,.27f)*ss(.45f,.68f,p.z),brow=bl(x,y-.56f,.62f,.34f)*fr;
 float jaw=bl(x,y+.80f,.50f,.27f)*ss(-.05f,.25f,p.z),mid=mx(bl(x-.34f,y+.27f,.27f,.21f),bl(x,y+.385f,.24f,.13f))*fr;
 if(k==1)return mx(nose,brow)*(1-.9f*eye);if(k==2)return eye*(1-nose);if(k==3)return mid*(1-nose)*(1-.8f*eye);if(k==4)return jaw*(1-ss(.05f,.0f,fabsf(x*0+y+.45f))*0.f);
 return ss(.755f,.80f,x)*ss(.32f,.24f,fabsf(y-.02f))*ss(.25f,.12f,p.z)*ss(-.42f,-.28f,p.z);}
static float map(V p,int*m,int exact){
 float d=9;int M=0;
 if(F==0){ // helix, infinite along x
  float k=1.30f,R=.72f,r=sqrtf(p.y*p.y+p.z*p.z),th=atan2f(p.z,p.y),al=1/sqrtf(1+k*k*R*R);
  float h=TAU/k/10,sh=T*TAU/10; float ph[2]={0,2.35f},e[2];
  for(int s=0;s<2;s++){float dth=th-(k*p.x+ph[s]+sh);dth-=TAU*roundf(dth/TAU);float a=(r-R),b=R*dth*al;e[s]=sqrtf(a*a+b*b)-.175f;}
  d=mn(e[0],e[1]);M=e[0]<e[1]?0:1; float u=(p.x+sh/k)/h; // rungs move with the screw
  for(int q=0;q<2;q++){float i=floorf(u)+q,x=i*h-sh/k,a=k*x+sh;V A1=v(x,R*cosf(a),R*sinf(a)),B1=v(x,R*cosf(a+ph[1]),R*sinf(a+ph[1])),C=ml(ad(A1,B1),.5f);
   float c1=cap(p,A1,C,.072f,.066f),c2=cap(p,C,B1,.066f,.072f);float c=mn(c1,c2);if(c<d)M=c1<c2?2:3;d=sm(d,c,.10f);}
  if(m)*m=M;return d*.86f;}
 if(F==1){ // cell: a shell, a nucleus, vesicles
  V q=p;float w=1+.05f*nz(v(p.x*1.1f+.3f*sinf(T*TAU),p.y*1.1f,p.z*1.1f+.3f*cosf(T*TAU)));float o=ln(p)-1.42f*w;d=fabsf(o)-.055f;
  V c=v(.16f+.02f*sinf(T*TAU),.10f+.03f*cosf(T*TAU),0);float n=ln(sb(p,c))-.56f*(1+.05f*nz(ml(p,2.2f)));if(n<d){d=n;M=3;}
  for(int i=0;i<nb;i++){float a=T*TAU+i*1.7f;float e=ln(sb(p,ad(BL[i],v(.025f*sinf(a),.03f*cosf(a),0))))-BR[i];if(e<d){d=e;M=BM[i];}}
  if(m)*m=M;return d*.9f;}
 if(F==2){ // tissue: soft cells on a swell, each with its nucleus
  float sfy=.34f*sinf(p.x*.95f+.6f*sinf(p.z*.7f)+T*TAU)+.16f*sinf(p.z*1.4f+p.x*.5f-T*TAU);float y=p.y-sfy,S2=.80f;
  if(fabsf(y)>.75f){if(m)*m=0;return (fabsf(y)-.45f)*.6f;}
  float qx=p.x/S2,qz=p.z/(S2*.866f);int j0=floorf(qz);
  for(int j=j0;j<=j0+1;j++){float o=(j&1)?.5f:0;int i0=floorf(qx-o);for(int i=i0;i<=i0+1;i++){
    float h1=sinf(i*12.9f+j*78.2f)*437.5f,h2=sinf(i*39.3f+j*11.1f)*246.3f;h1-=floorf(h1);h2-=floorf(h2);
    V q=v(p.x-(i+o)*S2,y-.05f*(h1-.5f),p.z-j*S2*.866f);float R0=.385f-.025f*h2;float l=sqrtf(q.x*q.x+q.z*q.z);float a=mx(l-R0+.20f,0),b2=mx(fabsf(q.y)-.045f,0);float e=sqrtf(a*a+b2*b2)-.20f;
    V nq=v(q.x-.06f*(h1-.5f),q.y,q.z-.06f*(h2-.5f));float nr=ln(nq);e=mx(e,.150f-nr);int hot=((i*2+j*5)%13+13)%13==0;int mm=h2>.62f?1:0;float n=nr-.125f;if(n<e){e=n;mm=hot?3:2;}if(e<d){d=e;M=mm;}}}
  if(m)*m=M;return d*.66f;}
 if(F==3){ // person
  V q=p;float x=fabsf(p.x);V u=v(x,p.y,p.z);V f=v(x,p.y,p.z*1.28f);
  d=ell(p,v(0,1.40f,.015f),v(.165f,.225f,.195f));d=sm(d,cap(p,v(0,1.02f,-.01f),v(0,1.26f,0),.088f,.080f),.06f);
  float t=cap(f,v(0,.98f,0),v(.27f,.93f,0),.10f,.112f);t=sm(t,cap(f,v(0,.76f,0),v(.08f,.76f,0),.235f,.215f),.16f);t=sm(t,cap(f,v(0,.40f,0),v(0,.30f,0),.205f,.21f),.20f);t=sm(t,cap(f,v(0,.10f,0),v(.10f,.08f,0),.19f,.18f),.14f);d=sm(d,t,.07f);
  float a=cap(u,v(.33f,.92f,0),v(.45f,.44f,-.03f),.092f,.070f);a=sm(a,cap(u,v(.45f,.44f,-.03f),v(.53f,.02f,.06f),.068f,.046f),.04f);a=sm(a,ell(u,v(.555f,-.10f,.085f),v(.042f,.115f,.055f)),.05f);d=sm(d,a,.05f);
  float l=cap(u,v(.13f,.02f,0),v(.155f,-.66f,.02f),.158f,.092f);l=sm(l,cap(u,v(.155f,-.66f,.02f),v(.165f,-1.32f,-.04f),.092f,.052f),.06f);l=sm(l,ell(u,v(.175f,-1.41f,.06f),v(.062f,.05f,.145f)),.05f);d=sm(d,l,.05f);
  V hc=v(.055f,.80f,.03f);float hr=ln(sb(p,hc)),bt=.085f+.010f*sinf(T*TAU*2);M=4;d=mx(d,-(hr-bt-.022f));if(hr-bt<d){d=hr-bt;M=3;}
  if(m)*m=M;return d*.85f;}
 if(F==4){ // compute: stacked plates threaded with beads
  d=9;for(int k=0;k<4;k++){float y=(k-1.5f)*.62f;V q=v(fabsf(p.x)-1.16f,fabsf(p.y-y)-.05f,fabsf(p.z)-1.16f);V a=v(mx(q.x+.28f,0),0,mx(q.z+.28f,0));float s2=sqrtf(a.x*a.x+a.z*a.z)+mn(mx(q.x+.28f,q.z+.28f),0)-.28f;float b=mx(s2+.04f,0),c=mx(q.y+.04f,0);float e=sqrtf(b*b+c*c)+mn(mx(s2+.04f,q.y+.04f),0)-.04f;if(e<d){d=e;M=k==1?1:k==2?2:0;}}
  for(int i=0;i<nb;i++){float e=ln(sb(p,BL[i]))-BR[i];if(e<d){d=e;M=BM[i];}}
  if(m)*m=M;return d*.95f;}
 if(F==5){ // rings opening outward
  static const float r[5]={.42f,.80f,1.22f,1.70f,2.24f},w[5]={.15f,.125f,.135f,.115f,.13f};
  for(int k=0;k<5;k++){float a=.16f*(k-1),c=cosf(a),s=sinf(a);V q=v(p.x*c-p.y*s,p.x*s+p.y*c,p.z);q.y+=.12f*(k-1);float l=sqrtf(q.x*q.x+q.z*q.z)-r[k];float e=sqrtf(l*l+q.y*q.y)-w[k];if(e<d){d=e;M=k==0?3:k==2?1:k==4?2:0;}}
  if(m)*m=M;return d*.95f;}
 if(F==11){V u=v(fabsf(p.x),p.y,p.z);
  d=ell(p,v(0,.40f,-.14f),v(.80f,.84f,.94f));
  d=sm(d,ell(p,v(0,-.16f,.20f),v(.64f,.70f,.62f)),.30f);
  d=sm(d,ell(p,v(0,-.72f,.42f),v(.23f,.16f,.20f)),.24f);                          // chin
  d=sm(d,ell(u,v(.33f,-.26f,.52f),v(.24f,.21f,.22f)),.18f);                       // cheeks
  d=-sm(-d,ell(u,v(.285f,.075f,.93f),v(.20f,.090f,.17f)),.13f);                   // orbits
  d=sm(d,ell(u,v(.285f,.045f,.69f),v(.130f,.066f,.080f)),.07f);                   // closed lids
  d=sm(d,cap(p,v(0,.16f,.76f),v(0,-.14f,.905f),.045f,.072f),.12f);                // bridge
  d=sm(d,ell(u,v(.070f,-.165f,.845f),v(.058f,.046f,.070f)),.055f);                // alae
  d=-sm(-d,ell(p,v(0,-.275f,.90f),v(.024f,.060f,.050f)),.035f);                   // philtrum
  d=sm(d,ell(u,v(.045f,-.375f,.775f),v(.095f,.034f,.062f)),.050f);                // upper lip
  d=sm(d,ell(p,v(0,-.440f,.765f),v(.100f,.040f,.064f)),.040f);                    // lower lip
  V e=v(u.x-.80f,p.y-.02f,p.z+.10f);float ca=.88f,sa=.47f;V q=v(e.x*ca-e.z*sa,e.y,e.x*sa+e.z*ca);
  float er=ell(q,v(0,.02f,0),v(.060f,.215f,.140f));er=-sm(-er,ell(q,v(.070f,.03f,.02f),v(.060f,.140f,.082f)),.035f);d=sm(d,er,.10f);
  d=sm(d,cap(p,v(0,-.55f,-.22f),v(0,-1.15f,-.28f),.31f,.33f),.24f);
  d=sm(d,ell(p,v(0,-1.60f,-.30f),v(1.06f,.40f,.46f)),.36f);
  if(m)*m=4;return d*.62f;}
 if(F==12){ // health card: two rounded glass plates, a chip and contactless arcs
  d=9;for(int k=0;k<2;k++){V q=k?v(p.x*.993f+p.y*.12f-.26f,p.y*.993f-p.x*.12f-.24f,p.z+.62f):p;
   float ax=fabsf(q.x)-1.58f+.17f,ay=fabsf(q.y)-1.0f+.17f;float e2=sqrtf(mx(ax,0)*mx(ax,0)+mx(ay,0)*mx(ay,0))+mn(mx(ax,ay),0)-.17f,z=fabsf(q.z)-.045f;
   float e=sqrtf(mx(e2,0)*mx(e2,0)+mx(z,0)*mx(z,0))+mn(mx(e2,z),0)-.03f;int mm=k?2:1;
   if(!k){float cx=fabsf(q.x+1.0f)-.17f,cy=fabsf(q.y-.12f)-.125f,cz=fabsf(q.z-.05f)-.05f;float c=sqrtf(mx(cx,0)*mx(cx,0)+mx(cy,0)*mx(cy,0)+mx(cz,0)*mx(cz,0))+mn(mx(cx,mx(cy,cz)),0)-.06f;e=mx(e,.02f-c);if(c<e){e=c;mm=3;}
    for(int i=0;i<3;i++){float r=.16f+.17f*i,X=q.x-.78f,Y=q.y-.12f,l=sqrtf(X*X+Y*Y),an=atan2f(Y,X),A0=.80f,D;if(fabsf(an)<A0)D=fabsf(l-r);else{float ex=X-r*cosf(A0),ey=fabsf(Y)-r*sinf(A0);D=sqrtf(ex*ex+ey*ey);}
     float g=sqrtf(D*D+(q.z-.085f)*(q.z-.085f))-.040f;if(g<e){e=g;mm=2;}}
    for(int i=0;i<2;i++){float l1=i?.45f:.78f;float g=cap(q,v(-1.18f,-.46f-.20f*i,.085f),v(-1.18f+l1,-.46f-.20f*i,.085f),.036f,.036f);if(g<e){e=g;mm=0;}}}
   if(e<d){d=e;M=mm;}}
  if(m)*m=M;return d*.9f;}
 if(F==13){ // network: a core, its validators, and the links between them
  float o=ln(p);d=fabsf(o-.62f)-.05f;M=0;float n=o-.34f;if(n<d){d=n;M=3;}
  for(int i=0;i<nb;i++){V c=BL[i],u=nm(c);float e=ln(sb(p,c))-BR[i];if(e<d){d=e;M=BM[i];}
   e=cap(p,ml(u,.64f),c,.040f,.034f);if(e<d-.01f)M=0;d=sm(d,e,.05f);
   if(i<7){V b=BL[(i+1)%7];e=cap(p,c,b,.026f,.026f);if(e<d-.01f)M=2;d=sm(d,e,.04f);}}
  if(m)*m=M;return d*.88f;}
 if(F==6){V c=v(.86f,.50f,.42f);float body=ln(v(p.x*.98f,p.y,p.z))-1.18f*(1+.035f*nz(ml(p,1.5f)));float k=.09f,g=.70f-ln(sb(p,c));float h=cl(.5f-.5f*(body-g)/k,0,1);d=mix(body,g,h)+k*h*(1-h);M=0;
  float b=ln(sb(p,v(.98f,.57f,.48f)))-.60f;if(b<d){d=b;M=3;}static const V sm_[5]={{-1.55f,.75f,.3f},{-1.25f,-1.0f,.5f},{1.55f,-.75f,.2f},{-.35f,1.42f,.2f},{.62f,-1.38f,.3f}};static const float r_[5]={.17f,.12f,.20f,.13f,.09f};for(int i=0;i<5;i++){float e=ln(sb(p,sm_[i]))-r_[i];if(e<d){d=e;M=i%2+1;}}
  if(m)*m=M;return d*.9f;}
 // segment lists
 if(!exact)return gs(p)*.85f;
 d=segs(p,m);return d*.9f;}
static V nrm(V p){float e=F>=7&&F<=9?.022f:F==11?.006f:.0014f;V n=v(0,0,0);static const float s[4][3]={{1,-1,-1},{-1,-1,1},{-1,1,-1},{1,1,1}};for(int i=0;i<4;i++){V k=v(s[i][0],s[i][1],s[i][2]);n=ad(n,ml(k,map(ad(p,ml(k,e)),0,1)));}return nm(n);}
/* studio: bright field ahead, softboxes, dark flags at the sides that draw the edges */
static V bg(float x,float y){V c=v(.955f,.962f,.965f);float a=expf(-((x-.35f)*(x-.35f)*1.3f+(y-.25f)*(y-.25f)*1.6f));c=ad(c,ml(v(.03f,.03f,.03f),a));
 float b=expf(-((x-.95f)*(x-.95f)*1.6f+(y+.55f)*(y+.55f)*2.2f));c=v(c.x+.010f*b,c.y-.035f*b,c.z-.060f*b);float e=expf(-((x-.05f)*(x-.05f)*2+(y+.75f)*(y+.75f)*2.4f));c=v(c.x-.075f*e,c.y-.018f*e,c.z+.008f*e);return c;}
static V env(V d){float f=-d.z;float x=d.x,y=d.y;V c=bg(x*1.6f+.35f,y*1.6f);
 float s=ss(.55f,-.35f,f);V dk=v(.20f,.34f,.42f);c=v(mix(c.x,dk.x,s*.82f),mix(c.y,dk.y,s*.82f),mix(c.z,dk.z,s*.82f));
 float w=expf(-((x+.75f)*(x+.75f)*5+(y+.45f)*(y+.45f)*4));c=v(c.x+.34f*w,c.y+.06f*w,c.z-.10f*w); // warm bounce
 float t=expf(-((x-.8f)*(x-.8f)*5+(y+.1f)*(y+.1f)*3));c=v(c.x-.18f*t,c.y+.05f*t,c.z+.12f*t); // cool bounce
 float k=ss(.62f,.80f,y)*ss(.75f,.45f,fabsf(x+.1f));c=ad(c,v(1.5f*k,1.5f*k,1.5f*k));
 float q=ss(.70f,.80f,-x)*ss(.5f,.2f,fabsf(y-.15f));c=ad(c,v(1.1f*q,1.12f*q,1.15f*q));return c;}
static const float AB[5][3]={{.26f,.10f,.07f},{.95f,.20f,.17f},{.98f,.50f,.16f},{.05f,.40f,1.0f},{.62f,.24f,.17f}};
static V Q(V a);static float mapw(V p);static V rotv(V a);
static float march(V o,V d,float s,float tm){float t=0;for(int i=0;i<260;i++){float e=s*mapw(ad(o,ml(d,t)));if(e<.0009f)return t;t+=e;if(t>tm)return -1;}return t;}
static float fres(float c,float n){float r=(n-1)/(n+1);r*=r;return r+(1-r)*powf(1-c,5);}
// frosted glass: soft wrapped light, glow through thin parts, no see-through
static void frost(V p,V N,V d,float*c){V q=Q(p),n=Q(N);
 float ao=1;for(int i=1;i<=5;i++){float h=.05f*i;ao-=mx(0,h-map(ad(q,ml(n,h)),0,1)*1.5f)*.62f/i;}ao=cl(ao,.30f,1);
 float th=0;for(int i=1;i<=4;i++){float h=.09f*i;th+=cl(-map(sb(q,ml(n,h)),0,1)*1.6f/h,0,1);}th=1-th/4;
 float key=cl(dt(N,nm(v(-.45f,.75f,.62f)))*.62f+.38f,0,1),fil=cl(dt(N,nm(v(.85f,.05f,.35f)))*.5f+.5f,0,1),f=powf(1-cl(-dt(d,N),0,1),3.2f);
 float sp=powf(mx(0,dt(N,nm(ad(nm(v(-.40f,.80f,.65f)),ml(d,-1))))),70.f);
 V a=v(.862f,.928f,.942f);float w=HL?reg(q,HL):0;w=w*w*(3-2*w);V am=v(1.0f,.735f,.430f);a=v(mix(a.x,am.x,w*.92f),mix(a.y,am.y,w*.92f),mix(a.z,am.z,w*.92f));
 float lx=fabsf(q.x),lid=.020f-.42f*(.115f*.115f-(lx-.285f)*(lx-.285f))*8.f*.55f;float ls=ss(.013f,.003f,fabsf(q.y-lid))*ss(.125f,.10f,fabsf(lx-.285f))*ss(.55f,.65f,q.z);
 float L=(.49f+.51f*key+.10f*fil)*mix(.50f,1,ao)*(1-.30f*ls);V sh=v(.66f,.86f,.97f);float k=1-ao;
 for(int i=0;i<3;i++){float al=((float*)&a)[i],s2=((float*)&sh)[i];float x=al*L*mix(1,s2,k)+.13f*th*al+.42f*f*(i==0?.93f:i==1?1.f:1.02f)+.15f*sp;c[i]=mn(x,1.05f);}}
static void trace(V o,V d,int ch,float x,float y,float*out){
 static const float I[3]={1.375f,1.395f,1.42f};float n=I[ch],w=1,L=0;int in=0,M=0;int hit=0;V D=d;
 for(int b=0;b<11;b++){
  float t=march(o,d,in?-1:1,in?6:14);
  if(t<0){if(!hit){V c=bg(x,y);*out=((float*)&c)[ch];return;}V c=env(d);L+=w*((float*)&c)[ch];w=0;break;}
  V p=ad(o,ml(d,t));V N=rotv(nrm(Q(p)));if(!in){map(Q(p),&M,1);hit=1;}else{N=ml(N,-1);w*=expf(-AB[M][ch]*t*1.15f);}
  float c=cl(-dt(d,N),0,1),e=in?n:1/n,k=1-e*e*(1-c*c);
  V rf=ad(d,ml(N,2*c));
  if(k<0){d=rf;o=ad(p,ml(N,.003f));continue;}
  if(!in){float f=fres(c,n);V ev=env(rf);float film=.5f+.5f*cosf(TAU*(1.6f*c+ch*.30f)+p.y*2.2f);float g=((float*)&ev)[ch]*(.86f+.30f*film);L+=w*f*g;w*=1-f;}
  d=nm(ad(ml(d,e),ml(N,e*c-sqrtf(k))));o=ad(p,ml(N,-.003f));in=!in;if(w<.01f)break;}
 if(w>.01f){V c=env(d);L+=w*((float*)&c)[ch];}*out=L;}
static float *img;static int nxt;static pthread_mutex_t mu=PTHREAD_MUTEX_INITIALIZER;
static V rotv(V a){float c=cosf(RZ),s=sinf(RZ);a=v(a.x*c-a.y*s,a.x*s+a.y*c,a.z);c=cosf(RX);s=sinf(RX);a=v(a.x,a.y*c-a.z*s,a.y*s+a.z*c);c=cosf(RY);s=sinf(RY);return v(a.x*c+a.z*s,a.y,-a.x*s+a.z*c);}
/* camera looks down -z; object rotation is applied inversely to the ray, env stays with the camera */
static V Q(V a){float c=cosf(-RY),s=sinf(-RY);a=v(a.x*c+a.z*s,a.y,-a.x*s+a.z*c);c=cosf(-RX);s=sinf(-RX);a=v(a.x,a.y*c-a.z*s,a.y*s+a.z*c);c=cosf(-RZ);s=sinf(-RZ);return v(a.x*c-a.y*s,a.x*s+a.y*c,a.z);}
static float mapw(V p){return map(Q(p),0,0);}
static void*wk(void*_){(void)_;for(;;){pthread_mutex_lock(&mu);int y=nxt++;pthread_mutex_unlock(&mu);if(y>=H)return 0;for(int x=0;x<W;x++){float a[3]={0,0,0};for(int s=0;s<AA*AA;s++){float px=(x+(s%AA+.5f)/AA)/H*2-(float)W/H,py=1-(y+(s/AA+.5f)/AA)/H*2;
   V d=nm(v((px-CX)/Z,(py-CY)/Z,-3.6f));V o=v(0,0,7);
   if(F==11){float t=march(o,d,1,14),q[3];if(t<0){V b=bg(px,py);q[0]=b.x;q[1]=b.y;q[2]=b.z;}else{V p=ad(o,ml(d,t));frost(p,rotv(nrm(Q(p))),d,q);}for(int c=0;c<3;c++)a[c]+=q[c];}else for(int c=0;c<3;c++){float r;trace(o,d,c,px,py,&r);a[c]+=r;}}for(int c=0;c<3;c++)img[(y*W+x)*3+c]=a[c]/(AA*AA);}}}
static void*gw(void*_){long t=(long)_;for(int k=t;k<GN;k+=2)for(int j=0;j<GN;j++)for(int i=0;i<GN;i++){float f=2*GB/(GN-1);grid[(k*GN+j)*GN+i]=segs(v(i*f-GB,j*f-GB,k*f-GB),0);}return 0;}
static unsigned sd=9;static float R(){sd=sd*1664525+1013904223;return (sd>>8)/16777216.f;}
static void curve(V(*f)(float),int n,float r,int(*mt)(float)){for(int i=0;i<n;i++){float a=(float)i/n,b=(float)(i+1)/n;sg[ns++]=(S){f(a),f(b),r,r,mt(a)};}ncv=ns;}
static V fr(float t){float a=t*TAU;return v(1.36f*sinf(2*a)+.40f*sinf(5*a),1.02f*cosf(3*a)+.25f*sinf(2*a),.85f*sinf(3*a+.6f)+.30f*cosf(4*a));}static int mr(float t){return t<.34f?0:t<.67f?1:2;}
static V fx(float t){float tw=1.7f;if(t>=.42f&&t<=.58f){float u=(t-.42f)/.16f,a=tw*TAU+u*2.5f,b=sinf(u*3.14159f);return v(1.05f+1.0f*b,.46f*cosf(a)*(1+.9f*b)+.15f*b,.46f*sinf(a)*(1+.9f*b));}float s=t<.5f?t/.42f:(1-t)/.42f,a=s*tw*TAU+(t<.5f?0:2.5f);return v(-2.05f+s*3.1f,.46f*cosf(a),.46f*sinf(a));}static int ma(float t){return t<.42f?0:t>.58f?1:3;}
static V fc(float t){float a=t*TAU,b=a*15;return v((1.42f+.20f*cosf(b))*cosf(a),(1.42f+.20f*cosf(b))*sinf(a),.20f*sinf(b));}static int mc(float t){return t>.04f&&t<.17f?3:0;}
static V fi(float t){float a=.9f+t*1.9f;return v(.88f*cosf(a),.88f*sinf(a),0);}static V fj(float t){float a=3.4f+t*1.7f;return v(.88f*cosf(a),.88f*sinf(a),0);}static int m1(float t){return 1;}static int m2(float t){return 2;}
static void grow(V p,float a,float b,float l,int d){V q=ad(p,v(l*cosf(a)*cosf(b),l*sinf(a),l*sinf(b)*cosf(a)));float r=.135f*powf(.76f,d);sg[ns++]=(S){p,q,r,r*.76f,d<2?0:d<4?1:2};if(d<4){for(int i=0;i<2;i++)grow(q,a*.72f+(i-.5f)*(1.05f-d*.07f)+(R()-.5f)*.25f,b+(R()-.5f)*1.5f,l*.80f,d+1);}else{sg[ns++]=(S){q,ad(q,v(.001f,0,0)),.095f,.095f,R()<.2f?3:0};}}
int main(int c,char**a){ // form W H AA zoom cx cy rx ry rz t0 nframes total
 F=atoi(a[1]);W=atoi(a[2]);H=atoi(a[3]);AA=atoi(a[4]);Z=atof(a[5]);CX=atof(a[6]);CY=atof(a[7]);RX=atof(a[8]);RY=atof(a[9]);RZ=atof(a[10]);HL=c>14?atoi(a[14]):0;int f0=atoi(a[11]),nf=atoi(a[12]),tot=atoi(a[13]);
 if(F==1)for(nb=0;nb<18;){V p=v(R()*2.6f-1.3f,R()*2.6f-1.3f,R()*2-1);float r=.055f+.09f*R();float l=ln(p);if(l+r>1.26f||ln(sb(p,v(.16f,.1f,0)))-r<.68f)continue;int ok=1;for(int i=0;i<nb;i++)if(ln(sb(p,BL[i]))<r+BR[i]+.07f)ok=0;if(!ok)continue;BL[nb]=p;BR[nb]=r;BM[nb++]=nb%6==0?3:nb%2+1;}
 if(F==4){sd=5;for(nb=0;nb<27;){int k=nb%3;float x=(int)(R()*5-2.001f)*.44f,z=(int)(R()*5-2.001f)*.44f;V p=v(x,(k-1)*.62f,z);int ok=1;for(int i=0;i<nb;i++)if(ln(sb(p,BL[i]))<.3f)ok=0;if(!ok)continue;BL[nb]=p;BR[nb]=.125f+.05f*R();BM[nb]=nb%7==0?3:nb%2+1;nb++;}}
 if(F==13)for(nb=0;nb<11;nb++){if(nb<7){float t=nb*TAU/7;BL[nb]=v(1.62f*cosf(t),.34f*sinf(t*2+.6f),1.50f*sinf(t));BR[nb]=.20f+.06f*(nb%3);BM[nb]=nb%3==0?1:nb%3==1?0:2;}
  else{static const V e[4]={{.35f,1.35f,.25f},{-.75f,1.10f,-.55f},{-.30f,-1.35f,.30f},{.90f,-1.05f,-.35f}};BL[nb]=e[nb-7];BR[nb]=.15f+.03f*(nb%2);BM[nb]=nb==8?3:1;}}
 if(F>=7&&F<=10){grid=malloc(sizeof(float)*GN*GN*GN);
  if(F==7){curve(fr,150,.135f,mr);K=.02f;for(int i=0;i<30;i++){float t=(i+.5f)/30;V p=fr(t);V q=ml(p,.70f);sg[ns++]=(S){p,q,.045f,.045f,i%6==0?3:2};sg[ns++]=(S){q,ad(q,v(.001f,0,0)),.078f,.078f,i%6==0?3:2};}}
  if(F==8){curve(fx,150,.125f,ma);K=.05f;for(int i=0;i<15;i++){float t=.42f*(i+.5f)/15;V p=fx(t),q=fx(1-t),h=ml(ad(p,q),.5f);sg[ns++]=(S){p,h,.052f,.05f,2};sg[ns++]=(S){h,q,.05f,.052f,i%4==1?3:2};}}
  if(F==9){curve(fc,520,.072f,mc);curve(fi,20,.085f,m1);curve(fj,20,.085f,m2);K=.02f;}
  if(F==10){sd=33;K=.05f;grow(v(-2.0f,0,0),.0f,0,1.02f,0);}
  pthread_t h[2];for(long i=0;i<2;i++)pthread_create(h+i,0,gw,(void*)i);for(int i=0;i<2;i++)pthread_join(h[i],0);}
 img=malloc(sizeof(float)*3*W*H);unsigned char*o=malloc(3*W*H);
 for(int f=f0;f<f0+nf;f++){T=(float)f/tot;nxt=0;pthread_t h[2];for(int i=0;i<2;i++)pthread_create(h+i,0,wk,0);for(int i=0;i<2;i++)pthread_join(h[i],0);
  for(int i=0;i<3*W*H;i++){float x=img[i];x=x<.93f?x:.93f+.07f*(1-expf(-(x-.93f)*9.f));o[i]=cl(x,0,1)*255+.5f;}fwrite(o,1,3*W*H,stdout);fflush(stdout);}
}
