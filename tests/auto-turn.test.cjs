const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const elements=new Map(),timers=new Map();let timerId=0;
class Element{
 constructor(){this.children=[];this.value='';this.style={setProperty(){}};this.classes=new Set();this.classList={add:c=>this.classes.add(c),remove:c=>this.classes.delete(c),toggle:(c,force)=>force?this.classes.add(c):this.classes.delete(c)};this.offsetWidth=320;this.offsetHeight=200;}
 set id(v){this._id=v;elements.set(v,this)} get id(){return this._id}
 append(...x){this.children.push(...x);if(!this.value&&x[0]?.value)this.value=x[0].value}
 replaceChildren(...x){this.children=x} setAttribute(){} addEventListener(){} showModal(){this.open=true} close(){this.open=false}
 getBoundingClientRect(){return {left:0,top:0,width:500,height:500}}
}
const document={getElementById(id){if(!elements.has(id))elements.set(id,new Element());return elements.get(id)},createElement(){return new Element()}};
document.getElementById('playerCount').value='2';
const ctx=vm.createContext({document,console,innerWidth:1000,innerHeight:800,confirm:()=>true,setTimeout:(fn,delay)=>{timers.set(++timerId,{fn,delay});return timerId},clearTimeout:id=>timers.delete(id)});
vm.runInContext(fs.readFileSync('cities.js','utf8')+fs.readFileSync('city-rescue-board.js','utf8'),ctx);
const run=s=>vm.runInContext(s,ctx);
const tick=(expected=1000)=>{assert.equal(timers.size,1);const [id,{fn,delay}]=[...timers][0];assert.equal(delay,expected);timers.delete(id);fn()};
function start(){run("$('cityChoice').value='Liverpool';$('gameMode').value='human';startGame()");assert.equal(timers.size,0)}
function landOn(key){run("players[current].zone="+JSON.stringify(key[0])+";players[current].position="+Number(key.slice(1))+";players[current].blueCases=[];players[current].redCases=[];rolled=true;land(players[current]);render()")}
start();landOn('O1');assert.equal(run('current'),0);assert.equal(run("$('endTurn').classes.has('hidden')"),true);tick();assert.equal(run('current'),1);assert.equal(run('rolled'),false);
start();landOn('O0');assert.equal(timers.size,0,'Assignment must wait');run("pickAssignment('red')");tick();assert.equal(run('current'),1);
start();landOn('O2');assert.equal(timers.size,0,'Shop must wait');assert.equal(run("$('endTurn').textContent"),'Leave shop');run("buyShopUpgrade('equipment','detainer')");assert.equal(timers.size,0);run('finishOptionalAction()');tick();assert.equal(run('current'),1);
start();landOn('O1');run("players[current].redCases=['O1'];render()");assert.equal(timers.size,0);run("Math.random=()=>0;handleIncident('red')");tick();assert.equal(run('current'),1);
start();landOn('O12');assert.equal(timers.size,0);run('stayOnTrack()');tick();assert.equal(run('current'),1);
start();landOn('O10');assert.equal(timers.size,0);run('finishOptionalAction()');tick();assert.equal(run('current'),1);
start();landOn('O4');assert.equal(timers.size,0);run('spinWheel()');tick(1500);assert.equal(run("!!spinResult"),true);tick();assert.equal(run('current'),1);
start();landOn('O1');run("$('rulesDialog').open=true");tick();assert.equal(run('current'),0);run("$('rulesDialog').open=false");tick(250);assert.equal(run('current'),1);
start();landOn('O1');run('showSetup()');assert.equal(timers.size,0);assert.equal(run('shiftActive'),false);
console.log('PASS: automatic one-second turns, all optional choices, spinner results, rules pause and reset.');

// The movement face and number remain readable when the next player takes over.
start();run("players[current].zone='O';players[current].position=1;players[current].blueCases=[];players[current].redCases=[];Math.random=()=>0.8;rollMove()");
assert.equal(run('dieValue'),5);
assert.equal(run("$('die').children.filter(p=>p.className==='on').length"),5);
assert.equal(run("$('dieReadout').textContent"),'Rolled: 5');
tick();
assert.equal(run('current'),1);
assert.equal(run('dieValue'),null);
assert.equal(run("$('die').children.filter(p=>p.className==='on').length"),5);
assert.equal(run("$('dieReadout').textContent"),'Last roll: 5');
start();
assert.equal(run("$('die').children.filter(p=>p.className==='on').length"),0);
assert.equal(run("$('dieReadout').textContent"),'Ready');
console.log('PASS: visible dice pips and last roll survive automatic handover, then reset for a new game.');

// All per-player totals are in the appropriate player card, not the turn controls.
start();run("players[0].credits=17;players[0].boost=1;players[0].blueSolved=2;players[0].redSolved=1;renderRoster()");
const stats=run("$('roster').children[0].children.find(e=>e.className==='player-card-stats').children.map(e=>e.children.map(c=>c.textContent).join(':')).join('|')");
assert.equal(stats,'£1,700:Cash|+1:Movement|2:Blue cases solved|1/3:Red cases solved');
assert.equal(run("$('roster').children[1].children.find(e=>e.className==='player-card-stats').children[0].children[0].textContent"),'£1,000');
assert.ok(!fs.readFileSync('index.html','utf8').includes('id="solvedCount"'));
console.log('PASS: separate player cards show cash, movement, blue and red case totals.');
