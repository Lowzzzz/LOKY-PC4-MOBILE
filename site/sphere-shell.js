/* LOKY PC4 Mobile · Esfera de metal líquido (la misma de LOKY PC) en lugar de la mascota.
   Mantiene la API que usa el menú (window.LokyMobilePet: renderSection, openMenu, resolveState…)
   para que Funciones, Ajustes, la activación y la conversación sigan igual. */
(() => {
  'use strict';
  const VERSION='0.6.2-metal-sphere4-lugares1';
  const $=id=>document.getElementById(id);
  const features=window.LOKY_PC4_FEATURES,live=window.LOKY_PC4_LIVE;
  const stage=document.querySelector('.pet-stage'),canvas=$('lokyMetal'),status=$('petStatus');
  const menu=$('petMenu'),content=$('petMenuContent'),activation=$('activationPanel');
  const integrated=document.body.dataset.petMode==='integrated';
  const parking=document.createElement('div');parking.hidden=true;document.body.append(parking);parking.append(activation);

  // ── Ajustes de la esfera (los mismos de LOKY PC: acabado, púas, brillo, gotas) ──
  const STORE='loky.mobile.metal.settings';
  const DEFAULTS={finish:0,spikes:.7,glow:.6,drops:true};
  let settings={...DEFAULTS};
  try{Object.assign(settings,JSON.parse(localStorage.getItem(STORE)||'{}'));}catch{}
  const save=()=>{try{localStorage.setItem(STORE,JSON.stringify(settings));}catch{}};

  // ── Estados de la conversación → color y energía de la esfera ──
  const LOOK={
    IDLE:{c:[57,169,255],e:.14,s:1},
    LISTENING:{c:[66,215,255],e:.32,s:1.15},
    THINKING:{c:[153,108,255],e:.42,s:1.5},
    SPEAKING:{c:[70,230,196],e:.55,s:1.35},
    RECONNECTING:{c:[255,185,74],e:.3,s:1.2},
    ERROR:{c:[255,96,110],e:.2,s:.8},
    SILENCED:{c:[120,130,150],e:.06,s:.55},
  };
  function resolveState(){
    if(features?.silenced)return 'SILENCED';
    const s=live?.state,label=($('conversationState')?.textContent||'').trim().toUpperCase();
    if(/RECONECTANDO|CONECTANDO/.test(label))return 'RECONNECTING';
    if(label==='NO CONECTADO')return 'ERROR';
    if(s?.userSpeaking)return 'LISTENING';
    if(s?.playing?.size>0||label==='LOKY HABLANDO')return 'SPEAKING';
    if(label==='PENSANDO')return 'THINKING';
    return s?.desired&&s?.setupReady?'LISTENING':'IDLE';
  }

  // ── Render WebGL2 (sombreador portado de app/gpu/metal-sphere.js de LOKY PC) ──
  const VS=`#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
  const FS=`#version 300 es
precision highp float;
uniform vec2 CEN;uniform float T,E,SPK,GLW,DROPS,FIN,SC,STEP;uniform vec3 C,SQ;uniform vec3 D[42];uniform vec4 CUR;out vec4 O;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm3(vec3 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*n3(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float body(vec3 p){
 float r0=length(p);if(r0>2.2)return r0-1.68;
 vec3 q=p;q.xz*=rot(T*.18);q.yz*=rot(T*.07);
 float r=length(q);vec3 n=q/max(r,1e-4);
 float wob=(fbm3(q*1.5+vec3(0,T*.25,0))-.5)*.15;
 float d1=-1.,d2=-1.;int i1=0,i2=0;
 for(int i=0;i<42;i++){float d=dot(n,D[i]);if(d>d1){d2=d1;i2=i1;d1=d;i1=i;}else if(d>d2){d2=d;i2=i;}}
 float s1=pow(1.-smoothstep(0.,.31,sqrt(max(0.,2.*(1.-d1)))),1.35);
 float s2=pow(1.-smoothstep(0.,.31,sqrt(max(0.,2.*(1.-d2)))),1.35);
 s1*=.85+.15*sin(T*3.+float(i1)*1.7);s2*=.85+.15*sin(T*3.+float(i2)*1.7);
 float m=log(exp(7.*s1)+exp(7.*s2))/7.-.099;
 float spike=max(m,0.)*(.05+SPK*(.24+E*.52));
 float ripple=sin(n.y*14.-T*7.)*.012*E;
 return r-1.-wob-spike-ripple;}
// Gota del dedo: se aplasta un poco al moverse rápido y se funde con la esfera como líquido.
float bead(vec3 p){vec3 q=p-CUR.xyz;vec2 n=SQ.yz;q.xy=vec2(dot(q.xy,n),dot(q.xy,vec2(-n.y,n.x)));
 vec3 r=CUR.w*vec3(1.-SQ.x,1.+SQ.x*.55,1.+SQ.x*.3);float k0=length(q/r),k1=length(q/(r*r));return k0*(k0-1.)/max(k1,1e-5);}
float map(vec3 p){
 float d=length(p)<2.6?body(p):length(p)-1.68;
 if(DROPS>.5){for(int i=0;i<3;i++){float fi=float(i),a=T*(.55+fi*.17)+fi*2.094;
  vec3 c=vec3(cos(a)*1.55,sin(a*1.3+fi)*.45,sin(a)*1.55);c.xy*=rot(.4);
  float rr=.13+.03*sin(T*2.+fi);d=smin(d,length(p-c)-rr,.42);}}
 if(CUR.w>0.)d=smin(d,bead(p),max(1e-3,.34*clamp(CUR.w*14.,0.,1.)));
 return d;}
bool near(vec3 ro,vec3 rd,vec3 c,float r){vec3 o=ro-c;float b=dot(o,rd);return b*b-(dot(o,o)-r*r)>0.;}
// Distancia a la que el rayo entra a una esfera (para no gastar pasos en el espacio vacío).
float enter(vec3 ro,vec3 rd,vec3 c,float r){vec3 o=ro-c;float b=dot(o,rd),h=b*b-(dot(o,o)-r*r);return h>0.?-b-sqrt(h):1e5;}
vec3 env(vec3 d){
 vec3 c=mix(vec3(.01,.014,.03),vec3(.07,.09,.14),smoothstep(-.6,.7,d.y));
 c+=vec3(1.)*smoothstep(.78,.96,dot(d,normalize(vec3(.15,1.,.25))))*2.6;
 c+=mix(C,vec3(1.),.65)*smoothstep(.9,.988,dot(d,normalize(vec3(.95,.3,.55))))*2.8;
 c+=vec3(.9,.95,1.)*smoothstep(.93,.99,dot(d,normalize(vec3(-.9,.45,.2))))*1.4;
 c+=C*pow(max(dot(d,normalize(vec3(-.7,-.35,.55))),0.),4.)*1.3;
 c+=C*.28*exp(-pow(d.y*6.,2.));
 return c;}
void main(){
 vec2 uv=(gl_FragCoord.xy-CEN)/SC;vec3 ro=vec3(0,.05,4.2),rd=normalize(vec3(uv,-.95));
 bool any=near(ro,rd,vec3(0),2.35)||(CUR.w>0.&&near(ro,rd,CUR.xyz,CUR.w*1.8+.36));
 if(!any){O=vec4(0.);return;}
 float t=max(1.5,min(enter(ro,rd,vec3(0),2.35),CUR.w>0.?enter(ro,rd,CUR.xyz,CUR.w*1.8+.36):1e5)-.02);bool hit=false;
 for(int i=0;i<64;i++){float h=map(ro+rd*t);if(h<.0015*t){hit=true;break;}t+=h*STEP;if(t>7.)break;}
 if(!hit){O=vec4(0.);return;}
 vec3 p=ro+rd*t;const vec2 k=vec2(1,-1);const float ee=.003;
 // Normal con 4 muestras (tetraedro) en vez de 6: mismo resultado, menos trabajo.
 vec3 n=normalize(k.xyy*map(p+k.xyy*ee)+k.yyx*map(p+k.yyx*ee)+k.yxy*map(p+k.yxy*ee)+k.xxx*map(p+k.xxx*ee));
 vec3 rf=reflect(rd,n);float fr=pow(1.-max(dot(n,-rd),0.),5.);
 float ao=clamp(map(p+n*.09)/.09,0.,1.);ao=.35+.65*ao;
 vec3 R1=env(rf),col;
 vec3 film=.5+.5*cos(6.2831*(fr*1.8+dot(n,vec3(.3,.5,.2))*.6+vec3(0.,.33,.67)+T*.04));
 if(FIN<.5)col=R1*mix(vec3(.82,.86,.92),C,.22)*mix(.6,1.,fr);
 else if(FIN<1.5)col=R1*mix(.09,1.,fr)+vec3(.006);
 else col=R1*mix(C,vec3(1.),.15)*1.15*mix(.55,1.,fr);
 col+=film*fr*(.35+.25*float(FIN>.5&&FIN<1.5));
 col*=ao;
 float crev=1.-ao;col+=C*crev*crev*(.4+E*2.2)*GLW*2.*max(dot(n,-rd),0.);
 col+=C*fr*.35;
 col=1.-exp(-col*1.25);col=pow(col,vec3(.95));
 O=vec4(col,1.);}`;

  const DIRS=(()=>{const t=(1+Math.sqrt(5))/2,V=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]];
    const nz=v=>{const l=Math.hypot(...v);return v.map(x=>x/l);};const out=V.map(nz);
    for(let i=0;i<12;i++)for(let j=i+1;j<12;j++){const d=Math.hypot(V[i][0]-V[j][0],V[i][1]-V[j][1],V[i][2]-V[j][2]);if(Math.abs(d-2)<1e-6)out.push(nz(V[i].map((x,k)=>x+V[j][k])));}
    return new Float32Array(out.flat());})();
  const JIT=new Float32Array(DIRS.length);

  let gl=null,U={},ok=false;
  try{
    gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,powerPreference:'high-performance'});
    if(!gl)throw Error('webgl2_unavailable');
    const mk=(t,s)=>{const sh=gl.createShader(t);gl.shaderSource(sh,s);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh)||'shader_error');return sh;};
    const P=gl.createProgram();gl.attachShader(P,mk(gl.VERTEX_SHADER,VS));gl.attachShader(P,mk(gl.FRAGMENT_SHADER,FS));gl.linkProgram(P);
    if(!gl.getProgramParameter(P,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(P)||'link_error');
    gl.useProgram(P);
    for(const n of ['CEN','SC','T','E','SPK','GLW','DROPS','FIN','C','SQ','D','CUR','STEP'])U[n]=gl.getUniformLocation(P,n);
    const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);const l=gl.getAttribLocation(P,'p');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();ok=false;stage.classList.add('metal-fallback');});
    ok=true;
  }catch(error){console.warn('LOKY esfera:',error.message);stage.classList.add('metal-fallback');}

  // ── Estado animado ──
  let state='IDLE',color=[...LOOK.IDLE.c],energy=.14,speed=1,clock=0,last=0,raf=0;
  let pulse=0,quality=1,frameAvg=16,frames=0,lastStatus='';
  // Arrastre: la esfera sigue al dedo con un resorte y vuelve al centro al soltar.
  const off={x:0,y:0,vx:0,vy:0};let drag=null;
  // Gota del dedo (igual que la gota del puntero en LOKY PC).
  const finger={x:0,y:0,on:false,r:0,vx:0,vy:0};const squash={q:0,nx:1,ny:0};

  function announce(text){if(text!==lastStatus){status.textContent=text;lastStatus=text;}}
  function view(){
    const w=stage.clientWidth,h=stage.clientHeight,m=Math.min(w,h);
    return {w,h,cx:w/2+off.x,cy:h*.47+off.y,sc:m*1.18};
  }
  // Resolución interna: el metal es liso, así que se dibuja a ~70 % y el navegador lo agranda sin que se note.
  const BASE_SCALE=.72;
  function resize(){
    const dpr=Math.min(2,window.devicePixelRatio||1)*BASE_SCALE*quality;
    const w=Math.max(1,Math.round(stage.clientWidth*dpr)),h=Math.max(1,Math.round(stage.clientHeight*dpr));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    return dpr;
  }
  // Cuadros por segundo: 60 cuando conversa o la tocas; 30 en reposo (se mueve lento, se ve igual de fluido).
  // En iPhones con pantalla de 120 Hz también se limita a 60: es la mitad del trabajo.
  let lastDraw=0;
  function active(){return drag||finger.r>.02||pulse>0||state==='SPEAKING'||state==='LISTENING'||state==='THINKING'||Math.abs(off.x)+Math.abs(off.y)>.5;}
  function frame(now){
    raf=0;
    const minGap=active()?15.5:32;
    if(lastDraw&&now-lastDraw<minGap){schedule();return;}
    lastDraw=now;
    // En segundo plano, en Sismos o con una ventana de pantalla completa encima, la esfera no se dibuja.
    if(document.hidden||document.querySelector('.loky-seismic-mode')||$('app')?.inert){last=0;schedule(400);return;}
    const dt=last?Math.min(.05,(now-last)/1000):.016;last=now;
    // Calidad adaptable: baja la resolución si el iPhone no llega a ~40 cuadros por segundo.
    frameAvg=frameAvg*.92+dt*1000*.08;frames++;
    const budget=active()?20:38;
    if(frames>40&&frames%30===0){if(frameAvg>budget&&quality>.6)quality=Math.max(.6,quality-.1);else if(frameAvg<budget*.8&&quality<1)quality=Math.min(1,quality+.05);}
    const next=resolveState();if(next!==state){state=next;announceState();}
    const look=LOOK[state]||LOOK.IDLE,k=1-Math.exp(-dt*4);
    for(let i=0;i<3;i++)color[i]+=(look.c[i]-color[i])*k;
    let target=look.e;
    if(state==='SPEAKING')target+=.32*Math.abs(Math.sin(clock*7.3)*Math.sin(clock*3.1+1.7));
    if(state==='LISTENING'&&live?.state?.userSpeaking)target+=.25+.12*Math.sin(clock*9);
    pulse=Math.max(0,pulse-dt*1.4);target+=pulse*.7;
    energy+=(Math.min(1.2,target)-energy)*(1-Math.exp(-dt*6));
    speed+=(look.s-speed)*k;clock+=dt*speed;
    if(!drag){off.vx+=(-off.x*42-off.vx*9)*dt;off.vy+=(-off.y*42-off.vy*9)*dt;off.x+=off.vx*dt;off.y+=off.vy*dt;}
    finger.r+=((finger.on?1:0)-finger.r)*(1-Math.exp(-dt*(finger.on?14:9)));
    const spd=Math.hypot(finger.vx,finger.vy);squash.q+=(Math.min(.35,spd/2600)-squash.q)*(1-Math.exp(-dt*10));
    if(spd>40){squash.nx=finger.vx/spd;squash.ny=-finger.vy/spd;}
    finger.vx*=Math.exp(-dt*8);finger.vy*=Math.exp(-dt*8);
    if(ok)draw();
    schedule();
  }
  function draw(){
    const dpr=resize(),v=view(),H=stage.clientHeight;
    gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(U.CEN,v.cx*dpr,(H-v.cy)*dpr);gl.uniform1f(U.SC,v.sc*dpr);gl.uniform1f(U.T,clock);gl.uniform1f(U.E,energy);
    gl.uniform1f(U.SPK,settings.spikes);gl.uniform1f(U.GLW,settings.glow);gl.uniform1f(U.DROPS,settings.drops?1:0);gl.uniform1f(U.FIN,settings.finish);gl.uniform1f(U.STEP,.58);
    const dim=state==='SILENCED'?.55:1;gl.uniform3f(U.C,color[0]/255*dim,color[1]/255*dim,color[2]/255*dim);
    const kk=4.2/.95/v.sc;
    if(finger.r>.02)gl.uniform4f(U.CUR,(finger.x-v.cx)*kk,(v.cy-finger.y)*kk+.05,0,26*kk*finger.r);else gl.uniform4f(U.CUR,0,0,0,0);
    gl.uniform3f(U.SQ,squash.q,squash.nx,squash.ny);
    for(let i=0;i<42;i++){const x=DIRS[i*3]+.035*Math.sin(clock*2.1+i),y=DIRS[i*3+1]+.035*Math.cos(clock*1.7+i*1.3),z=DIRS[i*3+2]+.035*Math.sin(clock*1.3+i*.7),l=Math.hypot(x,y,z);JIT[i*3]=x/l;JIT[i*3+1]=y/l;JIT[i*3+2]=z/l;}
    gl.uniform3fv(U.D,JIT);gl.drawArrays(gl.TRIANGLES,0,3);
  }
  let timer=0;
  function schedule(delay=0){if(raf||timer)return;if(delay){timer=setTimeout(()=>{timer=0;schedule();},delay);return;}raf=requestAnimationFrame(frame);}
  function announceState(){
    if(state==='SILENCED')announce('En silencio · toca Volver a hablar');
    else if(state==='LISTENING')announce('Te escucho');
    else if(state==='THINKING')announce('Estoy pensando…');
    else if(state==='SPEAKING')announce('Hablando contigo');
    else if(state==='IDLE')announce('Toca la esfera · arrástrala con el dedo');
  }

  // ── Toque y arrastre ──
  const local=e=>{const r=stage.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];};
  stage.addEventListener('pointerdown',e=>{
    if(e.button!==0||e.target.closest('button,input,a'))return;
    const [x,y]=local(e),v=view(),onSphere=Math.hypot(x-v.cx,y-v.cy)<v.sc*.3;
    drag={id:e.pointerId,x,y,ox:off.x,oy:off.y,moved:false,onSphere,t:performance.now()};
    finger.x=x;finger.y=y;finger.on=!onSphere;finger.vx=finger.vy=0;
    try{stage.setPointerCapture(e.pointerId);}catch{}
  });
  stage.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const [x,y]=local(e),dx=x-drag.x,dy=y-drag.y;
    if(Math.hypot(dx,dy)>6)drag.moved=true;
    const dt=Math.max(.008,(performance.now()-(drag.lt||drag.t))/1000);drag.lt=performance.now();
    finger.vx=(x-finger.x)/dt;finger.vy=(y-finger.y)/dt;finger.x=x;finger.y=y;
    if(drag.onSphere&&drag.moved){off.x=drag.ox+dx*.85;off.y=drag.oy+dy*.85;off.vx=off.vy=0;}
    schedule();
  });
  function release(e){
    if(!drag||drag.id!==e.pointerId)return;
    const tap=!drag.moved&&e.type==='pointerup'&&drag.onSphere;drag=null;finger.on=false;
    if(tap)act('saludar');
  }
  stage.addEventListener('pointerup',release);stage.addEventListener('pointercancel',release);
  stage.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();act('saludar');}});

  async function act(action){
    pulse=action==='reposo'?0:1;
    if(action==='saludar')announce('¡Hola!');
    schedule();
    return {executed:true,verified:true,action,evidence:{scope:'mobile_viewport',status:'sphere_pulse'}};
  }
  function stop(){pulse=0;off.vx=off.vy=0;}

  // ── Menú (misma estructura; Mascota/Cuidados/Tienda se reemplazan por Esfera) ──
  const button=(text,callback,cls='glass-button')=>{const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=text;b.onclick=callback;return b;};
  const grid=()=>{const g=document.createElement('div');g.className='pet-grid';content.append(g);return g;};
  const paragraph=(text,className='')=>{const p=document.createElement('p');p.className=className;p.textContent=text;content.append(p);return p;};
  function closeMenu(){menu.close();$('petMenuButton').setAttribute('aria-expanded','false');$('petMenuButton').focus();}
  function openMenu(section='home'){if(window.LokyNavigation)return window.LokyNavigation.open(section);renderTab(section);if(!menu.open)menu.showModal();$('petMenuButton').setAttribute('aria-expanded','true');}
  $('petMenuButton').onclick=()=>openMenu();$('petMenuClose').onclick=closeMenu;
  menu.addEventListener('close',()=>{$('petMenuButton').setAttribute('aria-expanded','false');parking.append(activation);});
  menu.addEventListener('click',event=>{if(event.target===menu){const r=menu.getBoundingClientRect();if(event.clientY<r.top||event.clientX<r.left||event.clientX>r.right)closeMenu();}});
  for(const b of menu.querySelectorAll('[data-tab]'))b.onclick=()=>window.LokyNavigation?window.LokyNavigation.open(b.dataset.tab):renderTab(b.dataset.tab);

  function slider(label,key,min,max,step){
    const wrap=document.createElement('label');wrap.className='metal-slider';
    const name=document.createElement('span');name.textContent=label;
    const input=document.createElement('input');input.type='range';input.min=min;input.max=max;input.step=step;input.value=settings[key];
    input.oninput=()=>{settings[key]=Number(input.value);save();pulse=Math.max(pulse,.35);schedule();};
    wrap.append(name,input);content.append(wrap);return input;
  }
  function renderTab(next){
    menu.dataset.mode=next;parking.append(activation);content.replaceChildren();
    for(const b of menu.querySelectorAll('[data-tab]'))b.setAttribute('aria-selected',String(b.dataset.tab===next));
    if(next==='actions'){
      paragraph('La misma esfera de metal líquido de LOKY PC. Cambia de color con la conversación: azul en reposo, celeste cuando te escucha, violeta cuando piensa y verde agua cuando habla.');
      paragraph('Acabado','eyebrow');
      const g=grid();const names=['Plata','Espejo','Color'];const finishButtons=[];
      names.forEach((n,i)=>{const b=button(n,()=>{settings.finish=i;save();finishButtons.forEach((x,j)=>x.setAttribute('aria-pressed',String(j===i)));pulse=.6;schedule();});b.setAttribute('aria-pressed',String(settings.finish===i));finishButtons.push(b);g.append(b);});
      slider('Púas','spikes',0,1,.05);
      slider('Brillo','glow',0,1,.05);
      const g2=grid();
      const drops=button(settings.drops?'Gotas: sí':'Gotas: no',()=>{settings.drops=!settings.drops;save();drops.textContent=settings.drops?'Gotas: sí':'Gotas: no';schedule();});g2.append(drops);
      g2.append(button('Valores originales',()=>{settings={...DEFAULTS};save();renderTab('actions');}));
      paragraph('Toca la esfera para que reaccione, arrástrala con el dedo o desliza el dedo cerca de ella: se forma una gota de metal que se funde con la esfera.','pet-notice');
    }else{
      const g=grid();const open=fn=>()=>{closeMenu();fn?.();};
      g.append(button('Configuración',open(()=>document.querySelector('.feature-settings')?.click())),button('Memorias y agenda',open(()=>document.querySelector('.feature-memory')?.click())),button('Aprender idiomas',open(()=>window.LOKY_PC4_LANGUAGE_TUTOR?.open())),button('Sismos / volver',open(()=>window.LOKY_PC4_SEISMIC?.toggle())),button('Alarmas',open(()=>window.LOKY_PC4_PLANNER?.open('alarm'))),button('Transcripción',()=>showTranscript()));
      paragraph('Pedirle algo a la PC','eyebrow');
      const form=document.createElement('form');form.className='pet-command';
      const input=document.createElement('input');input.placeholder='Ej.: apaga la TV, pon música, mándame la factura';input.maxLength=300;input.setAttribute('aria-label','Pedido para LOKY en la PC');
      const send=button('Enviar',null);send.type='submit';form.append(input,send);content.append(form);
      const out=paragraph('LOKY en la PC lo hace con sus herramientas y te contesta aquí. También puedes pedírselo hablando.','pet-section-status');
      form.onsubmit=async e=>{e.preventDefault();const text=input.value.trim();if(!text)return;send.disabled=true;out.textContent='Enviando a la PC…';
        try{const r=await askPc(text,ms=>{out.textContent='LOKY en la PC está trabajando… '+Math.round(ms/1000)+' s';});out.textContent=r.reply;if(r.ok)input.value='';}
        catch(err){out.textContent=err.message;}finally{send.disabled=false;}};
      paragraph('Conectar conversación');content.append(activation);if(activation.classList.contains('hidden'))paragraph('Dispositivo activado en este navegador. Inicia o termina la sesión desde Hablar con LOKY.');
      paragraph('Tu acceso y tus funciones de LOKY permanecen en esta app.','pet-notice');
    }
  }
  function showTranscript(){parking.append(activation);content.replaceChildren();paragraph('Transcripción de esta sesión');paragraph('Tú: '+$('userTranscript').textContent);paragraph('LOKY: '+$('lokyTranscript').textContent);content.append(button('Volver a funciones',()=>renderTab('tools')));}
  $('petConnect').onclick=()=>openMenu('tools');
  $('petStop').onclick=stop;
  $('petSilence').onclick=()=>{features.silenced?features.resume():features.silence();sync();};

  function sync(){
    $('petConnection').textContent=live?.state?.desired&&live?.state?.setupReady?'CONECTADO':integrated?'MOBILE':'VISTA PREVIA';
    const silenced=!!features?.silenced;$('petSilence').setAttribute('aria-pressed',String(silenced));$('petSilence').textContent=silenced?'Volver a hablar':'Silencio';
    $('petConnect').classList.toggle('hidden',!$('talkButton').classList.contains('hidden'));
    canvas.dataset.state=state;canvas.dataset.quality=quality.toFixed(2);
  }
  new MutationObserver(sync).observe($('talkButton'),{attributes:true,attributeFilter:['class']});
  new MutationObserver(sync).observe($('conversationState'),{childList:true,subtree:true,characterData:true});
  setInterval(sync,250);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){drag=null;finger.on=false;}else schedule();});
  new ResizeObserver(()=>schedule()).observe(stage);

  // ── Controlar la PC desde el iPhone: el pedido va a la nube, LOKY en la PC lo hace y devuelve la respuesta ──
  const cap=()=>{try{return localStorage.getItem('loky_pc4_device_capability_v1')||'';}catch{return '';}};
  async function pcApi(body){
    const r=await fetch((window.LOKY_CLOUD_BASE||'')+'/pc',{method:'POST',headers:{'content-type':'application/json','x-loky-device':cap()},body:JSON.stringify(body),cache:'no-store'});
    const j=await r.json().catch(()=>({}));
    if(r.status===403)throw new Error('Solo el iPhone Owner puede pedirle cosas a la PC.');
    if(!r.ok||!j.ok)throw new Error(j.error||('HTTP_'+r.status));
    return j;
  }
  async function askPc(text,onWait){
    const sent=await pcApi({action:'ask',text});
    if(sent.offline)return {ok:false,reply:'La PC está apagada o LOKY está cerrado en la PC, así que no puedo hacerlo ahora.'};
    const t0=Date.now();
    while(Date.now()-t0<75000){
      await new Promise(r=>setTimeout(r,1500));onWait?.(Date.now()-t0);
      const j=await pcApi({action:'result',id:sent.id});
      if(j.done)return {ok:true,reply:j.reply||'Listo, ya lo hice en la PC.'};
    }
    return {ok:false,reply:'La PC no contestó a tiempo. Puede que LOKY en la PC esté ocupado; inténtalo otra vez.'};
  }
  window.LokyMobilePc={ask:askPc,status:()=>pcApi({action:'status'})};

  // ── Diagnóstico de la conversación: envía a la nube de LOKY (Cloudflare) qué pasa con la conexión a
  // Gemini en este celular (abre, configura, cierra, errores). Sin audio, sin texto de la conversación ni claves.
  const DIAG={sent:0,queue:[],timer:0,t0:Date.now()};
  function diag(event,detail){
    if(DIAG.sent>=150)return;
    DIAG.queue.push({t:Math.round((Date.now()-DIAG.t0)/100)/10,e:event,d:detail==null?undefined:String(detail).slice(0,300)});
    if(!DIAG.timer)DIAG.timer=setTimeout(flushDiag,2500);
  }
  function flushDiag(){
    DIAG.timer=0;const cap=(()=>{try{return localStorage.getItem('loky_pc4_device_capability_v1')||'';}catch{return '';}})();
    if(!cap||!DIAG.queue.length||!window.LOKY_CLOUD_BASE){DIAG.queue.length=0;return;}
    const events=DIAG.queue.splice(0,40);DIAG.sent+=events.length;
    const ac=window.LOKY_PC4_LIVE?.state;
    fetch(window.LOKY_CLOUD_BASE+'/diag',{method:'POST',keepalive:true,headers:{'content-type':'application/json','x-loky-device':cap},
      body:JSON.stringify({v:VERSION,ua:navigator.userAgent.slice(0,120),standalone:!!navigator.standalone,label:$('conversationState')?.textContent,desired:!!ac?.desired,setupReady:!!ac?.setupReady,events})}).catch(()=>{});
  }
  for(const kind of ['warn','error']){const orig=console[kind].bind(console);console[kind]=(...args)=>{try{const text=args.map(x=>x instanceof Error?(x.name+': '+x.message):typeof x==='object'?JSON.stringify(x):String(x)).join(' ');if(/LOKY|Live|audio|mic|token|socket|setup/i.test(text))diag(kind,text);}catch{}orig(...args);};}
  window.addEventListener('error',e=>diag('error',e.message));
  window.addEventListener('unhandledrejection',e=>diag('rejection',e.reason?.message||e.reason));
  let lastDiagState='';new MutationObserver(()=>{const v=$('conversationState')?.textContent;if(v!==lastDiagState){lastDiagState=v;diag('state',v);}}).observe($('conversationState'),{childList:true,subtree:true,characterData:true});
  function watchSocket(ws){
    if(ws.__lokyDiag)return;ws.__lokyDiag=1;const t=Date.now();let first=0,count=0;
    diag('ws-setup-sent',(ws.url||'').split('?')[0].split('.').pop());
    ws.addEventListener('message',async ev=>{count++;if(first>=4)return;first++;
      try{let d=ev.data;if(d instanceof Blob)d=await d.text();else if(d instanceof ArrayBuffer)d=new TextDecoder().decode(d);const j=JSON.parse(d);
        diag('ws-msg',Object.keys(j.serverContent||j).join(',')+(j.error?(' '+JSON.stringify(j.error)):''));}catch(x){diag('ws-msg-parse',x.message);}});
    ws.addEventListener('error',()=>diag('ws-error',(Date.now()-t)+'ms'));
    ws.addEventListener('close',ev=>{diag('ws-close',ev.code+' '+(ev.reason||'')+' tras '+(Date.now()-t)+'ms, '+count+' mensajes');flushDiag();});
  }
  // Cada 2 s, mientras la conversación está abierta (máx. 12 veces): ¿llega sonido del micrófono y qué decide el filtro?
  let probes=0;
  setInterval(()=>{
    const st=window.LOKY_PC4_LIVE?.state;if(!st?.desired||probes>=12)return;probes++;
    const tr=st.mediaStream?.getAudioTracks?.()[0],g=window.LOKY_PC4_NOISE_GUARD?.stats||{};
    diag('mic-probe',JSON.stringify({ctx:st.audioContext?.state,sr:st.audioContext?.sampleRate,track:tr?{rs:tr.readyState,muted:tr.muted,en:tr.enabled}:null,
      proc:!!st.micProcessor,noise:+(st.noiseFloor||0).toFixed(4),start:st.startFrames,pre:st.preRoll?.length,speaking:!!st.userSpeaking,
      playing:st.playing?.size||0,guard:{a:g.analysedFrames,q:g.quietFrames,v:g.voiceLikeFrames,rej:g.rejectedNoiseFrames,ok:g.confirmedVoiceFrames,w:g.processorsWrapped}}));
  },2000);
  const AC=window.AudioContext||window.webkitAudioContext;
  if(AC&&!AC.__lokyDiag){const proto=AC.prototype,origResume=proto.resume;proto.resume=function(){const r=origResume.call(this);r?.then?.(()=>diag('audio-resume',this.state+' '+this.sampleRate)).catch?.(e=>diag('audio-resume-fail',e.message));return r;};AC.__lokyDiag=1;}
  if(navigator.mediaDevices?.getUserMedia){const gum=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=c=>gum(c).then(st=>{diag('mic-ok',st.getAudioTracks()[0]?.getSettings?.().sampleRate);return st;},e=>{diag('mic-fail',e.name+' '+e.message);throw e;});}
  const tokenFetch=window.fetch.bind(window);
  window.fetch=(input,init)=>{const url=String(input?.url||input);const p=tokenFetch(input,init);if(/\/m\/token$/.test(url))p.then(r=>diag('token',r.status)).catch(e=>diag('token-fail',e.message));return p;};

  // ── Acciones del iPhone: LOKY prepara la acción y muestra un botón grande; el usuario lo toca.
  // (iOS no deja que una app web abra otras apps sola; además así nada se llama ni se envía sin tu toque.) ──
  const enc=encodeURIComponent;
  const digits=t=>String(t||'').replace(/[^\d+]/g,'');
  function phoneFor(raw){let d=digits(raw);if(!d)return '';if(d.startsWith('+'))return d;if(d.length===10)return '+1'+d;if(d.length===11&&d.startsWith('1'))return '+'+d;return d;}
  function icsFor(a){
    const start=new Date(a.inicio||a.fecha||Date.now()+3600e3);if(isNaN(start))return '';
    const mins=Math.max(5,Math.min(24*60,Number(a.duracion_min)||60)),end=new Date(start.getTime()+mins*60e3);
    const f=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
    const esc=t=>String(t||'').replace(/[\\,;]/g,m=>'\\'+m).replace(/\n/g,'\\n');
    return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//LOKY//Mobile//ES','BEGIN:VEVENT','UID:'+Date.now()+'@loky','DTSTAMP:'+f(new Date()),'DTSTART:'+f(start),'DTEND:'+f(end),'SUMMARY:'+esc(a.titulo||a.texto||'Evento de LOKY'),a.lugar?'LOCATION:'+esc(a.lugar):'','END:VEVENT','END:VCALENDAR'].filter(Boolean).join('\r\n');
  }
  function buildAction(a){
    const tipo=String(a.tipo||''),q=String(a.destino||a.busqueda||a.texto||'').trim(),txt=String(a.texto||'').trim(),tel=phoneFor(a.numero);
    switch(tipo){
      case 'llamar':return tel?{label:'LLAMAR',detail:a.nombre?`${a.nombre} · ${tel}`:tel,url:'tel:'+tel}:{error:'Necesito el número de teléfono (no tengo acceso a tus contactos).'};
      case 'mensaje':return tel?{label:'ENVIAR MENSAJE',detail:(a.nombre||tel)+(txt?` · «${txt.slice(0,60)}»`:''),url:'sms:'+tel+(txt?'&body='+enc(txt):'')}:{error:'Necesito el número de teléfono para el mensaje.'};
      case 'whatsapp':return {label:'ABRIR WHATSAPP',detail:(a.nombre||tel||'Elegir chat')+(txt?` · «${txt.slice(0,60)}»`:''),url:tel?`https://wa.me/${tel.replace('+','')}${txt?'?text='+enc(txt):''}`:`https://wa.me/?text=${enc(txt)}`};
      case 'correo':return {label:'ESCRIBIR CORREO',detail:(a.correo||'')+(a.asunto?` · ${a.asunto}`:''),url:`mailto:${enc(a.correo||'')}?subject=${enc(a.asunto||'')}&body=${enc(txt)}`};
      case 'mapa':return q?{label:'RUTA EN GOOGLE MAPS',detail:q,url:`https://www.google.com/maps/dir/?api=1&destination=${enc(q)}`}:{error:'¿A dónde quieres ir?'};
      case 'waze':return q?{label:'RUTA EN WAZE',detail:q,url:`https://waze.com/ul?q=${enc(q)}&navigate=yes`}:{error:'¿A dónde quieres ir?'};
      case 'spotify':return {label:'BUSCAR EN SPOTIFY',detail:q,url:`https://open.spotify.com/search/${enc(q)}`};
      case 'youtube':return {label:'BUSCAR EN YOUTUBE',detail:q,url:`https://www.youtube.com/results?search_query=${enc(q)}`};
      case 'google':return {label:'BUSCAR EN GOOGLE',detail:q,url:`https://www.google.com/search?q=${enc(q)}`};
      case 'calendario':{const ics=icsFor(a);if(!ics)return {error:'No entendí la fecha y hora del evento.'};
        return {label:'AGREGAR AL CALENDARIO',detail:`${a.titulo||'Evento'} · ${new Date(a.inicio||a.fecha).toLocaleString('es-PR',{weekday:'short',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})}`,url:URL.createObjectURL(new Blob([ics],{type:'text/calendar'})),download:'evento-loky.ics'};}
      default:return {error:'Esa acción no la sé hacer en el iPhone todavía.'};
    }
  }
  let actionCard=null;
  function showActionCard(act){
    actionCard?.remove();
    const card=document.createElement('section');card.className='loky-iphone-action';card.setAttribute('role','dialog');card.setAttribute('aria-label',act.label);
    const title=document.createElement('strong');title.textContent=act.label;
    const detail=document.createElement('span');detail.textContent=act.detail||'';
    const go=document.createElement('a');go.className='loky-iphone-action-go';go.href=act.url;go.textContent='TOCA PARA ABRIR';
    if(act.download)go.download=act.download;else if(/^https:/.test(act.url)){go.target='_blank';go.rel='noopener';}
    const close=document.createElement('button');close.type='button';close.className='loky-iphone-action-x';close.textContent='×';close.setAttribute('aria-label','Cerrar');
    const done=()=>{card.remove();if(actionCard===card)actionCard=null;};
    go.addEventListener('click',()=>setTimeout(done,400));close.onclick=done;
    card.append(close,title,detail,go);document.body.append(card);actionCard=card;
    setTimeout(()=>{if(actionCard===card)done();},60000);
  }
  if(!document.getElementById('loky-iphone-action-style')){const st=document.createElement('style');st.id='loky-iphone-action-style';st.textContent=`
    .loky-iphone-action{position:fixed;z-index:180;left:50%;bottom:calc(150px + env(safe-area-inset-bottom));transform:translateX(-50%);width:min(88vw,360px);padding:14px 16px 16px;border-radius:20px;border:1px solid #7fd6ff55;background:linear-gradient(150deg,#16324bf2,#0a1828f7);box-shadow:0 18px 50px #000a;color:#e6f7ff;display:grid;gap:6px;text-align:center}
    .loky-iphone-action strong{font-size:11px;letter-spacing:.16em;color:#7fd6ff}
    .loky-iphone-action span{font-size:14px;line-height:1.35;word-break:break-word}
    .loky-iphone-action-go{display:block;margin-top:6px;padding:14px;border-radius:14px;background:linear-gradient(120deg,#1e9be0,#1269a6);color:#fff;font-weight:700;font-size:15px;text-decoration:none;letter-spacing:.04em}
    .loky-iphone-action-x{position:absolute;right:8px;top:6px;width:34px;height:34px;border:0;border-radius:50%;background:#ffffff14;color:#cfe6f7;font-size:20px}`;document.head.appendChild(st);}
  // ── Lugares: «guarda dónde estacioné», «llévame a donde estacioné», «comparte mi ubicación» ──
  const PLACES='loky.mobile.places.v1';
  const readPlaces=()=>{try{return JSON.parse(localStorage.getItem(PLACES)||'{}')||{};}catch{return {};}};
  const placeKey=t=>String(t||'estacionamiento').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9ñ ]/g,' ').replace(/\b(el|la|mi|donde|lugar|carro|auto|coche)\b/g,' ').replace(/\s+/g,' ').trim().replace(/^(?:estacion\w*|parque\w*|aparque\w*|deje\w*)$/,'estacionamiento')||'estacionamiento';
  function here(){
    return new Promise((resolve,reject)=>{
      if(!navigator.geolocation)return reject(new Error('Este iPhone no permite ubicación en la app.'));
      navigator.geolocation.getCurrentPosition(p=>resolve({lat:+p.coords.latitude.toFixed(6),lng:+p.coords.longitude.toFixed(6),acc:Math.round(p.coords.accuracy||0)}),
        e=>reject(new Error(e.code===1?'Necesito permiso de ubicación: en el iPhone ve a Ajustes › Privacidad y seguridad › Localización y permite la ubicación para Safari (o para LOKY).':'No pude saber dónde estás ahora (sin señal de ubicación). Inténtalo otra vez.')),
        {enableHighAccuracy:true,timeout:12000,maximumAge:20000});
    });
  }
  const ago=ms=>{const m=Math.round(ms/60000);return m<1?'hace un momento':m<60?`hace ${m} min`:m<1440?`hace ${Math.round(m/60)} h`:`hace ${Math.round(m/1440)} días`;};
  async function placeAction(a){
    const tipo=a.tipo;
    if(tipo==='guardar_lugar'){
      const pos=await here(),name=String(a.nombre||'estacionamiento').trim(),places=readPlaces();
      places[placeKey(name)]={name,...pos,at:Date.now()};try{localStorage.setItem(PLACES,JSON.stringify(places));}catch{}
      showActionCard({label:'LUGAR GUARDADO',detail:`${name} · precisión ~${pos.acc} m`,url:`https://www.google.com/maps/search/?api=1&query=${pos.lat},${pos.lng}`});
      return {resultado:`Guardé «${name}» aquí (precisión de unos ${pos.acc} metros). Cuando quieras volver, pídeme la ruta.`};
    }
    if(tipo==='ir_lugar_guardado'){
      const places=readPlaces(),list=Object.values(places).sort((x,y)=>y.at-x.at);
      const p=places[placeKey(a.nombre)]||(!a.nombre||placeKey(a.nombre)==='estacionamiento'?list[0]:null);
      if(!p)return {error:list.length?`No tengo guardado «${a.nombre}». Tengo: ${list.map(x=>x.name).join(', ')}.`:'Todavía no tengo ningún lugar guardado. Dime «guarda dónde estacioné» cuando estés ahí.'};
      const mode=a.modo==='carro'?'driving':'walking';
      showActionCard({label:mode==='walking'?'RUTA A PIE':'RUTA EN CARRO',detail:`${p.name} · guardado ${ago(Date.now()-p.at)}`,url:`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=${mode}`});
      return {resultado:`Listo: aparece el botón con la ruta a «${p.name}», que guardaste ${ago(Date.now()-p.at)}. Que lo toque para abrir el mapa.`};
    }
    if(tipo==='compartir_ubicacion'){
      const pos=await here(),link=`https://maps.google.com/?q=${pos.lat},${pos.lng}`,txt=(String(a.texto||'').trim()||'Estoy aquí:')+' '+link,tel=phoneFor(a.numero);
      const sms=a.via==='mensaje';
      const url=sms?(tel?`sms:${tel}&body=${enc(txt)}`:`sms:&body=${enc(txt)}`):(tel?`https://wa.me/${tel.replace('+','')}?text=${enc(txt)}`:`https://wa.me/?text=${enc(txt)}`);
      showActionCard({label:sms?'COMPARTIR POR MENSAJE':'COMPARTIR POR WHATSAPP',detail:`${a.nombre||tel||'Elige a quién'} · tu ubicación (~${pos.acc} m)`,url});
      return {resultado:'Listo: aparece el botón para compartir tu ubicación. Que lo toque y elija a quién enviarla.'};
    }
    return null;
  }
  window.LokyMobilePlaces={list:()=>Object.values(readPlaces()),forget:n=>{const p=readPlaces();delete p[placeKey(n)];try{localStorage.setItem(PLACES,JSON.stringify(p));}catch{}}};

  async function iphoneAction(args){
    if(['guardar_lugar','ir_lugar_guardado','compartir_ubicacion'].includes(args?.tipo)){
      try{return await placeAction(args);}catch(err){return {error:err.message};}
    }
    const act=buildAction(args||{});
    if(act.error)return {error:act.error};
    showActionCard(act);
    return {resultado:`Listo: en la pantalla aparece el botón «${act.label}». Dile al usuario que lo toque para abrirlo.`};
  }
  window.LokyIphoneActions={build:buildAction,run:iphoneAction};

  // Atiende las llamadas de Gemini a loky_pc en la misma conversación (sin otro micrófono ni otra conexión).
  const pcBridges=new WeakSet();
  // Gemini a veces vuelve a pedir lo mismo justo después de recibir el resultado (el volumen subía dos veces).
  // Si llega el mismo pedido otra vez en menos de 25 s, no se repite en la PC: se devuelve lo ya hecho.
  const recentPc=new Map();
  const normPc=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9ñ ]/g,' ').replace(/\b(el|la|los|las|de|del|al|a|por favor|porfa|loky|tele|televisor|television|tv)\b/g,' ').replace(/\s+/g,' ').trim();
  function installPcBridge(ws){
    if(pcBridges.has(ws))return;pcBridges.add(ws);
    ws.addEventListener('message',async ev=>{
      let packet;try{let d=ev.data;if(d instanceof Blob)d=await d.text();else if(d instanceof ArrayBuffer)d=new TextDecoder().decode(d);if(typeof d!=='string'||!(d.includes('loky_pc')||d.includes('accion_iphone')))return;packet=JSON.parse(d);}catch{return;}
      for(const call of packet.toolCall?.functionCalls||[]){
        if(call.name==='accion_iphone'){
          let response;try{response=await iphoneAction(call.args);}catch(err){response={error:err.message};}
          diag('iphone-action',String(call.args?.tipo||'')+' '+JSON.stringify(response).slice(0,80));
          if(ws.readyState===WebSocket.OPEN)previousSend.call(ws,JSON.stringify({toolResponse:{functionResponses:[{id:call.id,name:call.name,response}]}}));
          continue;
        }
        if(call.name!=='loky_pc')continue;
        const text=String(call.args?.peticion||'').trim();
        announce('Pidiéndoselo a LOKY en la PC…');pulse=.8;schedule();diag('pc-ask',text.slice(0,80));
        let response;const key=normPc(text),prev=recentPc.get(key);
        if(prev&&Date.now()-prev.at<25000){
          response={resultado:prev.reply,ya_hecho:true,nota:'Esto ya se hizo hace unos segundos; no se repitió. No lo vuelvas a decir ni a pedir.'};
        }else{
          try{const r=await askPc(text);response=r.ok?{resultado:r.reply}:{error:r.reply};if(r.ok)recentPc.set(key,{at:Date.now(),reply:r.reply});}
          catch(err){response={error:err.message};}
        }
        diag('pc-result',JSON.stringify(response).slice(0,120));
        if(ws.readyState===WebSocket.OPEN)previousSend.call(ws,JSON.stringify({toolResponse:{functionResponses:[{id:call.id,name:call.name,response}]}}));
      }
    });
  }

  // La identidad visual que Gemini conoce: ya no es un perro, es la esfera.
  const previousSend=WebSocket.prototype.send;
  WebSocket.prototype.send=function(data){
    if(typeof data==='string'&&data.startsWith('{"setup":')&&String(this.url||'').includes('BidiGenerateContentConstrained')){
      watchSocket(this);
      try{const p=JSON.parse(data);if(p.setup&&!p.setup.sessionResumption?.handle){
        p.setup.systemInstruction=p.setup.systemInstruction||{parts:[]};p.setup.systemInstruction.parts=p.setup.systemInstruction.parts||[];
        p.setup.tools=Array.isArray(p.setup.tools)?p.setup.tools:[];
        p.setup.tools.push({functionDeclarations:[{name:'loky_pc',description:'Pide algo a LOKY en la computadora (PC) del usuario y devuelve lo que LOKY hizo. Úsalo para todo lo que se hace en la PC o con los aparatos de la casa conectados a ella: encender/apagar o controlar la TV, poner o pausar música, subir o bajar el volumen de la PC, mandar un archivo de la PC por Telegram, tomar una captura de pantalla, abrir programas, ver el estado de la PC, recordatorios o alarmas de la PC, clima o noticias que LOKY PC maneja. Pasa la petición completa en español, con los detalles que dijo el usuario. Si la PC está apagada lo indicará.',parameters:{type:'OBJECT',properties:{peticion:{type:'STRING',description:'Lo que el usuario quiere que LOKY haga en la PC, en sus propias palabras.'}},required:['peticion']}}]});
        p.setup.tools.push({functionDeclarations:[{name:'accion_iphone',description:'Prepara una acción en el iPhone del usuario y muestra un botón grande para que él lo toque: llamar, mensaje de texto, WhatsApp, correo, ruta en Google Maps o Waze, buscar en Spotify/YouTube/Google, o agregar un evento al calendario. También guarda lugares con la ubicación del iPhone («guarda dónde estacioné», «guarda este restaurante»), da la ruta de vuelta a un lugar guardado, y comparte la ubicación actual por WhatsApp o mensaje. No tienes acceso a sus contactos: para llamar o escribir hace falta el número. Para cosas de la PC o la TV usa loky_pc, no esta.',parameters:{type:'OBJECT',properties:{
          tipo:{type:'STRING',enum:['llamar','mensaje','whatsapp','correo','mapa','waze','spotify','youtube','google','calendario','guardar_lugar','ir_lugar_guardado','compartir_ubicacion']},
          via:{type:'STRING',enum:['whatsapp','mensaje'],description:'compartir_ubicacion: por dónde enviarla (por defecto WhatsApp).'},modo:{type:'STRING',enum:['pie','carro'],description:'ir_lugar_guardado: a pie (por defecto) o en carro.'},
          numero:{type:'STRING',description:'Número de teléfono (llamar, mensaje, whatsapp).'},nombre:{type:'STRING',description:'Nombre de la persona, o nombre del lugar a guardar o buscar (guardar_lugar, ir_lugar_guardado; por defecto «estacionamiento»).'},
          texto:{type:'STRING',description:'Texto del mensaje o del correo, o lo que se busca.'},destino:{type:'STRING',description:'Lugar o dirección (mapa, waze).'},busqueda:{type:'STRING',description:'Qué buscar (spotify, youtube, google).'},
          correo:{type:'STRING'},asunto:{type:'STRING'},
          titulo:{type:'STRING',description:'Título del evento (calendario).'},inicio:{type:'STRING',description:'Fecha y hora de inicio del evento en ISO 8601 con zona de Puerto Rico (-04:00), p. ej. 2026-12-10T15:00:00-04:00.'},duracion_min:{type:'NUMBER'},lugar:{type:'STRING'}},required:['tipo']}}]});
        p.setup.systemInstruction.parts.push({text:'Para llamar, escribir, WhatsApp, correo, rutas, buscar música o videos, o agregar eventos al calendario del iPhone usa accion_iphone: aparece un botón y el usuario lo toca. Di brevemente que toque el botón. Hoy es '+new Date().toLocaleString('es-PR',{weekday:'long',day:'numeric',month:'long',year:'numeric',hour:'numeric',minute:'2-digit'})+' (hora de Puerto Rico).'});
        p.setup.systemInstruction.parts.push({text:'Puedes controlar la PC del usuario con la herramienta loky_pc: cuando pida algo de su computadora, su TV, su música o sus archivos, llama a loky_pc UNA sola vez por pedido y espera su resultado. Mientras esperas no digas nada o di solo «un momento»; no anuncies lo que vas a hacer ni inventes el resultado. Cuando llegue, dilo una sola vez, en una frase corta, y no vuelvas a llamar a loky_pc para lo mismo salvo que el usuario lo pida de nuevo.'});
        installPcBridge(this);
        p.setup.systemInstruction.parts.push({text:'Tu presencia visual en LOKY Mobile es una esfera de metal líquido, la misma de LOKY PC: cambia de color y se agita cuando escuchas, piensas y hablas. No eres una mascota ni un perro. El usuario puede tocarla o arrastrarla con el dedo.'});
        data=JSON.stringify(p);
      }}catch(error){console.warn('Esfera setup',error.message);}
    }
    if(typeof data==='string'&&data.length<200&&String(this.url||'').includes('BidiGenerateContentConstrained')){try{const k=Object.keys(JSON.parse(data).realtimeInput||{})[0];if(k&&k!=='audio')diag('ws-send',k);}catch{}}
    return previousSend.call(this,data);
  };

  window.LokyMobilePet={act,stop,resolveState,openMenu,renderSection:renderTab,inspect:()=>({version:VERSION,ok,state,quality,frameMs:frameAvg,settings:{...settings},menuOpen:menu.open})};
  window.LokyMobileSphereMetal=window.LokyMobilePet;
  announce('Toca la esfera · arrástrala con el dedo');sync();schedule();
})();
