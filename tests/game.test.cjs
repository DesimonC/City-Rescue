const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const elements=new Map();class Element{constructor(){this.children=[];this.value='';this.style={};this.classList={add(){},remove(){},toggle(){}}}set id(v){this._id=v;elements.set(v,this)}get id(){return this._id}append(...x){this.children.push(...x);if(!this.value&&x[0]?.value)this.value=x[0].value}replaceChildren(...x){this.children=x}setAttribute(){}addEventListener(){}}
const document={getElementById(id){if(!elements.has(id))elements.set(id,new Element());return elements.get(id)},createElement(){return new Element()}};document.getElementById('playerCount').value='2';const timers=new Map();let timerId=0;const ctx=vm.createContext({document,console,confirm:()=>true,setTimeout:fn=>{timers.set(++timerId,fn);return timerId},clearTimeout:id=>timers.delete(id)});vm.runInContext(fs.readFileSync('cities.js','utf8')+fs.readFileSync('city-rescue-board.js','utf8'),ctx);const run=s=>vm.runInContext(s,ctx);
assert.equal(run('Object.keys(CITIES).length'),7);
for(const city of run('Object.keys(CITIES)')){
 run(`$('cityChoice').value=${JSON.stringify(city)};startGame()`);
 assert.equal(run('city'),city);assert.equal(run('places().length'),21);assert.equal(run('new Set(places().map(x=>x.name)).size'),21);assert.equal(run('players[0].zone'), 'I');assert.equal(run('players[0].position'),10);assert.equal(run("$('board').children.length"),47);assert.equal(run("$('board').children.at(-1).children[0].textContent"),city);
 assert.equal(run('CITIES[city].outer.length'),32);assert.equal(run('CITIES[city].inner.length'),16);assert.equal(run('CITIES[city].outer[28]'),run('CITIES[city].inner[14]'));
}
run("players[0].zone='O';players[0].position=28;rolled=true;takeConnector()");assert.equal(run('keyFor(players[0])'),'I14');run('takeConnector()');assert.equal(run('keyFor(players[0])'),'I14');
run("players[0].zone='O';players[0].position=10;travelUsed=false;taxiRide('I6')");assert.equal(run('keyFor(players[0])'),'I6');
run("players[0].zone='I';players[0].position=3;land(players[0])");assert.equal(run('keyFor(players[0])'),'I0');assert.ok(run('players[0].assignment'));
run("players[0].position=11;players[0].credits=3;land(players[0])");assert.equal(run('players[0].credits'),6);
run("players[0].position=12;land(players[0])");assert.equal(run('players[0].credits'),4);
run("players[0].zone='O';players[0].position=1;attempted=false;Math.random=()=>0;handleIncident()");assert.equal(run('attempted'),true);run('Math.random=()=>0.99;handleIncident()');assert.equal(run('players[0].handled.length'),0);
run('attempted=false;handleIncident()');assert.equal(run('players[0].handled.length'),1);
run("players[0].zone='I';players[0].position=10;land(players[0])");assert.equal(run('gameOver'),false);
run("players[0].handled=['O1','O3','O6'];land(players[0])");assert.equal(run('gameOver'),true);
run("$('cityChoice').value='Liverpool';startGame()");assert.equal(run('players[0].handled.length'),0);assert.equal(run('gameOver'),false);
console.log('PASS: seven city boards, 21 locations each, titles, new-game reset, connectors, taxis, Go Back, assignments, cash, tax, one-attempt limit and Finish.');

run("$('gameMode').value='watch';updateMode();startGame()");
assert.equal(run('players.length'),2);assert.equal(run('players[0].name'),'Computer 1');assert.equal(timers.size,1);
run('computerStep()');assert.equal(run('rolled'),true);assert.equal(timers.size,1);
run("players[0].zone='O';players[0].position=1;attempted=false;computerStep()");assert.equal(run('players[0].handled.length'),1);
run('computerStep()');assert.equal(run('current'),1);
run('showSetup()');assert.equal(timers.size,0);const previous=run('current');run('computerStep()');assert.equal(run('current'),previous);
run("startGame();players[0].handled=['O1','O3','O6'];players[0].position=10;finishGame(players[0])");assert.equal(timers.size,0);
run("$('gameMode').value='human';updateMode();startGame()");assert.equal(timers.size,0);assert.equal(run("$('rollButton').disabled"),false);
console.log('PASS: two-computer mode, automatic movement/calls/turns, timer cleanup and human mode reset.');
run('Math.random=(()=>{let seed=54321;return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}})()');
for(const city of run('Object.keys(CITIES)')){
 run(`$('gameMode').value='watch';$('cityChoice').value=${JSON.stringify(city)};startGame()`);
 let steps=0;while(!run('gameOver')&&steps++<10000)run('computerStep()');
 assert.ok(run('gameOver'),'Computer game finishes in '+city);assert.equal(timers.size,0);
}
console.log('PASS: complete computer-v-computer games finish in all seven cities.');
for(const name of run('Object.keys(CITIES)')){
 run(`$('gameMode').value='human';$('cityChoice').value=${JSON.stringify(name)};startGame()`);
 const symbol=['Paris','Amsterdam','Dublin'].includes(name)?'€':'£';
 assert.equal(run("$('creditCount').textContent"),symbol+'300');
 run("players[0].zone='O';players[0].position=5;land(players[0]);render()");
 assert.ok(run('logs[0]').includes(symbol+'200'));assert.equal(run("$('creditCount').textContent"),symbol+'100');
}
console.log('PASS: city currencies and tax displays.');
