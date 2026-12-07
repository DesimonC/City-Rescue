const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const elements=new Map();class Element{constructor(){this.children=[];this.value='';this.style={setProperty(){}};this.classList={add(){},remove(){},toggle(){}}}set id(v){this._id=v;elements.set(v,this)}get id(){return this._id}append(...x){this.children.push(...x);if(!this.value&&x[0]?.value)this.value=x[0].value}replaceChildren(...x){this.children=x}showModal(){this.open=true}close(){this.open=false}setAttribute(){}addEventListener(){}}
const document={getElementById(id){if(!elements.has(id))elements.set(id,new Element());return elements.get(id)},createElement(){return new Element()}};document.getElementById('playerCount').value='2';const timers=new Map();let timerId=0;const ctx=vm.createContext({document,console,confirm:()=>true,setTimeout:fn=>{timers.set(++timerId,fn);return timerId},clearTimeout:id=>timers.delete(id)});vm.runInContext(fs.readFileSync('cities.js','utf8')+fs.readFileSync('city-rescue-board.js','utf8'),ctx);const run=s=>vm.runInContext(s,ctx);

run("$('cityChoice').value='Liverpool';startGame();Math.random=()=>0;rollMove();rollMove()");assert.equal(run('players[0].stats.turns'),1);
run("rolled=false;players[0].brakePads=true;useBrakePads();useBrakePads()");assert.equal(run('players[0].stats.turns'),2);
run("players[0].zone='O';players[0].position=1;players[0].blueCases=['O1'];attempted=false;Math.random=()=>0.99;handleIncident('blue')");assert.equal(run('players[0].stats.blueIncome'),2);
run("players[0].redCases=['O1'];attempted=false;handleIncident('red')");assert.equal(run('players[0].stats.redIncome'),5);assert.equal(run("players[0].stats.events.find(e=>e.type==='red').turn"),2);
run("players[0].position=2;buyShopUpgrade('equipment','detainer');buyShopUpgrade('equipment','detainer')");assert.equal(run('players[0].stats.upgradeSpend'),8);
run("players[0].position=5;land(players[0])");assert.equal(run('players[0].stats.tax'),2);
run("players[0].credits=1;land(players[0]);land(players[0])");assert.equal(run('players[0].stats.tax'),3);
run("players[0].credits=1;players[0].position=4;land(players[0]);render();Math.random=(()=>{let n=0;return ()=>n++===0?0.9:0.1})();spinWheel()");const cb=timers.get(run('spinTimer'));timers.clear();cb();assert.equal(run('players[0].stats.fines'),1);
run('finishGame(players[0])');assert.equal(run("$('gameAnalysis').children.length"),4);
run('startGame()');assert.equal(run('players[0].stats.events.length'),0);assert.equal(run('players[0].stats.turns'),0);assert.equal(run('players[1].stats.tax'),0);
console.log('PASS: turn counting, case earnings, purchase history, actual tax/fines, per-player end report and new-game reset');

run("players[0].stats.turns=4;players[0].transportUpgrades=['onboard-pc'];players[0].boost=1;loseSpinUpgrade(players[0])");assert.equal(run('players[0].boost'),0);assert.equal(run("players[0].stats.events.at(-1).type"),'upgrade-lost');assert.equal(run('players[0].stats.events.at(-1).turn'),4);
run("players[0].equipmentUpgrades=['freeze-gun'];players[0].weapon=6;loseSpinUpgrade(players[0])");assert.equal(run('players[0].weapon'),0);
run('players[0].brakePads=true;loseSpinUpgrade(players[0])');assert.equal(run('players[0].brakePads'),false);
const before=run('players[0].stats.events.length');run('loseSpinUpgrade(players[0])');assert.equal(run('players[0].stats.events.length'),before);
console.log('PASS: transport, equipment, brake loss and no-upgrade handling');
