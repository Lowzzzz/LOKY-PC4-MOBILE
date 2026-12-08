// LOKY PC4 Mobile 0.3.3 · la esfera de metal líquido reemplaza a la mascota.
const assert=require('assert');
const fs=require('fs');
const path=require('path');
const site=path.join(__dirname,'..','..','site');
const read=f=>fs.readFileSync(path.join(site,f),'utf8');
const index=read('index.html'),shell=read('sphere-shell.js'),sw=read('sw.js'),nav=read('pet-navigation.js'),css=read('sphere-shell.css');

// La página carga la esfera y ya no carga la mascota ni la tienda.
assert(index.includes('<canvas id="lokyMetal"'));
assert(index.includes('<script src="./sphere-shell.js?v=lug1"></script>'));
assert(index.includes('<link rel="stylesheet" href="./sphere-shell.css?v=metal3">'));
for(const gone of ['pet-renderer.js','pet-commands.js','pet-mobile.js','pet-store.js','pet-store-model.js','pet-store.css','id="mobilePet"','Mascota','Tienda'])
  assert(!index.includes(gone),'index.html todavía menciona '+gone);
for(const gone of ['pet-renderer.js','pet-commands.js','pet-mobile.js','pet-store.js','pet-store-model.js','pet-store.css','pet-assets','store-assets','assets/owner3d','assets/owner3d-rig-v2'])
  assert(!fs.existsSync(path.join(site,gone)),'debe borrarse '+gone);
assert(fs.existsSync(path.join(site,'assets/owner3d-rig-v3')),'el tutor de idiomas sigue usando owner3d-rig-v3');

// El sombreador es el de LOKY PC: púas de ferrofluido (42 direcciones), gotas, acabados y la gota del dedo.
for(const piece of ['uniform vec3 D[42]','float body(vec3 p)','float bead(vec3 p)','vec3 env(vec3 d)','FIN<.5','DROPS>.5','smin(d,bead(p)'])
  assert(shell.includes(piece),'falta '+piece);
// Colores por estado y API que usa el menú.
for(const s of ['IDLE','LISTENING','THINKING','SPEAKING','RECONNECTING','ERROR','SILENCED'])assert(shell.includes(s+':{c:'));
for(const k of ['act','stop','resolveState','openMenu','renderSection:renderTab','inspect'])assert(shell.includes(k));
assert(shell.includes("window.LokyMobilePet="));
// Gemini ya no recibe la herramienta del perro.
assert(!shell.includes('mobile_pet_action'));
assert(shell.includes('esfera de metal líquido'));
// Calidad adaptable y pausa en segundo plano o en modo Sismos.
assert(shell.includes('quality=Math.max(.6'));
assert(shell.includes('const minGap=active()?15.5:32'));
assert(shell.includes('const BASE_SCALE=.72'));
assert(shell.includes("'/diag'"));
assert(shell.includes('document.hidden'));
assert(shell.includes('loky-seismic-mode'));
assert(css.includes('.pet-candidate .loky-seismic-mode #lokyMetal{display:none}'));
assert(css.includes('metal-fallback'));

// El menú: Esfera, Funciones y Ajustes (sin Tienda, Cuidados ni Inventario).
assert(nav.includes("[['Esfera','actions'],['Funciones','tools'],['Ajustes','settings']]"));
assert(!nav.includes('window.LokyStore.open'));

// Service Worker: guarda la esfera y no la mascota.
assert(sw.includes("const VERSION='loky-pc4-mobile-ios-0.6.2-metal-sphere4-lug1'"));
assert(sw.includes("'./sphere-shell.js?v=lug1'"));
for(const gone of ['pet-renderer','pet-commands','pet-store','pet-assets','store-assets','pet-mobile.js'])assert(!sw.includes(gone),'sw.js todavía guarda '+gone);
console.log('mobile-metal-sphere: ok');
// 0.5.0 · Controlar la PC desde el iPhone: herramienta loky_pc en Gemini y cuadro en Funciones.
assert(shell.includes("name:'loky_pc'"));
assert(shell.includes("+'/pc'"));
assert(shell.includes("action:'ask'")&&shell.includes("action:'result'"));
assert(shell.includes('toolResponse:{functionResponses:[{id:call.id,name:call.name,response}]}'));
assert(shell.includes('Pedirle algo a la PC'));
console.log('mobile-loky-pc: ok');
// 0.6.0 · Acciones del iPhone: se arman bien los enlaces (llamar, WhatsApp, rutas, calendario…).
{
  const start=shell.indexOf('  const enc=encodeURIComponent;'),end=shell.indexOf('  let actionCard=null;');
  assert(start>0&&end>start);
  const vm=require('vm');const ctx={URL:{createObjectURL:()=>'blob:x'},Blob:class{constructor(p){this.text=p.join('')}},Date,Math,Number,String,encodeURIComponent,isNaN};
  vm.createContext(ctx);vm.runInContext(shell.slice(start,end)+';this.buildAction=buildAction;this.icsFor=icsFor;',ctx);
  const b=ctx.buildAction;
  assert.strictEqual(b({tipo:'llamar',numero:'(787) 555-1234'}).url,'tel:+17875551234');
  assert(b({tipo:'llamar'}).error);
  assert.strictEqual(b({tipo:'whatsapp',numero:'787 555 1234',texto:'voy tarde'}).url,'https://wa.me/17875551234?text=voy%20tarde');
  assert.strictEqual(b({tipo:'mensaje',numero:'7875551234',texto:'hola'}).url,'sms:+17875551234&body=hola');
  assert.strictEqual(b({tipo:'waze',destino:'Plaza Las Américas'}).url,'https://waze.com/ul?q=Plaza%20Las%20Am%C3%A9ricas&navigate=yes');
  assert(b({tipo:'mapa',destino:'Mayagüez Mall'}).url.startsWith('https://www.google.com/maps/dir/?api=1&destination='));
  assert(b({tipo:'spotify',busqueda:'Bad Bunny'}).url.endsWith('Bad%20Bunny'));
  const ics=ctx.icsFor({titulo:'Dentista',inicio:'2026-12-10T15:00:00-04:00',duracion_min:30});
  assert(ics.includes('DTSTART:20261210T190000Z')&&ics.includes('DTEND:20261210T193000Z')&&ics.includes('SUMMARY:Dentista'));
  assert(b({tipo:'calendario',titulo:'x',inicio:'no es fecha'}).error);
  assert(b({tipo:'otra'}).error);
  assert(shell.includes("name:'accion_iphone'"));
  console.log('mobile-iphone-actions: ok');
}
// 0.6.2 · Lugares: guardar dónde estacioné, ruta de vuelta y compartir ubicación.
for(const t of ["'guardar_lugar'","'ir_lugar_guardado'","'compartir_ubicacion'","navigator.geolocation.getCurrentPosition","travelmode=${mode}","https://maps.google.com/?q=${pos.lat},${pos.lng}","response=await iphoneAction(call.args)"])assert(shell.includes(t),'falta '+t);
{
  const a=shell.indexOf("  const placeKey="),b=shell.indexOf("\n",a);
  const placeKey=eval('('+shell.slice(a,b).replace(/^\s*const placeKey=/,'').replace(/;$/,'')+')');
  for(const t of ['donde estacioné el carro','estacionamiento','mi carro','dónde parqueé',undefined,''])assert.strictEqual(placeKey(t),'estacionamiento',String(t));
  assert.strictEqual(placeKey('Restaurante El Bohío'),placeKey('el restaurante el bohio'));
}
assert(!fs.existsSync(path.join(site,'sphere-mobile.js')));
console.log('mobile-places: ok');
