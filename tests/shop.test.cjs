const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const elements=new Map();class Element{constructor(){this.children=[];this.value='';this.style={};this.classList={add(){},remove(){},toggle(){}}}set id(v){this._id=v;elements.set(v,this)}get id(){return this._id}append(...x){this.children.push(...x);if(!this.value&&x[0]?.value)this.value=x[0].value}replaceChildren(...x){this.children=x}setAttribute(){}addEventListener(){}}
const document={getElementById(id){if(!elements.has(id))elements.set(id,new Element());return elements.get(id)},createElement(){return new Element()}};document.getElementById('playerCount').value='2';const timers=new Map();let timerId=0;const ctx=vm.createContext({document,console,confirm:()=>true,setTimeout:fn=>{timers.set(++timerId,fn);return timerId},clearTimeout:id=>timers.delete(id)});vm.runInContext(fs.readFileSync('cities.js','utf8')+fs.readFileSync('city-rescue-board.js','utf8'),ctx);const run=s=>vm.runInContext(s,ctx);

run("$('cityChoice').value='Liverpool';$('gameMode').value='watch';startGame();players[0].zone='O';players[0].position=2;players[0].credits=3;rolled=true;computerStep()");
assert.equal(run('current'),1,'Unaffordable shop ends computer turn without old buyUpgrade crash');
run("current=0;rolled=true;players[0].credits=100;computerStep()");
assert.equal(run('players[0].equipmentUpgrades.length'),1);
assert.equal(run('players[0].credits'),92,'Current equipment price charged');
for(let i=0;i<10&&run('current')===0;i++)run('computerStep()');
assert.equal(run('current'),1,'Computer leaves shop after purchases');
assert.equal(run('players[0].equipmentUpgrades.length'),3);
assert.equal(run('players[0].transportUpgrades.length'),3);
assert.equal(run('players[0].credits'),43,'All purchases use catalogue prices');
assert.equal(timers.size,1,'Next computer turn remains scheduled');
run("$('gameMode').value='human';startGame();players[0].zone='O';players[0].position=18;players[0].credits=8;rolled=true;buyShopUpgrade('transport','onboard-pc')");
assert.equal(run('players[0].credits'),0);
assert.equal(run('players[0].boost'),1);
console.log('PASS: computer shop turns with low/high balances, purchase limits, catalogue prices, next turn timer and human purchases');
for(const city of run('Object.keys(CITIES)')){
 run(`$('cityChoice').value=${JSON.stringify(city)};startGame();renderBoard()`);
 assert.equal(run("$('board').children.flatMap(x=>x.children).filter(x=>x.className==='tokens').flatMap(x=>x.children).length"),2,'Exactly one piece per player in '+city);
 assert.equal(run("$('board').children.flatMap(x=>x.children).filter(x=>x.className==='case-markers').flatMap(x=>x.children).length"),3,'Three blue cases for the active player');
 run("players[0].zone='O';players[0].position=28;players[1].zone='I';players[1].position=14;renderBoard();renderBoard()");
 assert.equal(run("$('board').children.flatMap(x=>x.children).filter(x=>x.className==='tokens').flatMap(x=>x.children).map(x=>x.textContent).sort().join(',')"),'1,2','Connector and repeated render do not duplicate players');
}
console.log('PASS: unique numbered player pieces and separate case badges across all seven cities');
