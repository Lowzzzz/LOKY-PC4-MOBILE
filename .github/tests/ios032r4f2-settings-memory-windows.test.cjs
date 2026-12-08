'use strict';
const fs=require('fs');
const vm=require('vm');
const assert=require('assert');

const src=fs.readFileSync('site/mobile-features.js','utf8');

function element(id=''){
  const el={
    id,
    tagName:'',
    className:'',
    textContent:'',
    value:'',
    dataset:{},
    attrs:{},
    children:[],
    listeners:{},
    disabled:false,
    parentNode:null,
    classList:{
      set:new Set(),
      add(...x){x.forEach(v=>this.set.add(v));},
      remove(...x){x.forEach(v=>this.set.delete(v));},
      contains(x){return this.set.has(x);},
      toggle(x,on){if(on===undefined){this.set.has(x)?this.set.delete(x):this.set.add(x);return this.set.has(x);}if(on)this.set.add(x);else this.set.delete(x);return on;},
    },
    appendChild(child){child.parentNode=this;this.children.push(child);return child;},
    removeChild(child){const i=this.children.indexOf(child);if(i>=0)this.children.splice(i,1);child.parentNode=null;return child;},
    remove(){if(this.parentNode)this.parentNode.removeChild(this);},
    setAttribute(k,v){this.attrs[k]=String(v);},
    addEventListener(type,fn){(this.listeners[type]||(this.listeners[type]=[])).push(fn);},
    dispatch(type,event={}){for(const fn of this.listeners[type]||[])fn({...event,target:this,currentTarget:this});},
  };
  Object.defineProperty(el,'firstChild',{get(){return this.children[0]||null;}});
  return el;
}

const body=element('body');
const root=element('html');
const conversationShell=element('conversation-shell');
conversationShell.classList.add('conversation-shell');
const els={
  conversationState:element('conversationState'),
  userTranscript:element('userTranscript'),
  talkButton:element('talkButton'),
};

const track={kind:'audio',readyState:'live',enabled:true};
const liveState={
  suppressPlaybackUntil:0,
  playing:new Set(),
  playCursor:0,
  audioContext:{currentTime:2},
  userSpeaking:false,
  mediaStream:{getAudioTracks:()=>[track]},
};

const store={};
const localStorage={
  getItem:k=>Object.prototype.hasOwnProperty.call(store,k)?store[k]:null,
  setItem:(k,v)=>{store[k]=String(v);},
  removeItem:k=>{delete store[k];},
};

class FakeObserver{constructor(cb){this.cb=cb;}observe(){}disconnect(){}}
class FakeWS{
  constructor(url){this.url=url;this.sent=[];this.readyState=1;}
  send(data){this.sent.push(data);}
}
FakeWS.OPEN=1;

const document={
  body,
  documentElement:root,
  getElementById:id=>els[id]||null,
  querySelector:q=>q==='.conversation-shell'?conversationShell:null,
  createElement:tag=>{const el=element();el.tagName=String(tag).toUpperCase();return el;},
};

let parseCount=0;
const instrumentedJSON={
  parse(text){parseCount++;return JSON.parse(text);},
  stringify:JSON.stringify,
};

const context={
  console,
  document,
  localStorage,
  MutationObserver:FakeObserver,
  WebSocket:FakeWS,
  window:null,
  setTimeout,
  clearTimeout,
  Date,
  JSON:instrumentedJSON,
  Number,
};
context.window=context;
context.requestAnimationFrame=fn=>{fn();return 1;};
context.LOKY_PC4_LIVE={state:liveState};
vm.createContext(context);
vm.runInContext(src,context,{filename:'mobile-features.js'});

const api=context.LOKY_PC4_FEATURES;
assert(api,'feature API missing');
assert.equal(api.version,'0.3.2R4F7-voice-personality-profiles');

// Dock contract: left slots remain reserved; right slots become actionable.
assert.equal(api.slots.length,4);
assert.equal(api.slots[0].disabled,true);
assert.equal(api.slots[1].disabled,true);
assert.equal(api.slots[2].disabled,false);
assert.equal(api.slots[3].disabled,false);
assert(api.slots[2].classList.contains('feature-settings'));
assert(api.slots[3].classList.contains('feature-memory'));

// Thinking gate from R4F1R2 stays intact.
els.conversationState.textContent='PENSANDO';
api.thinkingGate.sync();
assert.equal(track.enabled,false);
els.conversationState.textContent='ESCUCHANDO';
api.thinkingGate.sync();
assert.equal(track.enabled,true);

// Settings persist and include speech mode + voice + personality without touching PCM frames.
assert.equal(api.settings.speechMode,'natural');
assert.equal(api.settings.voice,'kore');
assert.equal(api.settings.personality,'natural');
assert.equal(api.settings.voiceName(),'Kore');
assert.equal(api.settings.setSpeechMode('vulgar'),true);
assert.equal(api.settings.setVoice('sulafat'),true);
assert.equal(api.settings.setPersonality('experta'),true);
assert.equal(api.settings.speechMode,'vulgar');
assert.equal(api.settings.voice,'sulafat');
assert.equal(api.settings.personality,'experta');
assert.equal(api.settings.voiceName(),'Sulafat');
assert(api.settings.instruction().includes('VULGAR'));
assert(api.settings.personalityInstruction().includes('EXPERTA'));
assert.equal(Object.keys(api.voices).length,8);
assert.equal(Object.keys(api.personalities).length,8);

// Manual memories are visible to context, and can be deleted.
api.memory.clear();
assert.equal(api.memory.addManual('El nombre de mi perro es Loki'),true);
let memories=api.memory.snapshot();
assert.equal(memories.length,1);
assert.equal(memories[0].source,'manual');
assert(api.memory.context().includes('El nombre de mi perro es Loki'));
const memoryAt=memories[0].at;
assert.equal(api.memory.forget(memoryAt),true);
assert.equal(api.memory.snapshot().length,0);
api.memory.addManual('Mi bebida favorita es café');

function textTree(node){
  let out=String(node?.textContent||'');
  for(const child of node?.children||[])out+=' '+textTree(child);
  return out;
}

// Full-screen settings window opens, has mode choices, and closes without reload/navigation.
api.windows.openSettings();
assert(api.windows.active,'settings window not active');
assert(body.classList.contains('loky-window-open'));
let settingsText=textTree(api.windows.active);
assert(settingsText.includes('CONFIGURACIÓN'));
assert(settingsText.includes('Vulgar'));
assert(settingsText.includes('PERSONALIDAD'));
api.windows.close(true);
assert.equal(api.windows.active,null);
assert(!body.classList.contains('loky-window-open'));

// Memory window exposes memories plus future organizer sections.
api.windows.openMemory();
assert(api.windows.active,'memory window not active');
const memoryText=textTree(api.windows.active);
assert(memoryText.includes('MEMORIAS'));
assert(memoryText.includes('Mi bebida favorita es café'));
assert(memoryText.includes('RECORDATORIOS'));
assert(memoryText.includes('CALENDARIO'));
assert(memoryText.includes('ALARMAS'));
api.windows.close(true);

// Fresh setup receives memory + speech style. Realtime PCM remains on direct send hot path.
const ws=new FakeWS('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=x');
ws.send(JSON.stringify({setup:{systemInstruction:{parts:[{text:'BASE'}]},sessionResumption:{}}}));
const setup=JSON.parse(ws.sent[0]);
const setupText=setup.setup.systemInstruction.parts.map(x=>x.text||'').join('\n');
assert(setupText.includes('BASE'));
assert(setupText.includes('Mi bebida favorita es café'));
assert(setupText.includes('Modo de hablar VULGAR'));
assert(setupText.includes('Personalidad EXPERTA'));
assert.equal(setup.setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName,'Sulafat');

// Resumption frames remain untouched by the profile layer.
const resumed=new FakeWS('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=x');
const resumeFrame={setup:{
  generationConfig:{speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:'Kore'}}}},
  systemInstruction:{parts:[{text:'BASE'}]},
  sessionResumption:{handle:'resume-123'}
}};
resumed.send(JSON.stringify(resumeFrame));
assert.deepEqual(JSON.parse(resumed.sent[0]),resumeFrame);

const parseBeforePcm=parseCount;
for(let i=0;i<200;i++)ws.send('{"realtimeInput":{"audio":{"data":"AAAA","mimeType":"audio/pcm;rate=16000"}}}');
assert.equal(parseCount,parseBeforePcm,'PCM entered settings/memory JSON parse path');

// Silence contract remains available.
api.silence();
assert.equal(api.silenced,true);
assert(body.classList.contains('loky-silenced'));
api.resume();
assert.equal(api.silenced,false);

// Exercise the real PCM scheduler and server-content handler with the feature
// silence getter. No microphone, AudioContext device, network or real audio.
const liveSource=fs.readFileSync('site/live-mobile.js','utf8');
function liveFunction(name){const start=liveSource.search(new RegExp('  (?:async )?function '+name+'\\('));assert(start>=0,name);const end=liveSource.indexOf('\n  }',start);return liveSource.slice(start,end+4);}
const scheduled=[];
liveState.audioContext={currentTime:2,state:'running',destination:{},createBuffer(channels,count,rate){return {duration:count/rate,getChannelData:()=>new Float32Array(count)};},createBufferSource(){const source={connect(){},start(at){this.at=at;scheduled.push(this);},stop(){this.stopped=true;this.onended?.();}};return source;}};
context.state=liveState;context.ui={me:els.userTranscript,loky:element('lokyTranscript')};
context.base64ToInt16=()=>new Int16Array(240);
context.setState=label=>{els.conversationState.textContent=label;api.thinkingGate.sync();};
for(const name of ['clearPlayback','outputNode','playPcm24k','handleServerContent'])vm.runInContext(liveFunction(name),context);
const audioPacket={modelTurn:{parts:[{inlineData:{mimeType:'audio/pcm',data:'FAKE_PCM'}}]}};
for(let cycle=0;cycle<10;cycle++){
  liveState.userSpeaking=false;api.resume();context.clearPlayback();
  const count=scheduled.length;context.handleServerContent(audioPacket);context.handleServerContent(audioPacket);
  assert.equal(scheduled.length,count+2,'one source per PCM chunk');assert.equal(liveState.playing.size,2);
  assert(Math.abs(scheduled.at(-1).at-(scheduled.at(-2).at+.01))<1e-9,'PCM scheduling gap');
  api.handlePhrase(cycle%2?'silencio':'LOKY silencio');
  assert.equal(liveState.playing.size,0);assert(scheduled.at(-1).stopped&&scheduled.at(-2).stopped);assert.equal(track.enabled,true,'silence must still hear wake phrase');
  context.handleServerContent(audioPacket);context.handleServerContent({turnComplete:true});context.handleServerContent(audioPacket);
  assert.equal(scheduled.length,count+2,'late server PCM must remain muted even after core resets suppression');
  api.handlePhrase(cycle%2?'háblame':'LOKY háblame');assert.equal(api.silenced,false);
  context.handleServerContent(audioPacket);assert.equal(scheduled.length,count+3,'resume schedules once');
  liveState.userSpeaking=true;context.handleServerContent(audioPacket);assert.equal(scheduled.length,count+3,'user interruption must suppress playback');
  context.handleServerContent({interrupted:true});assert.equal(liveState.playing.size,0);
  liveState.userSpeaking=false;context.handleServerContent(audioPacket);assert.equal(scheduled.length,count+4,'return to conversation schedules once');
  context.clearPlayback();context.handleServerContent({turnComplete:true});
}
console.log('PASS: 10 silence/wake cycles, late PCM suppression, queue clearing, interruption, contiguous PCM scheduling and no duplicates. Synthetic audio only.');
console.log('R4F2 settings/memory windows tests PASS');
