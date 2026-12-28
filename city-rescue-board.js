const $ = id => document.getElementById(id);
const money = credits => (['Paris','Amsterdam','Dublin'].includes(city)?'€':'£')+(Math.round(credits*10000)/100).toLocaleString('en-GB',{maximumFractionDigits:2});
const BONUS_CASH = 4;
const colors = ['#287cbd','#f06a58','#6b9b42','#9b63b5'];
const TRANSPORT_UPGRADES = [
 {id:'onboard-pc',name:'On-board PC',price:8},
 {id:'auto-booster',name:'Auto Booster',price:9},
 {id:'corner-control',name:'Corner Control',price:10},
 {id:'auto-booster-2',name:'Auto Booster II',price:12},
 {id:'anti-crash',name:'Anti-Crash',price:15},
 {id:'supercharger',name:'Supercharger',price:22}
];
const EQUIPMENT_UPGRADES = [
 {id:'detainer',name:'Detainer',price:8,level:1},
 {id:'stunner',name:'Stunner',price:10,level:2},
 {id:'capturer',name:'Capturer',price:12,level:3},
 {id:'immobiliser',name:'Immobiliser',price:15,level:4},
 {id:'super-stop',name:'Super Stop',price:25,level:5},
 {id:'freeze-gun',name:'Freeze Gun',price:28,level:6}
];
const specials = {
 O0:'assignment',O8:'assignment',O16:'assignment',O24:'assignment',
 O2:'shop',O18:'shop',O4:'spin',O20:'spin',O5:'tax',O13:'tax',O21:'tax',O29:'tax',O10:'taxi',O26:'taxi',O12:'connector',O28:'connector',
 I0:'assignment',I8:'assignment',I1:'spin',I9:'spin',I2:'tax',I12:'tax',I3:'back',I11:'bonus',I10:'finish',I6:'connector',I14:'connector'
};
const junctions={O12:['I',6],I6:['O',12],O28:['I',14],I14:['O',28]};
let players=[],current=0,rolled=false,attempted=false,travelUsed=false,gameOver=false,city='Liverpool',logs=[],dieValue=null,lastDieValue=null,lastDiePlayer='';
let shopDone=false;
let watching=false, computerTimer=null, shiftActive=false, pendingSpin=false, spinning=false, pendingAssignment=false;
let spinResult=null, spinTimer=null, spinAngle=0, pendingTax=false, pendingChargeAmount=2, caseSpinNumber=null;
// Red assignments are unique per game; failed cases stay available until claimed.
const openRedCases = new Set();
const dealtRedCases = new Set();
const RED_WHEEL = [1,6,3,8,5,2,7,4,9];
const BLUE_WHEEL = [1,6,3,8,5,2,7,4,9];
let blueSpinNumber=null, pendingChargeReason='Tax';
function blueCaseOutcome(number){
 if(number===9)return {value:-2,outcome:'fine',color:'#6b3947'};
 if(number===8)return {value:0,outcome:'assignment',color:'#28547a'};
 if(number<=4)return {value:number===1?5:3,outcome:'win',color:'#225842'};
 return {value:0,outcome:'lose',color:'#743a47'};
}
// The same eight equal sectors as Space Station, independent of equipment.
const SPIN_WHEEL = [
 {kind:'win',color:'#225842'}, {kind:'charge',color:'#743a47'}, {kind:'assignment',color:'#28547a'},
 {kind:'win',color:'#225842'}, {kind:'charge',color:'#743a47'}, {kind:'upgrade',color:'#654480'},
 {kind:'win',color:'#225842'}, {kind:'charge',color:'#743a47'}
];
let pendingSpinUpgrade=false;
const weaponRating = p => [3,5,6,7][Math.min(p.equipmentUpgrades.length,3)];
const stockCapacity = id => ['detainer','onboard-pc'].includes(id)?5:['brake-pads','freeze-gun'].includes(id)?2:1;
function stockRemaining(category,id){
 const count=players.filter(p=>category==='brakes'?p.brakePads:(category==='transport'?p.transportUpgrades:p.equipmentUpgrades).includes(id)).length;
 return Math.max(0,stockCapacity(id)-count);
}
function redCaseOutcome(number,rating){return number===9?{value:-5,outcome:'fine'}:number<rating?{value:number===1?8:5,outcome:'win'}:{value:0,outcome:'lose'};}
function cancelComputer(){clearTimeout(computerTimer);computerTimer=null;}
function updateMode(){const mode=$('gameMode').value,watch=mode==='watch',computer=mode==='computer';$('playerCount').disabled=watch||computer;if(watch||computer)$('playerCount').value='2';buildNameFields();Array.from($('nameFields').children).forEach((input,i)=>{input.disabled=watch||(computer&&i===1);if(input.disabled)input.value='Computer '+(watch?i+1:1);});$('startGame').textContent=watch?'Watch game':'Start game';}
function isComputerTurn(){return !!players[current]?.computer;}
// A completed turn advances after one second; optional decisions remain available.
function optionalAction(){
 if(!rolled||pendingTax||pendingSpin||spinning||pendingAssignment||pendingSpinUpgrade||spinResult)return '';
 const p=players[current],type=kind(p);
 if(type==='shop'&&!shopDone)return 'Leave shop';
 if(type==='place'&&!attempted&&caseTypesAt(p).length)return 'Skip investigation';
 if(type==='taxi'&&!travelUsed)return 'Stay here';
 return '';
}
function readyToAdvance(){
 if(!shiftActive||gameOver||!rolled||pendingTax||pendingAssignment||pendingSpin||pendingSpinUpgrade||spinning)return false;
 const p=players[current];
 return !(kind(p)==='connector'&&!travelUsed)&&!optionalAction();
}
function finishOptionalAction(){
 if(isComputerTurn()||!optionalAction())return;
 const type=kind(players[current]);
 if(type==='shop')shopDone=true;
 if(type==='place')attempted=true;
 if(type==='taxi')travelUsed=true;
 render();
}
function scheduleComputer(){
 cancelComputer();
 if(!shiftActive||gameOver)return;
 if(isComputerTurn())computerTimer=setTimeout(computerStep,1000);
 else if(readyToAdvance()){
  const active=players[current];
  const advanceWhenReady=()=>{
   if(players[current]!==active||!readyToAdvance())return;
   if($('rulesDialog').open){computerTimer=setTimeout(advanceWhenReady,250);return;}
   endTurn();
  };
  computerTimer=setTimeout(advanceWhenReady,1000);
 }
}
function computerStep(){cancelComputer();if(!isComputerTurn()||!shiftActive||gameOver)return;const p=players[current];if(!rolled){rollMove();return;}const type=kind(p);if(pendingTax){const item=ownedUpgrades(p).sort((a,b)=>a.price-b.price)[0];if(item)sellForTax(item.category,item.id);return;}if(pendingSpinUpgrade){const item=ownedUpgrades(p)[0];if(item)chooseSpinUpgrade(item.category,item.id);return;}if(spinResult){spinResult=null;endTurn();return;}if(pendingAssignment){const preferred=p.redSolved+p.redCases.length<3?'red':'blue',other=preferred==='red'?'blue':'red';pickAssignment(assignmentOptions(p,preferred).length?preferred:other);return;}if(type==='spin'&&pendingSpin){spinWheel();return;}if(type==='place'&&!attempted&&caseTypesAt(p).length){const options=caseTypesAt(p);handleIncident(options.includes('red')?'red':'blue');return;}if(type==='shop'){for(const [category,items,owned,limit] of [['equipment',EQUIPMENT_UPGRADES,p.equipmentUpgrades,3],['transport',TRANSPORT_UPGRADES,p.transportUpgrades,3]]){const item=items.find(x=>!owned.includes(x.id)&&stockRemaining(category,x.id)>0&&p.credits>=x.price);if(owned.length<limit&&item){buyShopUpgrade(category,item.id);return;}}}if(type==='taxi'&&!travelUsed){taxiRide(p.redSolved>=3?'I6':['O12','O28','I6','I14'][Math.floor(Math.random()*4)]);return;}if(type==='connector'&&!travelUsed&&((p.redSolved>=3&&p.zone==='O')||(p.redSolved<3&&Math.random()<0.5))){takeConnector();return;}endTurn();}
const keyFor=p=>p.zone+p.position;
const tileName=p=>CITIES[city][p.zone==='O'?'outer':'inner'][p.position];
const kind=p=>specials[keyFor(p)]||'place';
const places=()=>['O','I'].flatMap(zone=>CITIES[city][zone==='O'?'outer':'inner'].map((name,position)=>({zone,position,name}))).filter(p=>kind(p)==='place');
const rollDie=()=>1+Math.floor(Math.random()*6);
function randomCaseLocations(count){const pool=places().map(x=>keyFor(x));for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}return pool.slice(0,count);}
function caseTypesAt(p){const key=keyFor(p),types=[];if(p.blueCases.includes(key))types.push('blue');if(!p.completedRedCases.includes(key)&&(p.redCases.includes(key)||openRedCases.has(key)))types.push('red');return types;}
function buildNameFields(){const box=$('nameFields');box.replaceChildren();for(let i=0;i<Number($('playerCount').value);i++){const input=document.createElement('input');input.id='playerName'+i;input.maxLength=18;input.value=['Blue Crew','Coral Crew','Green Crew','Violet Crew'][i];input.setAttribute('aria-label','Crew '+(i+1)+' name');box.append(input)}}
function previewCity(){const selected=$('cityChoice').value,hasCity=Object.hasOwn(CITIES,selected);$('cityPreview').src='assets/boards/'+(hasCity?selected.toLowerCase():'blank')+'.svg';$('cityPreview').alt=hasCity?selected+' City Rescue board':'City Rescue board with blank place names';$('startGame').disabled=!hasCity;}
function startGame(){closeSquareDialog();clearTimeout(spinTimer);spinResult=null;pendingSpinUpgrade=false;if(!Object.hasOwn(CITIES,$('cityChoice').value))return;cancelComputer();watching=$('gameMode').value==='watch';shiftActive=true;if(watching||$('gameMode').value==='computer')$('playerCount').value='2';city=$('cityChoice').value;if(!CITIES[city])return;players=Array.from({length:Number($('playerCount').value)},(_,i)=>({computer:watching||($('gameMode').value==='computer'&&i===1),name:watching?'Computer '+(i+1):$('gameMode').value==='computer'&&i===1?'Computer 1':($('playerName'+i).value.trim()||'Crew '+(i+1)),zone:'I',position:10,credits:10,eliminated:false,stats:{turns:0,blueIncome:0,redIncome:0,tax:0,fines:0,spinIncome:0,bonusIncome:0,upgradeSpend:0,resaleIncome:0,events:[]},boost:0,weapon:0,transportUpgrades:[],equipmentUpgrades:[],brakePads:false,redSolved:0,blueSolved:0,redCases:[],completedRedCases:[],blueCases:[],handled:[],assignment:null,color:colors[i]}));players.forEach(p=>{const locations=randomCaseLocations(3);p.blueCases=[...locations];p.redCases=[];});openRedCases.clear();dealtRedCases.clear();current=0;rolled=false;attempted=false;travelUsed=false;shopDone=false;gameOver=false;pendingSpin=false;spinning=false;pendingAssignment=false;pendingTax=false;pendingChargeAmount=2;pendingChargeReason='Tax';caseSpinNumber=null;blueSpinNumber=null;logs=[];dieValue=null;lastDieValue=null;lastDiePlayer='';$('setup').classList.add('hidden');$('winner').classList.add('hidden');$('game').classList.remove('hidden');$('newGame').classList.remove('hidden');$('modeDisplay').textContent=$('gameMode').selectedOptions?.[0]?.textContent||$('gameMode').value;$('boardCity').textContent=city+' City Rescue';$('gameTitle').textContent=city+' City Rescue';document.title=city+' City Rescue';addLog('The '+city+' shift begins at Finish. Solve three red cases, then return to win.');render();}
function showSetup(){$('newGame').classList.add('hidden');closeSquareDialog();clearTimeout(spinTimer);spinResult=null;pendingSpinUpgrade=false;spinning=false;shiftActive=false;cancelComputer();$('game').classList.add('hidden');$('winner').classList.add('hidden');$('setup').classList.remove('hidden');document.title='City Rescue — Choose your city';$('cityChoice').value='';previewCity();}
function advance(p,steps){const n=p.zone==='O'?32:16;p.position=(p.position+steps+n)%n;}
function land(p,depth=0){if(depth>3)return;const type=kind(p);if(type==='tax'){pendingChargeAmount=2;pendingChargeReason='Tax';pendingTax=true;settleTax(p);}else if(type==='bonus'){p.credits+=BONUS_CASH;p.stats.bonusIncome+=BONUS_CASH;recordEvent(p,'bonus','Bonus cash',BONUS_CASH);addLog(p.name+' collected '+money(BONUS_CASH)+' bonus cash.')}else if(type==='assignment'){pendingAssignment=true;addLog(p.name+' can choose a blue or red assignment.');}else if(type==='back'){advance(p,-3);addLog(p.name+' went back 3 spaces to '+tileName(p)+'.');land(p,depth+1);}else if(type==='spin'){pendingSpin=true;addLog(p.name+' landed on City Spin. Spin the wheel to see the result.')}else if(type==='finish'&&p.redSolved>=3)finishGame(p);}
function assignmentOptions(p,color){
 const cases=color==='red'?p.redCases:p.blueCases;
 return places().filter(x=>!cases.includes(keyFor(x))&&(color!=='red'||(!p.completedRedCases.includes(keyFor(x))&&!dealtRedCases.has(keyFor(x))&&!openRedCases.has(keyFor(x)))));
}
function pickAssignment(color){
 const p=players[current];if(!pendingAssignment||!rolled||gameOver||!['blue','red'].includes(color))return;
 const cases=color==='red'?p.redCases:p.blueCases,options=assignmentOptions(p,color);
 if(!options.length){if(!assignmentOptions(p,color==='red'?'blue':'red').length){pendingAssignment=false;addLog('No new assignments available.');render();}else addLog('No new '+color+' assignments available. Choose the other colour.');return;}
 const target=options[Math.floor(Math.random()*options.length)];cases.push(keyFor(target));if(color==='red')dealtRedCases.add(keyFor(target));pendingAssignment=false;
 addLog(p.name+' picked up a '+color+' assignment: '+tileName(target)+'.');render();
}
function rollMove(){if(rolled||gameOver)return;rolled=true;attempted=false;travelUsed=false;const p=players[current];p.stats.turns++;recordDie(rollDie());advance(p,dieValue+p.boost);addLog(p.name+' rolled '+dieValue+(p.boost?' + '+p.boost:'')+' and reached '+tileName(p)+'.');land(p);if(!gameOver)render();}
function endTurn(){if(!rolled||gameOver||pendingAssignment||pendingSpin||pendingSpinUpgrade||spinning||pendingTax)return;cancelComputer();do{current=(current+1)%players.length;}while(players[current].eliminated);rolled=false;attempted=false;travelUsed=false;shopDone=false;dieValue=null;caseSpinNumber=null;blueSpinNumber=null;spinResult=null;render();}
function takeConnector(){const p=players[current],target=junctions[keyFor(p)];if(!rolled||gameOver||travelUsed||!target)return;const name=tileName(p);[p.zone,p.position]=target;travelUsed=true;addLog(p.name+' took '+name+' to the '+(p.zone==='I'?'inner':'outer')+' track.');render();}
function taxiRide(key){const p=players[current];if(!rolled||gameOver||travelUsed||kind(p)!=='taxi'||!['O12','O28','I6','I14'].includes(key))return;p.zone=key[0];p.position=Number(key.slice(1));travelUsed=true;addLog(p.name+' took a taxi to '+tileName(p)+' on the '+(p.zone==='I'?'inner':'outer')+' track.');render();}
function handleIncident(color){
 const p=players[current],key=keyFor(p),list=color==='red'?p.redCases:p.blueCases;
 if(!rolled||gameOver||attempted||kind(p)!=='place'||!caseTypesAt(p).includes(color))return;
 attempted=true;p.handled.push(key);
 if(color==='blue'){
  blueSpinNumber=BLUE_WHEEL[Math.floor(Math.random()*BLUE_WHEEL.length)];
  const {value,outcome}=blueCaseOutcome(blueSpinNumber),detail=p.name+' spun '+blueOutcomeLabel(blueSpinNumber)+' on the blue case. ';
  if(outcome==='win'){
   list.splice(list.indexOf(key),1);p.blueSolved++;p.credits+=value;p.stats.blueIncome+=value;recordEvent(p,'blue',tileName(p),value);addLog(detail+'Case closed for '+money(value)+'.');
  }else if(outcome==='assignment'){
   pendingAssignment=true;addLog(detail+'Case remains unsolved. Choose a new blue or red assignment.');
  }else if(outcome==='fine'){
   addLog(detail+'Case remains unsolved. Fine '+money(-value)+'.');pendingChargeAmount=-value;pendingChargeReason='Blue-case fine';pendingTax=true;settleTax(p);
  }else addLog(detail+'Case remains unsolved. Try again on a later visit.');
 }else{
  const rating=weaponRating(p);caseSpinNumber=RED_WHEEL[Math.floor(Math.random()*RED_WHEEL.length)];
  const {value,outcome}=redCaseOutcome(caseSpinNumber,rating),detail=p.name+' spun '+caseSpinNumber+' against weapon rating '+rating+'. ';
  if(outcome==='win'){
   const shared=openRedCases.delete(key);dealtRedCases.add(key);
   for(const crew of players)crew.redCases=crew.redCases.filter(location=>location!==key);
   p.redSolved++;p.completedRedCases.push(key);p.credits+=value;p.stats.redIncome+=value;recordEvent(p,'red',tileName(p),value);addLog(detail+(shared?'Shared red case':'Red case')+' closed at '+tileName(p)+' for '+money(value)+'. '+p.redSolved+'/3 solved.');
  }else{
   openRedCases.add(key);dealtRedCases.add(key);
   addLog(detail+'Red case at '+tileName(p)+' is now open to every crew that lands here.'+(outcome==='fine'?' Fine '+money(5)+'.':''));
   if(outcome==='fine'){pendingChargeAmount=5;pendingChargeReason='Red-case fine';pendingTax=true;settleTax(p);}
  }
 }
 if(!gameOver)render();
}
function buyShopUpgrade(category,id){const p=players[current];if(!rolled||gameOver||shopDone||kind(p)!=='shop')return;if(category==='transport'){const item=TRANSPORT_UPGRADES.find(x=>x.id===id);if(!item||p.transportUpgrades.includes(id)||stockRemaining('transport',id)===0||p.transportUpgrades.length>=3||p.credits<item.price)return;p.credits-=item.price;p.stats.upgradeSpend+=item.price;recordEvent(p,'upgrade',item.name,item.price);p.transportUpgrades.push(id);p.boost=p.transportUpgrades.length;addLog(p.name+' bought '+item.name+' for '+money(item.price)+'. Movement bonus is now +'+p.boost+'.');}else if(category==='equipment'){const item=EQUIPMENT_UPGRADES.find(x=>x.id===id);if(!item||p.equipmentUpgrades.includes(id)||stockRemaining('equipment',id)===0||p.equipmentUpgrades.length>=3||p.credits<item.price)return;p.credits-=item.price;p.stats.upgradeSpend+=item.price;recordEvent(p,'upgrade',item.name,item.price);p.equipmentUpgrades.push(id);p.weapon=Math.max(p.weapon,item.level);addLog(p.name+' bought '+item.name+' for '+money(item.price)+'.');}else if(category==='brakes'){if(p.brakePads||!stockRemaining('brakes','brake-pads')||p.credits<30)return;p.credits-=30;p.stats.upgradeSpend+=30;recordEvent(p,'upgrade','Brake Pads',30);p.brakePads=true;addLog(p.name+' bought Brake Pads for '+money(30)+'. They can now hold position instead of moving.');}render();}
function useBrakePads(){const p=players[current];if(rolled||gameOver||!p.brakePads)return;rolled=true;attempted=false;travelUsed=false;p.stats.turns++;recordDie(0);addLog(p.name+' used Brake Pads and held position this turn.');render();}
function spinWheel(){
 if(!pendingSpin||spinning||gameOver)return;
 spinning=true;const p=players[current],slot=Math.floor(Math.random()*SPIN_WHEEL.length),outcome=SPIN_WHEEL[slot].kind,wheel=$('spinWheel'),button=$('spinButton');
 if(button)button.disabled=true;
 spinAngle=2160+(360-slot*45);
 if(wheel){wheel.style.setProperty('--spin-to',spinAngle+'deg');wheel.classList.add('is-spinning');}
 spinTimer=setTimeout(()=>{
  if(gameOver||players[current]!==p||!shiftActive)return;
  pendingSpin=false;spinning=false;
  if(outcome==='assignment'){
   pendingAssignment=true;addLog('City Spin: '+p.name+' spun Assignment. Choose a red or blue card.');render();return;
  }
  if(outcome==='upgrade'){
   const owned=ownedUpgrades(p);
   if(owned.length>1){pendingSpinUpgrade=true;addLog('City Spin: '+p.name+' must choose an upgrade to lose.');render();return;}
   if(owned.length===1){removeOwnedUpgrade(p,owned[0]);recordEvent(p,'upgrade-lost',owned[0].name);addLog('City Spin: '+p.name+' lost '+owned[0].name+'.');}
   else addLog('City Spin: '+p.name+' has no upgrade to lose.');
  }else if(outcome==='win'){
   p.credits+=3;p.stats.spinIncome+=3;recordEvent(p,'spin','Spin win',3);addLog('City Spin: '+p.name+' won '+money(3)+'.');
  }else{
   const paid=Math.min(p.credits,1);p.credits-=paid;p.stats.fines+=paid;recordEvent(p,'fine','Spin loss',paid);addLog('City Spin: '+p.name+' paid '+money(paid)+'.');
   if(paid<1){p.eliminated=true;recordEvent(p,'bankrupt','Unable to pay wheel charge');addLog(p.name+' cannot pay the full wheel charge and is out of the game.');const remaining=players.filter(x=>!x.eliminated);if(remaining.length===1){finishGame(remaining[0],'The other crews went bankrupt. Last remaining crew wins.');return;}endTurn();return;}
  }
  spinResult=logs[0];render();
 },1500);
}
function chooseSpinUpgrade(category,id){
 if(!pendingSpinUpgrade||gameOver)return;
 const p=players[current],item=ownedUpgrades(p).find(x=>x.category===category&&x.id===id);
 if(!item)return;
 removeOwnedUpgrade(p,item);recordEvent(p,'upgrade-lost',item.name);addLog('City Spin: '+p.name+' lost '+item.name+'.');
 pendingSpinUpgrade=false;spinResult=logs[0];render();
}
function assignmentName(p){if(!p.assignment)return 'none';return tileName({zone:p.assignment[0],position:Number(p.assignment.slice(1))});}
function addLog(message){logs.unshift(message);logs=logs.slice(0,8);$('log').replaceChildren(...logs.map(x=>{const li=document.createElement('li');li.textContent=x;return li}));}
function render(){const p=players[current];$('currentName').textContent=p.name;renderDie();$('turnNumber').textContent='TURN '+(players.reduce((total,player)=>total+player.stats.turns,0)+(rolled?0:1))+' · '+(p.computer?'COMPUTER':'PLAYER '+(current+1));$('actionTitle').textContent=tileName(p);$('message').textContent=(logs[0]||'')+(p.redSolved>=3?' Return to Finish to win.':'');$('rollButton').classList.toggle('hidden',rolled);const choice=optionalAction();$('endTurn').textContent=choice;$('endTurn').classList.toggle('hidden',!choice||isComputerTurn());renderBoard();renderRoster();renderAction();renderSquareDialog();$('rollButton').disabled=isComputerTurn();$('endTurn').disabled=isComputerTurn()||!choice;if(!isComputerTurn()&&readyToAdvance()&&!spinResult)$('message').textContent+=' Next player in one second…';scheduleComputer();}
function routeCoords(n){return [...Array.from({length:n},(_,i)=>[0,i]),...Array.from({length:n-1},(_,i)=>[i+1,n-1]),...Array.from({length:n-1},(_,i)=>[n-1,n-2-i]),...Array.from({length:n-2},(_,i)=>[n-2-i,0])];}
function renderBoard(){const board=$('board');board.replaceChildren();for(const zone of ['O','I']){routeCoords(zone==='O'?9:5).forEach(([r,c],position)=>{const p={zone,position},key=keyFor(p);if(junctions[key])return;const offset=zone==='I'?2:0;board.append(makeTile(p,r+offset,c+offset));});}board.append(makeTile({zone:'O',position:28},4,0,3),makeTile({zone:'O',position:12},4,6,3));const centre=document.createElement('div');centre.className='board-centre';const cityLabel=document.createElement('strong');cityLabel.textContent=city;const title=document.createElement('span');title.textContent='City Rescue';centre.append(cityLabel,title);board.append(centre);}
function makeTile(p,r,c,span=1){const cell=document.createElement('div'),type=kind(p);cell.className='tile '+type+'-tile';cell.style.gridRow=r+1;cell.style.gridColumn=(c+1)+' / span '+span;if(keyFor(players[current])===keyFor(p)||(type==='connector'&&keyFor(players[current])===junctions[keyFor(p)].join(''))){cell.classList.add('current-tile');cell.style.setProperty?.('--active-color',players[current].color);}const name=document.createElement('span');name.className='tile-name';name.textContent=tileName(p)+(type==='tax'?' '+money(2):type==='bonus'?' '+money(BONUS_CASH):'');cell.append(name);const caseKey=keyFor(p),activePlayer=players[current],tileCases=[];if(activePlayer.blueCases.includes(caseKey))tileCases.push('blue');if(activePlayer.redCases.includes(caseKey)||openRedCases.has(caseKey))tileCases.push('red');if(tileCases.length){const cases=document.createElement('span');cases.className='case-markers';for(const color of tileCases){const badge=document.createElement('span');badge.className='case-badge case-'+color;badge.textContent=color==='red'?'R':'B';badge.title=color==='red'?(openRedCases.has(caseKey)?'Open red case — any crew can investigate':'Red assignment'):'Blue case';if(color==='red'&&openRedCases.has(caseKey)){badge.textContent='R*';badge.style.outline='2px solid #fff';badge.setAttribute('aria-label','Open red case: any crew can investigate');}cases.append(badge);}cell.append(cases);}const tokens=document.createElement('span');tokens.className='tokens';players.filter(x=>keyFor(x)===keyFor(p)||(type==='connector'&&keyFor(x)===junctions[keyFor(p)].join(''))).forEach(x=>{const token=document.createElement('i');token.className='token';token.style.background=x.color;token.textContent=String(players.indexOf(x)+1);token.title='Player '+(players.indexOf(x)+1)+': '+x.name;tokens.append(token)});cell.append(tokens);cell.title=tileName(p)+(type==='place'?' — rescue call':'');return cell;}
function renderRoster(){
 $('roster').replaceChildren(...players.map((p,i)=>({p,i})).sort((a,b)=>a.i===current?-1:b.i===current?1:a.i-b.i).map(({p,i})=>{
  const card=document.createElement('section');card.className='player-card'+(i===current?' is-current':'');card.setAttribute('aria-label',p.name+' player card');
  const header=document.createElement('div');header.className='player-card-heading';
  const piece=document.createElement('span');piece.className='player-card-piece';piece.style.background=p.color;piece.textContent=String(i+1);
  const name=document.createElement('strong');name.textContent=p.name+(p.eliminated?' · Out':'');
  header.append(piece,name);
  if(i===current){const turn=document.createElement('span');turn.className='player-turn';turn.textContent=p.computer?'Computer turn':'Your turn';header.append(turn);}
  const stats=document.createElement('div');stats.className='player-card-stats';
  for(const [label,value,style] of [['Cash',money(p.credits),'cash'],['Movement','+'+p.boost,'movement'],['Blue cases solved',String(p.blueSolved),'blue'],['Red cases solved',p.redSolved+'/3','red']]){
   const stat=document.createElement('div');stat.className='player-stat stat-'+style;
   const number=document.createElement('b');number.textContent=value;
   const caption=document.createElement('small');caption.textContent=label;
   stat.append(number,caption);stats.append(stat);
  }
  card.append(header,stats);
  const upgrades=document.createElement('div');upgrades.className='player-upgrades';const upgradeHeading=document.createElement('strong');upgradeHeading.textContent='Upgrades · Weapon rating '+weaponRating(p);upgrades.append(upgradeHeading);const equipped=ownedUpgrades(p);const upgradeList=document.createElement('ul');for(const item of equipped){const chip=document.createElement('li');chip.textContent=item.name;upgradeList.append(chip);}if(!equipped.length){const none=document.createElement('small');none.textContent='None equipped';upgrades.append(none);}else upgrades.append(upgradeList);card.append(upgrades);
  for(const color of ['blue','red']){
   const group=document.createElement('div');group.className='player-cases player-cases-'+color;
   const heading=document.createElement('strong');heading.textContent=(color==='blue'?'Blue':'Red')+' assignments';
   const list=document.createElement('ul'),cases=color==='blue'?p.blueCases:p.redCases;
   for(const key of cases){const item=document.createElement('li');item.textContent=tileName({zone:key[0],position:Number(key.slice(1))})+(color==='red'&&openRedCases.has(key)?' · Open to all':'');list.append(item);}
   if(!cases.length){const item=document.createElement('li');item.textContent=(color==='blue'?p.blueSolved:p.redSolved)>0?'All completed':'No assignments yet';list.append(item);}
   group.append(heading,list);card.append(group);
  }
  if(p.assignment){const bonus=document.createElement('p');bonus.className='player-bonus-assignment';bonus.textContent='Bonus assignment: '+assignmentName(p);card.append(bonus);}
  return card;
 }));
}
function actionButton(label,fn,disabled=false){const button=document.createElement('button');button.textContent=label;button.disabled=disabled||isComputerTurn();button.addEventListener('click',fn);return button;}
function renderAction(){const p=players[current],type=kind(p),box=$('missionBox'),up=$('upgradeChoices');box.replaceChildren();up.replaceChildren();box.classList.add('hidden');up.classList.add('hidden');if(!rolled){if(p.brakePads){up.append(actionButton('Use Brake Pads · hold position',useBrakePads));up.classList.remove('hidden');}return;}if(pendingAssignment||pendingTax)return;if(type==='place'&&(caseTypesAt(p).length||caseSpinNumber!==null||blueSpinNumber!==null)){box.classList.remove('hidden');const description=document.createElement('p');description.textContent='Choose a case at '+tileName(p)+'. Blue cases are easier. Solve 3 red cases, then return to Finish to win.';box.append(description);if(blueSpinNumber!==null||(!attempted&&caseTypesAt(p).includes('blue')))box.append(createBlueCaseWheel());if(caseSpinNumber!==null||(!attempted&&caseTypesAt(p).includes('red')))box.append(createRedCaseWheel());for(const color of caseTypesAt(p)){const label=color==='blue'?'Spin blue case · 44.4% win · '+money(3)+' / '+money(5):(openRedCases.has(keyFor(p))?'Investigate open red case · below ':'Spin red case · below ')+weaponRating(p)+' · '+money(5)+' / '+money(8);box.append(actionButton(attempted?'Attempt used':label,()=>handleIncident(color),attempted));}}if(type==='taxi'&&!travelUsed)for(const key of ['O28','O12','I14','I6']){const dest={zone:key[0],position:Number(key.slice(1))};up.append(actionButton(tileName(dest)+' · '+(dest.zone==='I'?'inner':'outer'),()=>taxiRide(key)));}if(type==='shop'&&!shopDone){const heading=label=>{const h=document.createElement('strong');h.className='shop-group-label';h.textContent=label;up.append(h);};heading('Transport upgrades · '+p.transportUpgrades.length+'/3');for(const item of TRANSPORT_UPGRADES){const owned=p.transportUpgrades.includes(item.id),blocked=p.transportUpgrades.length>=3&&!owned;up.append(actionButton((owned?'Owned · ':'Buy ')+item.name+' · '+money(item.price)+' · Stock '+stockRemaining('transport',item.id),()=>buyShopUpgrade('transport',item.id),owned||blocked||!stockRemaining('transport',item.id)||p.credits<item.price));}heading('Equipment · '+p.equipmentUpgrades.length+'/3 · Weapon rating '+weaponRating(p));for(const item of EQUIPMENT_UPGRADES){const owned=p.equipmentUpgrades.includes(item.id),blocked=p.equipmentUpgrades.length>=3&&!owned;up.append(actionButton((owned?'Owned · ':'Buy ')+item.name+' · '+money(item.price)+' · Stock '+stockRemaining('equipment',item.id),()=>buyShopUpgrade('equipment',item.id),owned||blocked||!stockRemaining('equipment',item.id)||p.credits<item.price));}heading('Other');up.append(actionButton((p.brakePads?'Owned · ':'Buy ')+'Brake Pads · '+money(30)+' · Stock '+stockRemaining('brakes','brake-pads'),()=>buyShopUpgrade('brakes','brake-pads'),p.brakePads||!stockRemaining('brakes','brake-pads')||p.credits<30));}if(up.children.length)up.classList.remove('hidden');}
function finishGame(p,reason='Three red cases solved and safely returned to Finish.'){$('newGame').classList.add('hidden');closeSquareDialog();gameOver=true;shiftActive=false;cancelComputer();$('game').classList.add('hidden');$('winner').classList.remove('hidden');$('winnerTitle').textContent=p.name+' wins '+city+' City Rescue!';$('winnerText').textContent=reason;renderGameAnalysis();}
for(const name of Object.keys(CITIES)){const option=document.createElement('option');option.value=option.textContent=name;$('cityChoice').append(option);}
$('cityChoice').addEventListener('change',previewCity);$('playerCount').addEventListener('change',buildNameFields);$('startGame').addEventListener('click',startGame);$('rollButton').addEventListener('click',rollMove);$('endTurn').addEventListener('click',finishOptionalAction);$('newGame').addEventListener('click',()=>{if(confirm('End this shift and choose a city?'))showSetup()});$('playAgain').addEventListener('click',showSetup);buildNameFields();previewCity();

$('gameMode').addEventListener('change',updateMode);


function closeSquareDialog(){const dialog=$('squareDialog');if(dialog.open)dialog.close();}
function stayOnTrack(){if(isComputerTurn())return;travelUsed=true;render();}
function renderSquareDialog(){
 const p=players[current],type=kind(p),dialog=$('squareDialog'),box=$('squareDialogBody');
 const active=shiftActive&&rolled&&!gameOver&&(pendingTax||pendingAssignment||(type==='spin'&&(pendingSpin||pendingSpinUpgrade||spinResult))||(type==='connector'&&!travelUsed));
 if(!active){closeSquareDialog();return;}
 if(spinning&&dialog.open)return;
 box.replaceChildren();$('squareDialogTitle').textContent=pendingTax?'Sell an upgrade to pay '+(pendingChargeReason==='Tax'?'tax':'fine'):pendingAssignment?'Choose an assignment':type==='spin'?'City Spin':tileName(p)+' corridor';
 if(pendingTax){const description=document.createElement('p');description.textContent=p.name+' owes '+money(pendingChargeAmount)+' '+(pendingChargeReason==='Tax'?'tax':'fine')+' and has '+money(p.credits)+'. Choose an upgrade to sell at two-thirds of its purchase price.';box.append(description);for(const item of ownedUpgrades(p))box.append(actionButton('Sell '+item.name+' · '+money(resaleValue(item)),()=>sellForTax(item.category,item.id)));}
 if(pendingAssignment){const description=document.createElement('p');description.textContent=p.name+': choose blue to earn money for equipment, or red to work towards winning.';const hasBlue=assignmentOptions(p,'blue').length,hasRed=assignmentOptions(p,'red').length;box.append(description);if(!hasBlue&&!hasRed){box.append(actionButton('No new assignments · continue',()=>pickAssignment('blue')));}else{const blue=actionButton('Pick up blue assignment',()=>pickAssignment('blue'),!hasBlue),red=actionButton('Pick up red assignment',()=>pickAssignment('red'),!hasRed);blue.className='assignment-blue';red.className='assignment-red';box.append(blue,red);}}
 if(type==='spin'&&pendingSpin){const description=document.createElement('p');description.textContent='Eight equal sectors: three win '+money(3)+', three lose '+money(1)+', one gives an assignment and one loses an upgrade. Equipment does not change these odds.';const wheel=createSpinWheel();const button=actionButton('Spin the wheel',spinWheel,spinning);button.id='spinButton';box.append(description,wheel,button);}
 if(type==='spin'&&pendingSpinUpgrade){const description=document.createElement('p');description.textContent='Choose which upgrade to lose.';box.append(createSpinWheel(true),description);for(const item of ownedUpgrades(p))box.append(actionButton('Lose '+item.name,()=>chooseSpinUpgrade(item.category,item.id)));}
 if(type==='spin'&&spinResult){const result=document.createElement('p');result.className='spin-result';result.textContent=spinResult;result.setAttribute('role','status');box.append(createSpinWheel(true),result);const note=document.createElement('p');note.textContent='Next player in one second…';box.append(note);}
 if(type==='connector'){const description=document.createElement('p');description.textContent=p.name+': travel to the '+(p.zone==='O'?'inner':'outer')+' track, or stay on your current track.';box.append(description,actionButton('Travel to '+(p.zone==='O'?'inner':'outer')+' track',takeConnector),actionButton('Stay on this track',stayOnTrack));}
 if(!dialog.open)dialog.showModal();
 positionSquareDialog();
}
$('squareDialog').addEventListener('cancel',event=>{event.preventDefault();if(isComputerTurn()||pendingSpin||pendingSpinUpgrade||spinning||pendingAssignment||pendingTax)return;if(!spinResult)stayOnTrack();});

function blueOutcomeLabel(n){
 const {outcome,value}=blueCaseOutcome(n);
 return outcome==='win'?'Win '+money(value):outcome==='fine'?'Fine '+money(-value):outcome==='assignment'?'Assignment':'Unsolved';
}
function createBlueCaseWheel(){
 const frame=document.createElement('div');frame.className='spin-wheel-frame';
 const wheel=document.createElement('div');wheel.className='spin-wheel';
 // The blue case wheel is shown in the mission panel, so give it the same full frame as the normal wheel.
 Object.assign(wheel.style,{width:'100%',height:'100%',margin:'0',display:'block'});
 wheel.setAttribute('role','img');wheel.setAttribute('aria-label',blueSpinNumber===null?'Blue case spinner: four wins, three losses, an assignment and a fine':'Blue case spinner landed on '+blueOutcomeLabel(blueSpinNumber));
 wheel.style.background='conic-gradient(from -20deg,'+BLUE_WHEEL.map((n,i)=>blueCaseOutcome(n).color+' '+(i*40)+'deg '+((i+1)*40)+'deg').join(',')+')';
 BLUE_WHEEL.forEach((n,i)=>{
  const label=document.createElement('span');label.className='spin-sector-label';
  const angle=i*40*Math.PI/180;label.style.left=(50+34*Math.sin(angle))+'%';label.style.top=(50-34*Math.cos(angle))+'%';
  const {outcome,value}=blueCaseOutcome(n);
  const action=document.createElement('small');action.textContent=outcome==='win'?'WIN':outcome==='fine'?'FINE':outcome==='assignment'?'COLLECT':'';
  const detail=document.createElement('strong');detail.textContent=outcome==='win'?money(value):outcome==='fine'?'−'+money(-value):outcome==='assignment'?'Assignment':'Lose';
  if(outcome==='assignment')detail.style.fontSize='11px';
  if(n===blueSpinNumber){detail.style.background='#fff';detail.style.color='#17334b';detail.style.borderRadius='4px';}
  if(action.textContent)label.append(action);label.append(detail);wheel.append(label);
 });
 if(blueSpinNumber!==null)wheel.style.transform='rotate('+(-40*BLUE_WHEEL.indexOf(blueSpinNumber))+'deg)';
 frame.append(wheel);return frame;
}
function createRedCaseWheel(){
 const frame=document.createElement('div');frame.className='spin-wheel-frame';
 const wheel=document.createElement('div');wheel.className='spin-wheel';
 wheel.setAttribute('role','img');wheel.setAttribute('aria-label',caseSpinNumber===null?'Red case spinner, numbers 1 to 9':'Red case spinner landed on '+caseSpinNumber);
 wheel.style.background='conic-gradient(from -20deg,'+RED_WHEEL.map((n,i)=>(n===9?'#54363d':i%2?'#ad394b':'#833044')+' '+(i*40)+'deg '+((i+1)*40)+'deg').join(',')+')';
 for(let i=0;i<RED_WHEEL.length;i++){const label=document.createElement('span');label.className='spin-sector-label';const angle=i*40*Math.PI/180;label.style.left=(50+34*Math.sin(angle))+'%';label.style.top=(50-34*Math.cos(angle))+'%';const value=document.createElement('strong');value.textContent=String(RED_WHEEL[i]);if(caseSpinNumber===RED_WHEEL[i]){value.style.background='#fff';value.style.color='#632032';value.style.borderRadius='50%';value.style.padding='4px';}label.append(value);wheel.append(label);}
 if(caseSpinNumber!==null)wheel.style.transform='rotate('+(-40*RED_WHEEL.indexOf(caseSpinNumber))+'deg)';
 frame.append(wheel);return frame;
}
function createSpinWheel(settled=false){
 const frame=document.createElement('div');frame.className='spin-wheel-frame';
 const wheel=document.createElement('div');wheel.id='spinWheel';wheel.className='spin-wheel';
 wheel.setAttribute('role','img');wheel.setAttribute('aria-label','Eight equal sectors: win '+money(3)+' three times, lose '+money(1)+' three times, collect an assignment or lose an upgrade');
 wheel.style.background='conic-gradient(from -22.5deg,'+SPIN_WHEEL.map(({color},i)=>color+' '+(i*45)+'deg '+((i+1)*45)+'deg').join(',')+')';
 SPIN_WHEEL.forEach(({kind},i)=>{
  const label=document.createElement('span');label.className='spin-sector-label';
  const angle=i*45*Math.PI/180;
  label.style.left=(50+33*Math.sin(angle))+'%';label.style.top=(50-33*Math.cos(angle))+'%';
  const action=document.createElement('small');action.textContent=kind==='win'?'WIN':kind==='assignment'?'COLLECT':'LOSE';
  const value=document.createElement('strong');value.textContent=kind==='win'?money(3):kind==='charge'?money(1):kind==='assignment'?'Assignment':'Upgrade';
  if(kind==='assignment'||kind==='upgrade')value.style.fontSize='11px';
  label.append(action,value);wheel.append(label);
 });
 if(settled)wheel.style.transform='rotate('+spinAngle+'deg)';
 frame.append(wheel);return frame;
}
function ownedUpgrades(p){
 return [...p.transportUpgrades.map(id=>({...TRANSPORT_UPGRADES.find(x=>x.id===id),category:'transport'})),...p.equipmentUpgrades.map(id=>({...EQUIPMENT_UPGRADES.find(x=>x.id===id),category:'equipment'})),...(p.brakePads?[{id:'brake-pads',name:'Brake Pads',price:30,category:'brakes'}]:[])];
}
function resaleValue(item){return Math.ceil(item.price*2/3);}
function removeOwnedUpgrade(p,item){
 if(item.category==='transport'){p.transportUpgrades=p.transportUpgrades.filter(id=>id!==item.id);p.boost=p.transportUpgrades.length;}
 else if(item.category==='equipment'){p.equipmentUpgrades=p.equipmentUpgrades.filter(id=>id!==item.id);p.weapon=Math.max(0,...p.equipmentUpgrades.map(id=>EQUIPMENT_UPGRADES.find(x=>x.id===id).level));}
 else p.brakePads=false;
}
function settleTax(p){
 const amount=pendingChargeAmount, reason=pendingChargeReason, fine=reason!=='Tax', charge=fine?'fine':'tax';
 if(p.credits<amount&&ownedUpgrades(p).length)return;
 const paid=Math.min(p.credits,amount);p.credits=Math.round((p.credits-paid)*10000)/10000;p.stats[fine?'fines':'tax']+=paid;recordEvent(p,charge,reason+' at '+tileName(p),paid);pendingTax=false;pendingChargeAmount=2;pendingChargeReason='Tax';
 addLog(p.name+' paid '+money(paid)+' in '+charge+'.');
 if(paid<amount){p.eliminated=true;recordEvent(p,'bankrupt','Unable to pay '+charge);addLog(p.name+' cannot pay the full '+charge+' and is out of the game.');const remaining=players.filter(x=>!x.eliminated);if(remaining.length===1){finishGame(remaining[0],'The other crews went bankrupt. Last remaining crew wins.');}else endTurn();}
}
function sellForTax(category,id){
 const p=players[current];if(!pendingTax||gameOver)return;
 const item=ownedUpgrades(p).find(x=>x.category===category&&x.id===id);if(!item)return;
 const value=resaleValue(item);removeOwnedUpgrade(p,item);p.credits=Math.round((p.credits+value)*10000)/10000;p.stats.resaleIncome+=value;recordEvent(p,'upgrade-sold',item.name,value);
 addLog(p.name+' sold '+item.name+' for '+money(value)+' to pay '+(pendingChargeReason==='Tax'?'tax':'fine')+'.');settleTax(p);if(!gameOver)render();
}

// Presentation only: match the Space Station die, compact turn panel and board-centred dialog.
function recordDie(value){
 dieValue=value;lastDieValue=value;lastDiePlayer=players[current].name;
}
function renderDie(){
 const die=$('die'),value=dieValue??lastDieValue,previous=dieValue===null&&lastDieValue!==null;
 const pips={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]}[value]||[];
 const label=value===null?'Die not rolled':value===0?'Held position':(previous?'Last roll: ':'Rolled ')+value;
 die.setAttribute('aria-label',previous?lastDiePlayer+' — '+label:label);
 $('dieReadout').textContent=value===null?'Ready':value===0?(previous?'Last: Hold':'Hold'):(previous?'Last roll: ':'Rolled: ')+value;
 die.replaceChildren(...Array.from({length:9},(_,i)=>{const pip=document.createElement('i');if(pips.includes(i))pip.className='on';return pip;}));
}
function positionSquareDialog(){
 const dialog=$('squareDialog'),board=$('board');
 if(!dialog.open)return;
 const rect=board.getBoundingClientRect();
 const width=dialog.offsetWidth,height=dialog.offsetHeight;
 const x=Math.max(width/2+12,Math.min(innerWidth-width/2-12,rect.left+rect.width/2));
 const y=Math.max(height/2+12,Math.min(innerHeight-height/2-12,rect.top+rect.height/2));
 dialog.style.setProperty('--dialog-x',x+'px');dialog.style.setProperty('--dialog-y',y+'px');
}
if(typeof window!=='undefined')window.addEventListener('resize',positionSquareDialog);
$('showRules').addEventListener('click',()=>{$('rulesDialog').showModal();});
