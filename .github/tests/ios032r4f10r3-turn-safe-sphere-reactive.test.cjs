'use strict';
const fs=require('fs');
const assert=require('assert');

// La esfera vieja de partículas (sphere-mobile.js) se borró en 0.6.2: la reemplazó sphere-shell.js.
const live=fs.readFileSync('site/live-mobile.js','utf8');
const index=fs.readFileSync('site/index.html','utf8');

assert(!fs.existsSync('site/sphere-mobile.js'),'sphere-mobile.js ya no debe existir');

// The original sphere source stays frozen; the M2 screen uses the pet instead.
assert(!index.includes('<script src="./sphere-mobile.js'));
assert(index.includes('<script src="./sphere-shell.js?v=lug1"></script>'));
assert(index.includes('<script src="./live-mobile.js?v=0.6.1vuelta1"></script>'));

assert(live.includes("const VERSION='0.3.2R4-pc4-conversation-port'"));
assert(live.includes('const END_SILENCE_MS=850'));
assert(live.includes('userSpeaking:false'));
assert(live.includes('playing:new Set()'));


console.log('R4F10R3 turn-safe reactive sphere tests PASS');
