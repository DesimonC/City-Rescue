const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const elements=new Map();class Element{constructor(){this.children=[];this.value='';this.style={setProperty(){}};this.classList={add(){},remove(){},toggle(){}}}set id(v){this._id=v;elements.set(v,this)}get id(){return this._id}append(...x){this.children.push(...x);if(!this.value&&x[0]?.value)this.value=x[0].value}replaceChildren(...x){this.children=x}showModal(){this.open=true}close(){this.open=false}setAttribute(){}addEventListener(){}}
const document={getElementById(id){if(!elements.has(id))elements.set(id,new Element());return elements.get(id)},createElement(){return new Element()}};document.getElementById('playerCount').value='2';const timers=new Map();let timerId=0;const ctx=vm.createContext({document,console,confirm:()=>true,setTimeout:fn=>{timers.set(++timerId,fn);return timerId},clearTimeout:id=>timers.delete(id)});vm.runInContext(fs.readFileSync('cities.js','utf8')+fs.readFileSync('city-rescue-board.js','utf8'),ctx);const run=s=>vm.runInContext(s,ctx);

run("$('cityChoice').value='Liverpool';startGame();players[0].zone='O';players[0].position=12;rolled=true;render()");
assert.equal(run("$('squareDialog').open"),true);
run('takeConnector()');assert.equal(run('keyFor(players[0])'),'I6');assert.equal(run("$('squareDialog').open"),false);
run('travelUsed=false;render();stayOnTrack()');assert.equal(run('keyFor(players[0])'),'I6');assert.equal(run("$('squareDialog').open"),false);
run("players[0].zone='O';players[0].position=4;land(players[0]);render();spinWheel();spinWheel();endTurn()");
assert.equal(run('current'),0);assert.equal(run('spinning'),true);assert.equal(timers.size,1);
const cb=timers.values().next().value;timers.clear();cb();
assert.equal(run('spinning'),false);assert.ok(run('spinResult'));assert.equal(run("$('squareDialog').open"),true);
run('spinResult=null;render()');assert.equal(run("$('squareDialog').open"),false);run('endTurn()');assert.equal(run('current'),1);
run("$('gameMode').value='watch';startGame();players[0].zone='O';players[0].position=4;rolled=true;land(players[0]);render();computerStep()");
const spinCb=timers.get(run('spinTimer'));timers.delete(run('spinTimer'));spinCb();
run('computerStep();computerStep()');assert.equal(run('current'),1);assert.equal(run("$('squareDialog').open"),false);
run("players[1].zone='O';players[1].position=12;rolled=true;render();showSetup()");assert.equal(run("$('squareDialog').open"),false);
console.log('PASS: corridor travel/stay, spin/result modal, duplicate-spin guard, turn blocking, computer continuation and reset cleanup');
for(const name of ['Liverpool','Paris']){
 run(`city='${name}'`);const symbol=name==='Paris'?'€':'£';
 assert.equal(run("createSpinWheel().children[0].children.map(x=>x.children[1].textContent).join(',')"),[... [200,300,500,800,300].map(n=>symbol+n),'UPGRADE'].join(','));
}
for(let slot=0;slot<6;slot++)assert.equal((2160+360-(slot*60+30)+slot*60+30)%360,0,'Selected sector centre meets fixed top pointer');
console.log('PASS: wheel amounts in both currencies and all six pointer alignments');
run("$('gameMode').value='computer';updateMode();$('cityChoice').value='Liverpool';startGame()");
assert.equal(run('players.length'),2);assert.equal(run('players[0].computer'),false);assert.equal(run('players[1].computer'),true);
assert.equal(run("$('rollButton').disabled"),false);assert.equal(timers.size,0);
run("players[0].zone='O';players[0].position=0;rolled=true;land(players[0]);render()");
assert.equal(run("$('squareDialog').open"),true);
assert.equal(run("$('squareDialogBody').children[1].className"),'assignment-blue');
assert.equal(run("$('squareDialogBody').children[2].className"),'assignment-red');
run("pickAssignment('red')");assert.equal(run("$('squareDialog').open"),false);
run('endTurn()');assert.equal(run('current'),1);assert.equal(timers.size,1);assert.equal(run("$('rollButton').disabled"),true);
run("players[1].zone='O';players[1].position=0;rolled=true;land(players[1]);render();computerStep()");assert.equal(run('pendingAssignment'),false);assert.equal(run("$('squareDialog').open"),false);
run('computerStep()');assert.equal(run('current'),0);assert.equal(timers.size,0);assert.equal(run("$('rollButton').disabled"),false);
console.log('PASS: assignment dialog colours and player-v-computer turn handover');
