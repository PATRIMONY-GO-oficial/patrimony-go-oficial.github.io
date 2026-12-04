/* PatrimonyGO · MVP (Santos e BH) */
const DATA = window.PGO_DATA;
const ROUTES = window.PGO_ROUTES;
const RADIUS = 50;
const P = DATA.map((d,i)=>({...d,id:i,nome:d.nome.replace(/\s+/g,' ').trim(),ok:!!d.foto}));
const byName = n => P.find(p=>p.nome.toUpperCase().startsWith(n.toUpperCase()));
const $ = s=>document.querySelector(s);
const esc = s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const title = s=>s.toLowerCase().replace(/(^|\s|\()(\p{L})/gu,(m,a,b)=>a+b.toUpperCase()).replace(/\b(Do|Da|De|Dos|Das|E|Em)\b/g,w=>w.toLowerCase());
const store = (k,v)=>{try{ if(v===undefined) return JSON.parse(localStorage.getItem('pgo-'+k)); localStorage.setItem('pgo-'+k,JSON.stringify(v)); }catch(e){ return null; }};
let visited = new Set(store('visited')||[]), quizDone = new Set(store('quiz')||[]), points = store('pts')||0;
let city = store('city')||'Belo Horizonte';
const inCity = p=>p.cidade===city;
const availC = ()=>P.filter(p=>p.ok&&inCity(p));
let prefs = Object.assign({hc:false,big:false,voz:false,vib:true}, store('prefs')||{});
const save = ()=>{store('visited',[...visited]);store('quiz',[...quizDone]);store('pts',points);store('prefs',prefs);};

/* ---------- geo ---------- */
const R0 = ROUTES.map(r=>({...r,items:r.items.map(byName).filter(Boolean)}));
const R = R0;
let rIdx = 0;
let me = {lat:-23.9302,lon:-46.3352};
const cityRoutes = ()=>R.map((r,i)=>({r,i})).filter(o=>o.r.cidade===city);
const dist=(a,b)=>{const k=Math.PI/180,R=6371000,dLa=(b.lat-a.lat)*k,dLo=(b.lon-a.lon)*k;const h=Math.sin(dLa/2)**2+Math.cos(a.lat*k)*Math.cos(b.lat*k)*Math.sin(dLo/2)**2;return 2*R*Math.asin(Math.sqrt(h));};
const bearing=(a,b)=>{const k=Math.PI/180;const y=Math.sin((b.lon-a.lon)*k)*Math.cos(b.lat*k);const x=Math.cos(a.lat*k)*Math.sin(b.lat*k)-Math.sin(a.lat*k)*Math.cos(b.lat*k)*Math.cos((b.lon-a.lon)*k);return (Math.atan2(y,x)/k+360)%360;};
const dirTxt=b=>['ao norte','a nordeste','a leste','a sudeste','ao sul','a sudoeste','a oeste','a noroeste'][Math.round(b/45)%8];
const fmt=m=>m<1000?Math.round(m)+' m':(m/1000).toFixed(1).replace('.',',')+' km';
const BOX={'Santos':{lat0:-23.995,lat1:-23.925,lon0:-46.372,lon1:-46.298},'Belo Horizonte':{lat0:-19.945,lat1:-19.842,lon0:-43.992,lon1:-43.922}};
const geoOK = p=>{const b=BOX[p.cidade];return b&&p.lat&&p.lon&&p.lat>b.lat0&&p.lat<b.lat1&&p.lon>b.lon0&&p.lon<b.lon1;};
const nextTarget=()=>R[rIdx].items.find(p=>!visited.has(p.id))||null;
let realGPS=false, demoMode=false, gpsPos=null;
if(navigator.geolocation){ $('#gpsMode').textContent='📍 Localizando…'; setTimeout(()=>{ if(!realGPS&&!demoMode) $('#gpsMode').textContent='📍 GPS simulado'; },10000); }
const LONGE_KM=5;
if(navigator.geolocation){ try{ navigator.geolocation.watchPosition(pos=>{ gpsPos={lat:pos.coords.latitude,lon:pos.coords.longitude}; if(!realGPS){realGPS=true;if(!demoMode)$('#gpsMode').textContent='📍 GPS real';} if(demoMode) return; me={...gpsPos}; tick(); },()=>{}, {enableHighAccuracy:true,maximumAge:5000}); }catch(e){} }

/* ---------- a11y ---------- */
function applyPrefs(){ $('#phone').classList.toggle('hc',prefs.hc); $('#phone').style.setProperty('--fs',prefs.big?1.25:1); }
function say(t,force){ $('#live').textContent=t; if(!(prefs.voz||force)) return; try{ speechSynthesis.cancel(); const u=new SpeechSynthesisUtterance(t); u.lang='pt-BR'; u.rate=1; speechSynthesis.speak(u);}catch(e){} }
function buzz(){ if(prefs.vib) try{ navigator.vibrate&&navigator.vibrate([120,60,120]); }catch(e){} }
function sw(k,label,desc){ return `<div class="tog"><div><b>${label}</b><small>${desc}</small></div><button class="sw" role="switch" aria-checked="${prefs[k]}" aria-label="${label}" onclick="prefs.${k}=!prefs.${k};save();applyPrefs();this.setAttribute('aria-checked',prefs.${k})"></button></div>`; }
function openA11y(){
  modal(`<h3>♿ Acessibilidade</h3><p class="note">Ajuste o app para a sua forma de explorar.</p>
  ${sw('hc','Alto contraste','Fundo preto, texto branco e amarelo')}
  ${sw('big','Fonte grande','Aumenta todos os textos em 25%')}
  ${sw('voz','Avisos por voz','Fala quando um patrimônio entra no raio e lê as missões')}
  ${sw('vib','Vibração','Vibra ao se aproximar (Android)')}
  <div class="tog"><div><b>🤟 Libras (VLibras)</b><small>Tradução de textos em Libras por avatar — ativada na versão publicada do app</small></div><span class="acc"><em style="background:#e3f2fd;color:#0d47a1">em breve</em></span></div>
  <p class="note">O app é compatível com leitores de tela (TalkBack e VoiceOver). Para visitantes cegos, o radar complementa — e não substitui — a bengala ou o cão-guia: a precisão do GPS na rua é de 5 a 15 m.</p>
  <button class="btn p" style="margin-top:14px" onclick="closeModal()">Pronto</button>`);
}

/* ---------- nav ---------- */
let cur='inicio';
function go(v,doHistorico){
  const antes=cur; cur=v;
  document.querySelectorAll('.view').forEach(e=>e.classList.toggle('on',e.id==='v-'+v));
  document.querySelectorAll('#nav button').forEach(b=>{const on=b.dataset.v===v||(v==='roteiro'&&b.dataset.v==='inicio');b.classList.toggle('on',on);b.setAttribute('aria-current',on?'page':'false');});
  $('#content').scrollTop=0; hideSheet();
  if(!doHistorico && v!==antes){ const st={v}; if(history.state&&history.state.sheet) history.replaceState(st,'','#'+v); else history.pushState(st,'','#'+v); }
  $('#btnVoltar').hidden = v==='inicio';
  if(v==='explorar') tick(); if(v==='mapa') drawMap(); if(v==='perfil') drawPerfil();
}
document.querySelectorAll('#nav button').forEach(b=>b.onclick=()=>go(b.dataset.v));
/* botão "voltar" do celular/navegador: volta para a tela anterior do app, não sai do site */
history.replaceState({v:'inicio'},'',location.pathname+location.search);
window.addEventListener('popstate',e=>{ const st=e.state||{v:'inicio'}; if(st.sheet) return; hideSheet(); closeModal(); go(st.v||'inicio',true); });
function voltar(){ if(history.state&&history.state.v&&history.state.v!=='inicio') history.back(); else go('inicio'); }

function setCity(c){
  city=c; store('city',c);
  document.querySelectorAll('.cities button').forEach(b=>{const on=b.dataset.c===c;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);});
  const cr=cityRoutes(); rIdx=cr.length?cr[0].i:0; mapRoute=-1;
  if(!realGPS||demoMode){ const f=R[rIdx].items[0]; me={lat:f.lat+0.0013,lon:f.lon-0.0011}; }
  lastIn=new Set(); progress(); drawHome(); drawGrid(); if(cur==='mapa') drawMap(); if(cur==='explorar') tick(); if(cur==='perfil') drawPerfil();
  if(cur==='roteiro') go('inicio');
  say(`Cidade: ${c}.`);
}
function progress(){
  const n=[...visited].filter(id=>P[id]&&P[id].ok&&inCity(P[id])).length,t=availC().length,pct=Math.round(n/t*100);
  $('#progTxt').textContent=`${n} de ${t} descobertos em ${city}`; $('#pts').textContent=`⭐ ${points} pts`; $('#progBar').style.width=pct+'%'; $('#pbar').setAttribute('aria-valuenow',pct);
}

/* ---------- routes ---------- */
function drawHome(){
$('#routes').innerHTML = cityRoutes().map(({r,i})=>`<button class="route" onclick="openRoute(${i})"><div class="img" style="background-image:url(${r.items[0].foto})"><span>${r.items.length} paradas · ${r.tempo}</span></div><div class="b"><h3><span aria-hidden="true">${r.emoji}</span> ${esc(r.nome)}</h3><p>${esc(r.desc)}</p></div></button>`).join('');
const f=P.find(p=>p.destaque);
$('#feat').innerHTML = f && f.cidade===city ? `<button class="feat" onclick="openSheet(${f.id})"><div class="ph" style="background-image:url(${f.foto_hoje||f.foto})"></div><div class="ov"></div><div class="tx"><span class="tag2">★ DESTAQUE</span><b>${esc(title(f.nome))}</b><small>${f.cidade} · inaugurado em ${esc(f.inaug)} · antes e depois, cartões-postais e curiosidades</small></div></button>` : '';
}
function openRoute(i){
  const r=R[i];
  $('#v-roteiro').innerHTML=`<button class="more" style="margin:0 0 8px" onclick="go('inicio')">← Voltar</button>
   <div class="sec" style="font-size:1.4em">${r.emoji} ${esc(r.nome)}</div><p class="note" style="margin:-4px 0 14px">${esc(r.desc)} · ${r.tempo}</p>
   ${r.items.map((p,k)=>`<button class="step ${visited.has(p.id)?'done':''}" onclick="openSheet(${p.id})"><div class="n">${visited.has(p.id)?'✓':k+1}</div><div class="t" style="background-image:url(${p.foto})"></div><div><b>${esc(title(p.nome))}</b><small>${esc(p.inaug||'')} · ${esc(p.uso_atual||'')}</small></div></button>`).join('')}
   <button class="btn p" style="margin-top:6px" onclick="startRoute(${i})">📡 Explorar este roteiro com GPS</button>
   <div class="sec" style="margin-top:24px">Ao final da visita</div>
   <p class="note">Depois de explorar o circuito, crie sua lembrança do século XVIII. A foto é opcional.</p>
   <button class="btn s" onclick="finishVisit(${i})">Finalizar visita e criar lembrança</button>`;
  go('roteiro');
}
/* ---------- integração com o Totem (Jéssica, 20/11) ---------- */
function finishVisit(i){
  const r=R[i];
  modal(`<p class="note">Fim da visita · ${esc(r.nome)}</p>
    <h3>Sua lembrança do circuito</h3>
    <p>Escolha um personagem e crie uma lembrança da época neoclássica com sua foto. A participação é opcional.</p>
    <a class="btn p" href="totem/" style="display:block;text-align:center;text-decoration:none">Criar minha lembrança</a>
    <button class="btn s" onclick="closeModal()">Continuar explorando</button>`);
}
function startRoute(i){ rIdx=i; if(!realGPS||demoMode){ const f=R[i].items[0]; me={lat:f.lat+0.0013,lon:f.lon-0.0011}; } go('explorar'); say(`Roteiro ${R[i].nome}. Siga o radar até a primeira parada.`); }

/* ---------- radar ---------- */
/* zoom do radar: px por metro. 0.55 → o radar mostra ≈ 650 m. Botões +/−, rodinha do mouse e pinça. */
const NIVEIS_ZOOM=[0.14,0.22,0.35,0.55,0.85,1.3];
let SC = NIVEIS_ZOOM.includes(store('radarZoom'))?store('radarZoom'):0.55;
function zoomRadar(d){
  const i=Math.max(0,Math.min(NIVEIS_ZOOM.length-1,NIVEIS_ZOOM.indexOf(SC)+d)); if(NIVEIS_ZOOM[i]===SC) return;
  SC=NIVEIS_ZOOM[i]; store('radarZoom',SC); tick();
  const alc=Math.round(360/SC); $('#zoomInfo').textContent=alc>=1000?`≈ ${(alc/1000).toLocaleString('pt-BR',{maximumFractionDigits:1})} km`:`≈ ${alc} m`;
}
(function(){ const r=document.querySelector('.radar'); if(!r) return;
  let ult=0; r.addEventListener('wheel',e=>{ e.preventDefault(); const t=Date.now(); if(t-ult<180) return; ult=t; zoomRadar(e.deltaY<0?1:-1); },{passive:false});
  let base=0; const dd=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
  r.addEventListener('touchstart',e=>{ if(e.touches.length===2) base=dd(e.touches); },{passive:true});
  r.addEventListener('touchmove',e=>{ if(e.touches.length!==2||!base) return; e.preventDefault(); const q=dd(e.touches)/base; if(q>1.3){ zoomRadar(1); base=dd(e.touches); } else if(q<0.77){ zoomRadar(-1); base=dd(e.touches); } },{passive:false});
  r.addEventListener('touchend',()=>{ base=0; });
})();
function toRad(p){ const dx=(p.lon-me.lon)*111320*Math.cos(me.lat*Math.PI/180), dy=(p.lat-me.lat)*110540; return [180+dx*SC,180-dy*SC]; }
let lastIn=new Set();
function tick(){
  if(cur!=='explorar'){ checkProximity(); return; }
  $('#radChips').innerHTML=cityRoutes().map(({r,i})=>`<button class="chip ${rIdx===i?'on':''}" onclick="rIdx=${i};recenter()">${r.emoji} ${esc(r.nome)}</button>`).join('');
  const route=R[rIdx], tgt=nextTarget(), inR=new Set(route.items.map(p=>p.id));
  let s=`<defs><radialGradient id="rg"><stop offset="0" stop-color="#1e88e5" stop-opacity=".18"/><stop offset="1" stop-color="#1e88e5" stop-opacity="0"/></radialGradient>
  <pattern id="st" width="36" height="36" patternUnits="userSpaceOnUse" patternTransform="rotate(18)"><path d="M0 18H36M18 0V36" stroke="${prefs.hc?'#333':'#fff'}" stroke-width="7"/></pattern></defs>
  ${window.RADAR_MAPA&&!prefs.hc?'':`<rect width="360" height="360" fill="${prefs.hc?'#111':'#e3efdf'}"/><rect width="360" height="360" fill="url(#st)"/>`}
  <circle cx="180" cy="180" r="170" fill="none" stroke="${prefs.hc?'#444':'#c9dcc4'}" stroke-dasharray="3 6"/>
  <circle cx="180" cy="180" r="${RADIUS*SC*3}" fill="none" stroke="${prefs.hc?'#444':'#c9dcc4'}" stroke-dasharray="3 6"/>
  <text x="352" y="20" text-anchor="end" font-size="10" font-weight="700" fill="#7a8f75">N ↑</text>`;
  // route line
  const pts=route.items.filter(geoOK).map(toRad);
  s+=`<polyline points="${pts.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${prefs.hc?'#00e5ff':'#4a148c'}" stroke-width="3" stroke-dasharray="7 6" stroke-linecap="round" opacity=".55"/>`;
  if(tgt&&geoOK(tgt)){ const [tx,ty]=toRad(tgt); const b=bearing(me,tgt)*Math.PI/180; s+=`<line x1="180" y1="180" x2="${180+Math.sin(b)*60}" y2="${180-Math.cos(b)*60}" stroke="#d81b60" stroke-width="3"/>`; }
  P.filter(geoOK).forEach(p=>{
    const [x,y]=toRad(p); if(x<-20||x>380||y<-20||y>380) return;
    const d=dist(me,p), inside=d<=RADIUS&&p.ok, v=visited.has(p.id), dim=!inR.has(p.id)&&p.ok;
    const col=!p.ok?'#bdbdbd':(prefs.hc?'#ffeb3b':'#d81b60');
    s+=`<g class="pin" onclick="openSheet(${p.id})" opacity="${dim?.45:1}"><title>${esc(title(p.nome))} · ${fmt(d)}</title>`;
    if(inside&&!v) s+=`<circle cx="${x}" cy="${y}" r="14" fill="${col}" opacity=".25"><animate attributeName="r" values="12;24;12" dur="1.6s" repeatCount="indefinite"/></circle>`;
    if(p.ok){ s+=`<path d="M${x} ${y} C${x-11} ${y-13} ${x-11} ${y-28} ${x} ${y-28} C${x+11} ${y-28} ${x+11} ${y-13} ${x} ${y}Z" fill="${v?'#fff':col}" stroke="${v?col:'#fff'}" stroke-width="2"/>${v?`<text x="${x}" y="${y-14}" text-anchor="middle" font-size="11" fill="${col}" font-weight="800">✓</text>`:`<circle cx="${x}" cy="${y-18}" r="4" fill="#fff"/>`}`; }
    else s+=`<circle cx="${x}" cy="${y}" r="5" fill="#bdbdbd" stroke="#fff" stroke-width="2"/>`;
    s+=`</g>`;
  });
  s+=`<circle cx="180" cy="180" r="${RADIUS*SC}" fill="url(#rg)" stroke="#1e88e5" stroke-width="1.5" stroke-opacity=".6"/>
  <circle cx="180" cy="180" r="9" fill="#1e88e5" stroke="#fff" stroke-width="3"/>`;
  $('#radar').innerHTML=s;
  // near card
  const near=P.filter(p=>p.ok&&inCity(p)&&geoOK(p)).map(p=>({p,d:dist(me,p)})).sort((a,b)=>a.d-b.d)[0];
  $('#nextTxt').textContent = tgt ? `Próxima: ${fmt(dist(me,tgt))} ${dirTxt(bearing(me,tgt))}` : '🏆 Roteiro completo';
  const longe=realGPS&&!demoMode?kmDaCidade():0;
  if(longe>LONGE_KM){ $('#near').innerHTML=`<div class="near longe" role="status"><div style="font-size:30px">🧭</div><div><b>Você está a ${Math.round(longe).toLocaleString('pt-BR')} km de ${esc(city)}</b><small>O radar funciona quando você está perto dos patrimônios. Quer conhecer o roteiro mesmo assim?</small>
      <button class="sbtn p" style="margin-top:8px" onclick="modoDemo(true)">Explorar em modo demonstração</button></div></div>`; }
  else if(near){ const {p,d}=near, ins=d<=RADIUS, v=visited.has(p.id);
    $('#near').innerHTML=`<div class="near ${ins&&!v?'hot':''}"><div class="t" style="background-image:url(${p.foto})"></div><div><b>${esc(title(p.nome))}</b><small>${v?'✓ já descoberto':ins?'✨ Ao seu alcance!':'a '+fmt(d)+' '+dirTxt(bearing(me,p))}</small></div>
      <button class="sbtn ${ins&&!v?'p':''}" onclick="openSheet(${p.id})">${ins&&!v?'Check-in':'Ver'}</button></div>`
      + (demoMode&&realGPS?`<p class="note" style="margin-top:8px">Você está em modo demonstração. <button class="sbtn" onclick="modoDemo(false)">📍 Usar meu GPS</button></p>`:''); }
  checkProximity();
}
function checkProximity(){
  const now=new Set(P.filter(p=>p.ok&&geoOK(p)&&dist(me,p)<=RADIUS).map(p=>p.id));
  now.forEach(id=>{ if(!lastIn.has(id)&&!visited.has(id)){ buzz(); say(`${title(P[id].nome)} está ao seu alcance. Faça o check-in.`); toast('📡','Patrimônio por perto!',`${title(P[id].nome)} entrou no seu raio de alcance.`); } });
  lastIn=now;
}
function speakNear(){
  const l=P.filter(p=>p.ok&&inCity(p)&&geoOK(p)).map(p=>({p,d:dist(me,p)})).sort((a,b)=>a.d-b.d).slice(0,3);
  say('Perto de você: '+l.map(({p,d})=>`${title(p.nome)}, a ${fmt(d).replace('km','quilômetros').replace(' m',' metros')} ${dirTxt(bearing(me,p))}`).join('; ')+'.',true);
}
function step(dx,dy){ me={lat:me.lat+dy*0.00018,lon:me.lon+dx*0.0002}; tick(); }
function kmDaCidade(){ const b=BOX[city]; if(!b) return 0; return dist(me,{lat:(b.lat0+b.lat1)/2,lon:(b.lon0+b.lon1)/2})/1000; }
function modoDemo(on){
  demoMode=on;
  if(on){ $('#gpsMode').textContent='🎮 Modo demonstração'; recenter(); say('Modo demonstração ativado. Você está no início do roteiro.'); }
  else { $('#gpsMode').textContent=realGPS?'📍 GPS real':'📍 GPS simulado'; if(gpsPos) me={...gpsPos}; tick(); say('Usando o seu GPS de novo.'); }
}
function recenter(){ const f=R[rIdx].items[0]; me={lat:f.lat+0.0013,lon:f.lon-0.0011}; tick(); }
let walkT=null;
function toggleWalk(){
  if(walkT){ clearInterval(walkT); walkT=null; $('#walkBtn').textContent='🚶 Andar até o próximo'; return; }
  const tgt=nextTarget(); if(!tgt){ toast('🏆','Roteiro completo!','Escolha outro roteiro nos chips acima.'); return; }
  $('#walkBtn').textContent='⏸ Parar';
  walkT=setInterval(()=>{
    const t=nextTarget(); if(!t){ toggleWalk(); return; }
    const d=dist(me,t);
    if(d<=RADIUS*0.6){ toggleWalk(); tick(); return; }
    const f=Math.min(1,22/d); me={lat:me.lat+(t.lat-me.lat)*f,lon:me.lon+(t.lon-me.lon)*f}; tick();
  },180);
}

/* ---------- map ---------- */
const inBox=p=>{const b=BOX[city];return p.lat&&p.lon&&p.lat>b.lat0&&p.lat<b.lat1&&p.lon>b.lon0&&p.lon<b.lon1&&(p.cidade===undefined||p.cidade===city);};
const xy=p=>{const b=BOX[city];return [(p.lon-b.lon0)/(b.lon1-b.lon0)*340+10,(b.lat1-p.lat)/(b.lat1-b.lat0)*400+10];};
let mapRoute=-1;
function drawMap(){
  $('#mapChips').innerHTML=`<button class="chip ${mapRoute<0?'on':''}" onclick="mapRoute=-1;drawMap()">Todos</button>`+cityRoutes().map(({r,i})=>`<button class="chip ${mapRoute===i?'on':''}" onclick="mapRoute=${i};drawMap()">${r.emoji} ${esc(r.nome)}</button>`).join('');
  const sea=[[-46.372,-23.973],[-46.345,-23.971],[-46.325,-23.976],[-46.312,-23.984],[-46.302,-23.992]].map(c=>xy({lon:c[0],lat:c[1]}));
  const port=[[-46.298,-23.990],[-46.303,-23.975],[-46.302,-23.955],[-46.308,-23.940],[-46.318,-23.930],[-46.335,-23.926],[-46.355,-23.928],[-46.372,-23.931]].map(c=>xy({lon:c[0],lat:c[1]}));
  const water=prefs.hc?'#0d2a3a':'#dbe9f6', land=prefs.hc?'#000':'#fbfafc';
  let s=`<rect width="360" height="420" fill="${land}"/>`;
  if(city==='Belo Horizonte'){ const lg=[[-43.990,-19.852],[-43.982,-19.846],[-43.968,-19.845],[-43.958,-19.849],[-43.962,-19.856],[-43.975,-19.857],[-43.986,-19.858]].map(c=>xy({lon:c[0],lat:c[1]}));
    s+=`<text x="${xy({lon:-43.972,lat:-19.851})[0]}" y="${xy({lon:-43.972,lat:-19.851})[1]}" text-anchor="middle" font-size="9" fill="#7aa3c9" font-weight="700" letter-spacing="2">LAGOA DA PAMPULHA</text>
    <text x="${xy({lon:-43.936,lat:-19.928})[0]-40}" y="${xy({lon:-43.936,lat:-19.928})[1]+48}" text-anchor="middle" font-size="9" fill="#b9b1c6" font-weight="700" letter-spacing="2">PRAÇA DA LIBERDADE</text>`; }
  else s+=`<path d="M0 ${sea[0][1]} ${sea.map(p=>'L'+p.join(' ')).join(' ')} L360 ${sea[sea.length-1][1]} L360 420 L0 420Z" fill="${water}"/>
  <path d="M360 ${port[0][1]} ${port.map(p=>'L'+p.join(' ')).join(' ')} L0 ${port[port.length-1][1]} L0 0 L360 0Z" fill="${water}"/>
  <text x="180" y="405" text-anchor="middle" font-size="11" fill="#7aa3c9" font-weight="700" letter-spacing="3">BAÍA DE SANTOS · ORLA</text>
  <text x="80" y="20" font-size="10" fill="#7aa3c9" font-weight="700" letter-spacing="2">ESTUÁRIO · PORTO</text>`;
  s+=``;
  if(mapRoute>=0){ const pts=R[mapRoute].items.filter(inBox).map(xy); s+=`<polyline points="${pts.map(p=>p.join(',')).join(' ')}" fill="none" stroke="#4a148c" stroke-width="2.5" stroke-dasharray="6 5" opacity=".7"/>`; }
  const inR=mapRoute>=0?new Set(R[mapRoute].items.map(p=>p.id)):null;
  P.filter(inBox).sort((a,b)=>a.ok-b.ok).forEach(p=>{
    const [x,y]=xy(p),dim=inR&&!inR.has(p.id),v=visited.has(p.id),fill=!p.ok?'#bdbdbd':v?'#fff':'#d81b60';
    s+=`<g class="pin" opacity="${dim?.25:1}" onclick="openSheet(${p.id})"><title>${esc(title(p.nome))}</title><circle cx="${x}" cy="${y}" r="${p.ok?7:4.5}" fill="${fill}" stroke="${p.ok?'#d81b60':'#fff'}" stroke-width="${v?3:2}"/></g>`;
    if(p.destaque) s+=`<text x="${x}" y="${y-11}" text-anchor="middle" font-size="13" fill="#f9a825">★</text>`;
    if(inR&&inR.has(p.id)){ const k=R[mapRoute].items.findIndex(q=>q.id===p.id)+1; s+=`<text x="${x+10}" y="${y-8}" font-size="10" font-weight="700" fill="#4a148c">${k}</text>`; }
  });
  if(inBox(me)){ const [x,y]=xy(me); s+=`<circle cx="${x}" cy="${y}" r="6" fill="#1e88e5" stroke="#fff" stroke-width="2.5"/>`; }
  $('#map').innerHTML=s;
}

/* ---------- album ---------- */
function drawGrid(){
  $('#grid').innerHTML=P.filter(inCity).sort((a,b)=>(b.destaque?1:0)-(a.destaque?1:0)||b.ok-a.ok).map(p=>p.ok
    ?`<button class="card" onclick="openSheet(${p.id})" aria-label="${esc(title(p.nome))}${visited.has(p.id)?', descoberto':', ainda não descoberto'}"><div class="ph" style="background-image:url(${p.foto_hoje||p.foto});${visited.has(p.id)?'':'filter:grayscale(.85) brightness(1.05)'}"></div>${p.destaque?'<div class="star">★ Destaque</div>':''}${visited.has(p.id)?'<div class="st">✓</div>':''}<span class="nm">${esc(title(p.nome))}</span></button>`
    :`<div class="card lock" aria-label="${esc(title(p.nome))}, em breve"><div class="ph">🔒</div><span class="nm">${esc(title(p.nome))}</span></div>`).join('');
}

/* ---------- ficha ---------- */
const ACC=[['♿','Rampa / acesso sem degrau'],['🛗','Elevador'],['🦯','Piso tátil'],['🚻','Banheiro acessível'],['🎧','Audioguia'],['🤟','Atendimento em Libras']];
function openSheet(id){
  const p=P[id]; if(!p.ok){ toast('🔒','Em breve','A equipe de arquitetura está finalizando a ficha deste patrimônio.'); return; }
  const v=visited.has(id), d=geoOK(p)?dist(me,p):Infinity, ins=d<=RADIUS;
  const tomb=[p.tomb,p.grau].filter(x=>x&&x!=='-'&&x!=='Sem informações').join(' · ')||'—';
  const fonte=(p.fonte||'').match(/https?:\/\/\S+/);
  $('#sheet').innerHTML=`<div class="cover" style="background-image:url(${p.foto_hoje||p.foto})" role="img" aria-label="Foto de ${esc(title(p.nome))}"><button class="close" onclick="closeSheet()" aria-label="Fechar ficha">✕</button></div>
  <div class="body">
    ${p.destaque?'<span class="tag2" style="display:inline-block;background:#ffd54f;color:#212121;font-size:10px;font-weight:800;border-radius:99px;padding:3px 9px;margin-bottom:6px">★ DESTAQUE · '+esc(p.cidade.toUpperCase())+'</span>':''}<h2>${esc(title(p.nome))}</h2><div class="addr">📍 ${esc(p.local.replace(/\s+/g,' '))}</div>
    ${p.lat&&p.lon?`<button class="sbtn" style="margin-top:10px;width:100%" onclick="comoChegar(${id})">🧭 Como chegar</button>`:''}
    <div class="rowb"><button class="sbtn" onclick="readAloud(${id})">🔊 Ouvir</button><button class="sbtn" onclick="try{speechSynthesis.cancel()}catch(e){}">⏹ Parar</button></div>
    <div class="facts">
      <div class="fact"><small>Inauguração</small><span>${esc(p.inaug||'—')}</span></div>
      <div class="fact"><small>Autor do projeto</small><span>${esc(p.autor&&p.autor!=='Sem informações'?p.autor:'—')}</span></div>
      <div class="fact"><small>Uso original</small><span>${esc(p.uso_orig||'—')}</span></div>
      <div class="fact"><small>Tombamento</small><span>${esc(tomb)}</span></div>
    </div>
    <button class="btn p" id="ck" ${v||!ins?'disabled':''} onclick="checkin(${id})">${v?'✓ Patrimônio descoberto':ins?'📍 Fazer check-in':`🔒 Chegue mais perto · ${d===Infinity?'sem localização':fmt(d)}`}</button>
    ${!v&&!ins?`<button class="skip" onclick="checkin(${id})">Fazer check-in de demonstração</button>`:''}
    ${v&&!quizDone.has(id)?`<button class="btn" style="background:var(--card);border:1.5px solid var(--mag);color:var(--mag)" onclick="quiz(${id})">🎯 Missão: responder o quiz (+50 pts)</button>`:''}
    ${GUIDES[id]?`<button class="guide" onclick="openGuide(${id})">${GUIDE_SVG(54)}<div><b>🎭 Tour guiado com a ${GUIDES[id].nome}</b><small>Deixe o guia do local te apresentar o lugar · ${GUIDES[id].falas.length} paradas</small></div></button>`:''}
    <div class="box"><h4>♿ Acessibilidade do local</h4>${accInfo(p)?`<p style="margin-bottom:8px">${esc(accInfo(p))}</p><p class="note" style="margin:-2px 0 8px">Informação da ficha cadastral.</p>`:''}<div class="acc">${ACC.map(([i,t])=>`<div><span aria-hidden="true">${i}</span>${t}<em>a confirmar</em></div>`).join('')}</div>
      <p class="note">Levantamento item a item em andamento pela equipe de arquitetura.</p></div>
    <div class="box"><h4>🍽️ Perto daqui <span class="soon">EM BREVE</span></h4>
      <div class="tiles"><div><span>🍽️</span>Restaurantes</div><div><span>☕</span>Cafés</div><div><span>🛍️</span>Lojas</div><div><span>🎟️</span>Cupons</div></div>
      <p class="note">Parcerias com o comércio local: quem faz check-in ganha descontos nos estabelecimentos do entorno.</p></div>
    <div class="box"><h4>🕰️ Viagem no tempo <span style="font-weight:400;color:var(--muted);font-size:11px">· ${p.foto_hoje?'foto histórica × foto atual':'prévia'}</span></h4>
      <div class="tt" id="tt" aria-hidden="true"><div class="a ${p.foto_hoje?'real':''}" style="background-image:url(${p.foto})"></div><div class="b" style="background-image:url(${p.foto_hoje||p.foto})"></div><div class="h"></div><span class="l" style="left:8px">ONTEM</span><span class="l" style="right:8px">HOJE</span></div>
      <p class="note">${p.foto_hoje?'Arraste para comparar o antes e o depois.':'Arraste para comparar. No app final, “ontem” mostra a foto histórica do acervo.'}${p.credito?'<br>'+esc(p.credito):''}</p></div>
    ${p.curiosidades?`<div class="box"><h4>💡 Você sabia?</h4><ul class="cur">${p.curiosidades.map(c=>`<li>${esc(c)}</li>`).join('')}</ul></div>`:''}
    ${p.postais?`<div class="box"><h4>✉️ Cartões-postais antigos</h4><div class="post">${p.postais.map(c=>`<figure><div role="img" aria-label="${esc(c.leg)}" style="background-image:url(${c.img})"></div><figcaption>${esc(c.leg)}</figcaption></figure>`).join('')}</div></div>`:''}
    <div class="box"><h4>📜 História</h4><p class="clamp" id="hist">${esc(p.hist)}</p><button class="more" onclick="const h=$('#hist');h.classList.toggle('clamp');this.textContent=h.classList.contains('clamp')?'Ler mais':'Ler menos'">Ler mais</button></div>
    <div class="box"><h4>🎟️ Visitação</h4><p>${esc(p.func||'Consulte o local.')}</p></div>
    ${fonte?`<p class="note">Fonte: <a href="${esc(fonte[0])}" target="_blank" rel="noopener" style="color:var(--mag)">${esc(fonte[0].replace(/^https?:\/\/(www\.)?/,'').split('/')[0])}</a></p>`:''}
    <div style="height:20px"></div></div>`;
  $('#sheet').classList.add('on'); $('#sheet').scrollTop=0; if(!(history.state&&history.state.sheet)) history.pushState({v:cur,sheet:1},'',location.hash); slider(); setTimeout(()=>$('#sheet .close').focus(),50);
}
function hideSheet(){ $('#sheet').classList.remove('on'); }
function closeSheet(){ if(history.state&&history.state.sheet) history.back(); else hideSheet(); }
function readAloud(id){ const p=P[id]; say(`${title(p.nome)}. Inaugurado em ${p.inaug||'data não informada'}. ${p.hist} ${p.curiosidades?'Você sabia? '+p.curiosidades.join(' '):''}`,true); }
function slider(){ const t=$('#tt'); if(!t) return; const b=t.querySelector('.b'),h=t.querySelector('.h');
  const set=x=>{const r=t.getBoundingClientRect();const q=Math.min(100,Math.max(0,(x-r.left)/r.width*100));b.style.clipPath=`inset(0 0 0 ${q}%)`;h.style.left=q+'%';};
  let d=false; t.onpointerdown=e=>{d=true;t.setPointerCapture(e.pointerId);set(e.clientX)}; t.onpointermove=e=>d&&set(e.clientX); t.onpointerup=()=>d=false; }
function checkin(id){
  visited.add(id); if(cur==='perfil') drawPerfil(); points+=100; save(); progress(); drawGrid(); if(cur==='explorar') tick();
  const r=R.find(r=>r.items.some(p=>p.id===id)&&r.items.every(p=>visited.has(p.id)));
  if(r){ points+=300; save(); progress(); toast('🏆','Roteiro completo!',`Você concluiu “${r.nome}”. +300 pts de bônus.`); say(`Parabéns! Roteiro ${r.nome} completo.`); }
  else { toast('🎉','Patrimônio descoberto!',`+100 pts. Agora complete a missão do quiz!`); say(`${title(P[id].nome)} descoberto. Mais cem pontos.`); }
  openSheet(id);
}

/* ---------- quiz ---------- */
function makeQuiz(p){
  const y=parseInt(p.inaug);
  if(y>1500&&y<2030&&String(p.inaug).trim().length<=6){
    const opts=[y,y+[-37,-22,-15][p.id%3],y+[18,29,41][p.id%3]].sort(()=>Math.random()-.5);
    return {q:`Em que ano ${title(p.nome)} foi inaugurado?`,opts:opts.map(String),a:String(y),ex:`Inaugurado em ${y}.`};
  }
  const others=[...new Set(P.filter(o=>o.ok&&o.id!==p.id&&o.uso_atual&&o.uso_atual!==p.uso_atual).map(o=>o.uso_atual))].slice(0,2);
  return {q:`Qual é o uso atual de ${title(p.nome)}?`,opts:[p.uso_atual,...others].sort(()=>Math.random()-.5),a:p.uso_atual,ex:`Hoje funciona como: ${p.uso_atual}.`};
}
function quiz(id){
  const p=P[id], z=makeQuiz(p);
  modal(`<p class="note" style="margin:0">🎯 Missão · ${esc(title(p.nome))}</p><h3 style="margin-top:6px">${esc(z.q)}</h3>
   <div id="opts">${z.opts.map(o=>`<button class="opt" data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div><div id="qres"></div>`);
  say(z.q+' Opções: '+z.opts.join(', '));
  document.querySelectorAll('#opts .opt').forEach(b=>b.onclick=()=>{
    const ok=b.dataset.o===z.a;
    document.querySelectorAll('#opts .opt').forEach(x=>{x.disabled=true; if(x.dataset.o===z.a) x.classList.add('ok');});
    if(!ok) b.classList.add('no');
    if(ok){ points+=50; quizDone.add(id); save(); progress(); }
    $('#qres').innerHTML=`<p style="margin-top:12px;font-weight:700">${ok?'✅ Acertou! +50 pts':'❌ Quase!'}</p><p class="note">${esc(z.ex)}</p><button class="btn p" style="margin-top:10px" onclick="closeModal();openSheet(${id})">Continuar</button>`;
    say((ok?'Acertou! Mais cinquenta pontos. ':'Quase! ')+z.ex);
  });
}

/* ---------- guia-personagem ---------- */
const accInfo=p=>{const m=(p.func||'').match(/Acessibilidade:\s*([^\n]+)/);return m?m[1].trim():'';};
const GUIDE_SVG=(s,talk)=>`<svg viewBox="0 0 120 120" width="${s}" height="${s}" aria-hidden="true" class="${talk?'talk':''}" style="flex-shrink:0">
  <rect x="14" y="10" width="92" height="10" rx="5" fill="#4a148c"/>
  <path d="M18 18 C22 60 14 90 24 112 L58 112 C50 80 54 44 58 18Z" fill="#d81b60"/>
  <path d="M102 18 C98 60 106 90 96 112 L62 112 C70 80 66 44 62 18Z" fill="#c2185b"/>
  <path d="M30 22 C33 60 28 88 34 110M46 22 C47 60 42 88 46 110M90 22 C87 60 92 88 86 110M74 22 C73 60 78 88 74 110" stroke="#f06292" stroke-width="2" fill="none" opacity=".6"/>
  <circle cx="60" cy="58" r="24" fill="#ffe0b2"/>
  <circle cx="51" cy="54" r="3.5" fill="#212121"/><circle cx="69" cy="54" r="3.5" fill="#212121"/>
  <circle cx="45" cy="63" r="4" fill="#f06292" opacity=".5"/><circle cx="75" cy="63" r="4" fill="#f06292" opacity=".5"/>
  <ellipse class="mouth" cx="60" cy="67" rx="7" ry="4.5" fill="#880e4f" style="transform-origin:60px 67px"/>
  <path d="M52 86 L60 82 L68 86 L60 90Z" fill="#4a148c"/></svg>`;
const GUIDES={};
(()=>{ const bc=byName('TEATRO MUNICIPAL BRAZ CUBAS'); if(!bc) return;
  GUIDES[bc.id]={nome:'Cortina',falas:[
   'Olá! Eu sou a Cortina, a guia do Teatro Municipal Braz Cubas. Seja bem-vindo! Fui inaugurado em 10 de março de 1979 e ganhei o nome de Brás Cubas, o fundador da Vila de Santos.',
   'Repare na plateia: são 544 poltronas, todas com visão perfeita do palco, que tem 543 metros quadrados. Aqui já se apresentaram balé, canto lírico, peças de teatro e até óperas.',
   'Meu palco tem cenários que se movem eletricamente e um ciclorama, que projeta efeitos especiais. A cenotécnica é de Aldo Calvo e a acústica, do arquiteto polonês Ivo Sresnewsky.',
   'O projeto é dos arquitetos Abrahão Sanovicz, Julio Katinsky e Oswaldo Corrêa Gonçalves. Eu faço parte do Centro de Cultura Patrícia Galvão, que também abriga a Hemeroteca e o Museu da Imagem e do Som.',
   'Antes de ir embora: a programação muda a cada temporada, então confira os espetáculos antes de vir. Obrigada pela visita, e bom passeio!'
  ]};
})();
let gStep=0,gId=null;
function openGuide(id){ gId=id; gStep=0; renderGuide(); }
function renderGuide(){
  const g=GUIDES[gId], last=gStep===g.falas.length-1;
  modal(`<div class="gstage">${GUIDE_SVG(150,true)}<div><b class="mont" style="font-size:1.15em">${g.nome}</b> <span class="val">Roteiro a validar pela equipe</span></div></div>
   <div class="bubble" aria-live="polite">${esc(g.falas[gStep])}</div>
   <div class="dots" aria-hidden="true">${g.falas.map((_,i)=>`<i class="${i===gStep?'on':''}"></i>`).join('')}</div>
   <div class="rowb" style="margin-top:0"><button class="sbtn" onclick="${gStep?'gStep--;renderGuide()':'closeModal();try{speechSynthesis.cancel()}catch(e){}'}">${gStep?'← Anterior':'Sair'}</button>
   <button class="sbtn" onclick="say(GUIDES[gId].falas[gStep],true)">🔊</button>
   <button class="sbtn p" onclick="${last?`closeModal();try{speechSynthesis.cancel()}catch(e){}`:'gStep++;renderGuide()'}">${last?'Concluir ✓':'Próximo →'}</button></div>
   <p class="note" style="text-align:center">Texto baseado na ficha cadastral. No futuro: o tour por dentro do edifício, em 360° ou realidade aumentada.</p>`);
  if(prefs.voz) say(g.falas[gStep],true);
}

/* ---------- perfil ---------- */
function drawPerfil(){
  const n=[...visited].filter(i=>P[i]&&P[i].ok).length;
  const done=R.filter(r=>r.items.every(p=>visited.has(p.id)));
  $('#v-perfil').innerHTML=`<div class="prof"><div class="av" aria-hidden="true">EX</div><div><b class="mont" style="font-size:1.15em">Explorador(a)</b><p class="note" style="margin:2px 0 0">Avatar personalizável <span class="soon">EM BREVE</span></p></div></div>
  <div class="stats"><div><b>${points}</b><small>pontos</small></div><div><b>${n}</b><small>descobertos</small></div><div><b>${quizDone.size}</b><small>missões</small></div></div>
  <div class="box"><h4>🏅 Selos de roteiro</h4><div class="badges">${R.map(r=>`<span class="badge ${done.includes(r)?'on':''}">${r.emoji} ${esc(r.nome)}</span>`).join('')}</div></div>
  <div class="box"><h4>🏆 Ranking entre amigos <span class="soon">EM BREVE</span></h4>
    <div class="rk"><span class="pos">1º</span><div class="av" style="width:34px;height:34px;font-size:12px">EX</div><b style="flex:1">Você</b><b>${points} pts</b></div>
    ${[2,3,4].map(k=>`<div class="rk ghost" aria-hidden="true"><span class="pos">${k}º</span><div class="ph"></div><div class="bar2"></div></div>`).join('')}
    <p class="note">Convide amigos e compita para ver quem descobre mais patrimônios.</p></div>
  <div class="box"><h4>🎟️ Meus cupons <span class="soon">EM BREVE</span></h4><p class="note" style="margin:0">Descontos em restaurantes, cafés e lojas parceiras perto dos patrimônios.</p></div>
  <div class="box"><h4>⭐ PatrimonyGO Premium <span class="soon">EM BREVE</span></h4><p class="note" style="margin:0">Roteiros exclusivos e personalizados, com opção de contratar um guia pelo app.</p></div>`;
}

/* ---------- ui ---------- */
function modal(h){ $('#modalIn').innerHTML=h; $('#modal').classList.add('on'); setTimeout(()=>{const f=$('#modalIn button');f&&f.focus();},50); }
function closeModal(){ $('#modal').classList.remove('on'); }
$('#modal').onclick=e=>{ if(e.target.id==='modal') closeModal(); };
let tt; function toast(i,h,p){ const t=$('#toast'); t.innerHTML=`<div class="big" aria-hidden="true">${i}</div><h3 class="mont">${esc(h)}</h3><p>${esc(p)}</p>`; t.classList.add('on'); clearTimeout(tt); tt=setTimeout(()=>t.classList.remove('on'),2400); t.onclick=()=>t.classList.remove('on'); }
document.addEventListener('keydown',e=>{ if(e.key==='Escape'){ closeModal(); closeSheet(); } });

applyPrefs(); setCity(city);
