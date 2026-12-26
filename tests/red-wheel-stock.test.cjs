const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const elements=new Map();class Element{constructor(){this.children=[];this.value='';this.style={setProperty(){}};this.classList={add(){},remove(){},toggle(){}}}set id(v){this._id=v;elements.set(v,this)}get id(){return this._id}append(...x){this.children.push(...x);if(!this.value&&x[0]?.value)this.value=x[0].value}replaceChildren(...x){this.children=x}showModal(){this.open=true}close(){this.open=false}setAttribute(){}addEventListener(){}}
const document={getElementById(id){if(!elements.has(id))elements.set(id,new Element());return elements.get(id)},createElement(){return new Element()}};document.getElementById('playerCount').value='2';const timers=new Map();let timerId=0;const ctx=vm.createContext({document,console,confirm:()=>true,setTimeout:fn=>{timers.set(++timerId,fn);return timerId},clearTimeout:id=>timers.delete(id)});vm.runInContext(fs.readFileSync('cities.js','utf8')+fs.readFileSync('city-rescue-board.js','utf8'),ctx);const run=s=>vm.runInContext(s,ctx);
run("$('cityChoice').value='Liverpool';$('playerCount').value='4';startGame();rolled=true");
for (let i=0;i<4;i++) {
 run(`current=${i};players[current].zone='O';players[current].position=2;players[current].credits=100;buyShopUpgrade('equipment','detainer');buyShopUpgrade('transport','onboard-pc');buyShopUpgrade('equipment','detainer')`);
 assert.equal(run('players[current].equipmentUpgrades.length'),1);
 assert.equal(run('weaponRating(players[current])'),5);
}
assert.equal(run("stockRemaining('equipment','detainer')"),1);
assert.equal(run("players.reduce((total,p)=>total+p.transportUpgrades.length,0)"),4);
for (const id of run("[...TRANSPORT_UPGRADES,...EQUIPMENT_UPGRADES].map(item=>item.id).concat('brake-pads')")) {
 assert.equal(run('stockCapacity('+JSON.stringify(id)+')'),['detainer','onboard-pc'].includes(id)?5:['brake-pads','freeze-gun'].includes(id)?2:1);
}
run("current=0;buyShopUpgrade('brakes','brake-pads');buyShopUpgrade('brakes','brake-pads');current=1;buyShopUpgrade('brakes','brake-pads');current=2;buyShopUpgrade('brakes','brake-pads')");
assert.equal(run("stockRemaining('brakes','brake-pads')"),0);
assert.equal(run('players[2].brakePads'),false);
run("removeOwnedUpgrade(players[1],{category:'brakes',id:'brake-pads'})");
assert.equal(run("stockRemaining('brakes','brake-pads')"),1);
assert.equal(run("stockRemaining('transport','onboard-pc')"),1);
run("current=0;buyShopUpgrade('transport','onboard-pc')");
assert.equal(run("stockRemaining('transport','onboard-pc')"),1);
assert.equal(run("players[0].transportUpgrades.length"),1);
run("current=1;buyShopUpgrade('equipment','freeze-gun');current=2;buyShopUpgrade('equipment','freeze-gun');current=3;buyShopUpgrade('equipment','freeze-gun')");
assert.equal(run("stockRemaining('equipment','freeze-gun')"),0);
assert.equal(run("players[3].equipmentUpgrades.includes('freeze-gun')"),false);
run("removeOwnedUpgrade(players[1],{category:'equipment',id:'freeze-gun'});removeOwnedUpgrade(players[2],{category:'equipment',id:'freeze-gun'})");
assert.equal(run("stockRemaining('equipment','freeze-gun')"),2);
assert.equal(run("[...TRANSPORT_UPGRADES,...EQUIPMENT_UPGRADES].reduce((sum,item)=>sum+stockCapacity(item.id),stockCapacity('brake-pads'))"),23);
run("current=0;buyShopUpgrade('equipment','stunner');buyShopUpgrade('equipment','capturer');buyShopUpgrade('equipment','immobiliser')");
assert.equal(run('weaponRating(players[0])'),7);
assert.equal(run('players[0].equipmentUpgrades.length'),3);
run("current=1;buyShopUpgrade('equipment','stunner')");
assert.equal(run('players[1].equipmentUpgrades.length'),1);
run("removeOwnedUpgrade(players[0],{category:'equipment',id:'stunner'})");
assert.equal(run('weaponRating(players[0])'),6);
assert.equal(run("stockRemaining('equipment','stunner')"),1);
assert.equal(run('RED_WHEEL.join(",")'),'1,6,3,8,5,2,7,4,9');
for (const [upgrades,rating,wins] of [[0,3,2],[1,5,4],[2,6,5],[3,7,6]]) {
 assert.equal(run(`weaponRating({equipmentUpgrades:Array(${upgrades})})`),rating);
 assert.equal(run(`RED_WHEEL.filter(n=>redCaseOutcome(n,${rating}).outcome==='win').length`),wins);
 assert.equal(run(`redCaseOutcome(9,${rating}).value`),-5);
}
run("current=0;players[0].zone='O';players[0].position=1;players[0].redCases=['O1'];players[0].credits=10;attempted=false;Math.random=()=>0.99;handleIncident('red')");
assert.equal(run('caseSpinNumber'),9);
assert.equal(run('players[0].credits'),5);
assert.equal(run('players[0].stats.fines'),5);
assert.equal(run('players[0].redCases.includes("O1")'),true);
assert.equal(run('players[0].redSolved'),0);
console.log('PASS: mixed nine-section wheel, all ratings, forced fine, four-player shared stock and purchase caps.');
