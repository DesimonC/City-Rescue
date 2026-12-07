const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const elements=new Map();class Element{constructor(){this.children=[];this.value='';this.style={};this.classList={add(){},remove(){},toggle(){}}}set id(v){this._id=v;elements.set(v,this)}get id(){return this._id}append(...x){this.children.push(...x);if(!this.value&&x[0]?.value)this.value=x[0].value}replaceChildren(...x){this.children=x}showModal(){this.open=true}close(){this.open=false}setAttribute(){}addEventListener(){}}
const document={getElementById(id){if(!elements.has(id))elements.set(id,new Element());return elements.get(id)},createElement(){return new Element()}};document.getElementById('playerCount').value='2';const timers=new Map();let timerId=0;const ctx=vm.createContext({document,console,confirm:()=>true,setTimeout:fn=>{timers.set(++timerId,fn);return timerId},clearTimeout:id=>timers.delete(id)});vm.runInContext(fs.readFileSync('cities.js','utf8')+fs.readFileSync('city-rescue-board.js','utf8'),ctx);const run=s=>vm.runInContext(s,ctx);

run("$('cityChoice').value='Liverpool';startGame()");
assert.equal(run('players[0].blueCases.length'),3);assert.equal(run('players[0].redCases.length'),0);assert.equal(run('players[0].credits'),10);
for(const color of ['blue','red']){
 run("players[0].zone='O';players[0].position=0;rolled=true;land(players[0]);render()");
 assert.equal(run('pendingAssignment'),true);run('endTurn()');assert.equal(run('current'),0);
 const before=run(`players[0].${color}Cases.length`);run(`pickAssignment('${color}')`);
 assert.equal(run(`players[0].${color}Cases.length`),before+1);assert.equal(run('pendingAssignment'),false);
 run(`pickAssignment('${color}')`);assert.equal(run(`players[0].${color}Cases.length`),before+1);
}
run("$('gameMode').value='watch';startGame();players[0].zone='O';players[0].position=0;rolled=true;land(players[0]);computerStep()");
assert.equal(run('players[0].redCases.length'),1);assert.equal(run('pendingAssignment'),false);
run('computerStep()');assert.equal(run('current'),1);
console.log('PASS: starting cash/cases, blue/red choice, one pickup per landing, turn guard and computer continuation');
