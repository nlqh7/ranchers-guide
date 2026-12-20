const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const sourcePath = path.join(root, 'data', 'fs25', 'production.json');
const dataPath = path.join(root, 'assets', 'js', 'fs25-planner-data.js');
const source = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
const planner = require(dataPath);

assert.equal(planner.SOURCE_DATA.schemaVersion, source.schemaVersion, 'planner data must be generated from production.json');
assert.equal(source.schemaVersion, 'fs25-production-v3');
assert.equal(source.game.id, 'fs25');
assert.deepEqual(source.chain.steps.map(step => step.id), ['bakery', 'mill']);
assert.equal(source.chain.steps[0].inputPerOutput.runtimeConfirmed, false);
for (const field of ['inputPerOutput', 'outputCapacityPerMonth']) {
  for (const step of source.chain.steps) {
    const fact = step[field];
    assert.equal(fact.status, 'community-reference', 'the historical recipe now has a directly inspected author source');
    assert.equal(fact.sourceId, 'productions-guide-v143');
    assert.equal(fact.runtimeConfirmed, false, 'reading an author sheet is not runtime confirmation');
    assert.equal(fact.evidence.facilityVariant, 'standard-not-shed');
    assert.equal(fact.evidence.gameBuild, null, 'do not invent a current game build');
    const basis = fact.evidence;
    const derived = field === 'inputPerOutput' ? basis.inputPerCycle / basis.outputPerCycle : basis.cyclesPerMonth * basis.outputPerCycle;
    assert.equal(fact.value, derived, 'reference result must be reproduced from the attributed recipe row');
  }
}
const reference = source.sources.find(item => item.id === 'productions-guide-v143');
assert.equal(reference.edition, '1.4.3');
assert.match(reference.url, /1KBP3QLKgKboofOCFQnM2gedq75pu7ugzm960FQDb3EM/);
assert.equal(source.chain.steps[1].sharingRule.editable, true);
assert.equal(source.chain.crop.yieldPerHaPerHarvest.unit, 'L / ha / harvest');
assert.equal(source.chain.crop.yieldPerHaPerHarvest.status, 'sample-assumption');
assert.equal(source.chain.crop.yieldPerHaPerHarvest.sourceId, null);
assert.match(source.chain.crop.yieldPerHaPerHarvest.evidenceScope, /No direct source supports 11,800/);
assert.match(source.chain.crop.yieldPerHaPerHarvest.zhEvidenceScope, /没有直接来源支持/);
assert.equal(planner.CHAIN.steps[0].inputPerOutput, 2);
assert.equal(planner.CHAIN.steps[1].outputCapacityPerMonth, 10080);

const need = planner.litersNeeded({ flourPerBread: 2, wheatPerFlour: 1.25 }, 5400);
assert.deepEqual(need, { flourPerMonth: 10800, wheatPerMonth: 13500 });
assert.equal(planner.finiteProduct(1e308, 2), null, 'overflowing derived products must be invalidated');
assert.equal(planner.areaHa(1e308, 12, 11800, 1), null, 'overflowing area must be invalidated');

const independent = planner.facilitiesNeeded(10800, 10080, 2, 'independent');
assert.equal(independent.effective, 10080, 'independent lines must not multiply the selected recipe');
assert.equal(independent.count, 2);

const divided = planner.facilitiesNeeded(10800, 10080, 2, 'divided');
assert.equal(divided.effective, 5040, 'shared lines split the facility budget');
assert.equal(divided.count, 3);

const oneMill = planner.facilityPlan(10800, 10080, 1, 'independent', 1);
assert.equal(oneMill.totalNeeded, 2);
assert.equal(oneMill.additionalNeeded, 1);
assert.equal(oneMill.shortfall, 720);
const enoughMill = planner.facilityPlan(10800, 10080, 1, 'independent', 2);
assert.equal(enoughMill.additionalNeeded, 0);
assert.equal(enoughMill.shortfall, 0);
const omittedMill = planner.facilityPlan(10800, 10080, 1, 'independent', null);
assert.equal(omittedMill.totalNeeded, 2);
assert.equal(omittedMill.additionalNeeded, null, 'omitted existing count must not become zero');
assert.equal(omittedMill.shortfall, null, 'omitted existing count has no current shortfall');
const zeroMill = planner.facilityPlan(10800, 10080, 1, 'independent', 0);
assert.equal(zeroMill.additionalNeeded, 2);
assert.equal(zeroMill.shortfall, 10800);
assert.equal(planner.facilityPlan(10800, 10080, 1, 'independent', -1), null);
assert.equal(planner.facilityPlan(10800, 10080, 1, 'independent', 1.5), null);

assert.equal(planner.areaHa(13500, 12, 11800, 1).toFixed(1), '13.7');
assert.equal(planner.areaHa(13500, 6, 11800, 1).toFixed(1), '6.9');

const fixture = source.fixtures.find(item => item.id === 'default-example-5400');
assert.equal(fixture.expected.flourPerMonth, need.flourPerMonth);
assert.equal(fixture.expected.wheatPerMonth, need.wheatPerMonth);
assert.equal(fixture.expected.millCount, divided.count - 1, 'fixture should document the one-line default, not the two-line override');

const oil = source.additionalChains?.find(chain => chain.id === 'canola-oil');
assert.ok(oil, 'canola oil has its own source-backed chain, not bread parameters');
assert.equal(oil.steps[0].inputPerOutput.value, 2);
assert.equal(oil.steps[0].outputCapacityPerMonth.value, 4800);
assert.equal(oil.crop.yieldPerHaPerHarvest.value, null);
for (const name of ['inputPerOutput', 'outputCapacityPerMonth']) {
  const fact = oil.steps[0][name], basis = fact.evidence;
  assert.equal(fact.sourceId, 'productions-guide-v143');
  assert.equal(fact.runtimeConfirmed, false);
  assert.equal(basis.sourceRow, 40, 'actual sheet row, not compact CSV line number');
  assert.equal(basis.facilityVariant, 'standard-not-shed');
  assert.equal(fact.value, name === 'inputPerOutput' ? basis.inputPerCycle / basis.outputPerCycle : basis.cyclesPerMonth * basis.outputPerCycle);
}
const oilPlan = planner.singleStepPlan({ target: 6000, ratio: 2, capacity: 4800, lines: 1, rule: 'divided', owned: 1 });
assert.equal(oilPlan.inputPerMonth, 12000);
assert.equal(oilPlan.facility.totalNeeded, 2);
assert.equal(oilPlan.facility.additionalNeeded, 1);
assert.equal(oilPlan.facility.shortfall, 1200);
assert.equal(oilPlan.areaHa, null, 'unknown canola yield must not borrow the wheat sample');
const greenhouse = source.additionalChains.find(chain => chain.id === 'greenhouse-lettuce');
assert.ok(greenhouse, 'a greenhouse chain uses its own sourced capacity and water recipe');
const lettucePlan = planner.singleStepPlan({ target: 6000, ratio: greenhouse.steps[0].inputPerOutput.value, capacity: greenhouse.steps[0].outputCapacityPerMonth.value, lines: 1, rule: 'divided', owned: 1 });
assert.equal(lettucePlan.inputPerMonth, 12000);
assert.equal(lettucePlan.facility.totalNeeded, 2);
assert.equal(lettucePlan.facility.shortfall, 1968);
assert.equal(lettucePlan.facility.additionalNeeded, 1);
assert.deepEqual(greenhouse.variants.map(v => [v.id, v.evidence.sourceRow, v.outputCapacityPerMonth]), [['small', 6, 1008], ['medium', 15, 2016], ['large', 24, 4032]]);
for (const variant of greenhouse.variants) {
  assert.equal(variant.sourceId, 'greenhouses-guide-v143');
  assert.equal(variant.runtimeConfirmed, false);
  assert.equal(variant.evidence.gameBuild, null);
  assert.equal(variant.inputPerOutput, variant.evidence.inputPerCycle / variant.evidence.outputPerCycle);
  assert.equal(variant.outputCapacityPerMonth, variant.evidence.cyclesPerMonth * variant.evidence.outputPerCycle);
}
assert.equal(planner.transportLoads(12000, 5000), 3, 'partial water-tanker load still requires a whole trip');
assert.equal(planner.transportLoads(12000, null), null, 'unknown tanker capacity never creates an invented trip count');
assert.equal(planner.transportLoads(12000, 0), null, 'zero tanker capacity is invalid, not a fallback');
const delivery = planner.waterDeliveryPlan(12000, 3000, 5000);
assert.equal(delivery.litresToDeliver, 9000);
assert.equal(delivery.trips, 2, 'existing water reduces actual required deliveries');
assert.equal(planner.waterDeliveryPlan(12000, 12000, 5000).trips, 0);
assert.equal(planner.waterDeliveryPlan(12000, 15000, 5000).litresToDeliver, 0, 'surplus stock is not negative delivery');
assert.equal(planner.waterDeliveryPlan(12000, null, 5000).stockCredited, false);
assert.equal(planner.waterDeliveryPlan(12000, 0, 5000).stockCredited, true, 'known zero differs from unknown stock');
assert.equal(planner.waterDeliveryPlan(12000, -1, 5000), null);
console.log('PASS: FS25 source contracts and pure planner calculations are consistent.');
require('./check-fs25-planner-ui.cjs');

const mix = require('../assets/js/fs25-lettuce.js');
const pair = { small: 1, medium: 0, large: 1 };
assert.deepEqual(mix(pair, 0, 5000), {lettuce: 5040, water: 10080, remaining: 10080, trips: 3});
assert.equal(mix(pair, 80, 5000).trips, 2);
assert.equal(mix(pair, 11000, 5000).trips, 0);
assert.equal(mix({...pair, medium: 1}, 0, null).lettuce, 7056);
assert.equal(mix(pair, 0, null).trips, null);
assert.equal(mix(pair, 0, 0), null);
assert.equal(mix({...pair, small: 0.5}, 0, null), null);

const {bread, canola} = require('../assets/js/fs25-mills.js');
const base = { wheat: 12600, flour: 0, mills: 1, bakeries: 1 };
assert.deepEqual(bread(base), {bread:5040, made:10080, short:720, wheatLeft:0, flourLeft:0});
assert.equal(bread({...base, flour:720}).bread,5400);
assert.equal(bread({...base, wheat:13500, mills:2}).short,0);
assert.equal(bread({...base, wheat:13500}).wheatLeft,900);
assert.equal(bread({...base, mills:0, flour:89}).flourLeft,89);
assert.equal(bread({...base, mills:0, flour:90}).bread,45);
assert.equal(bread({...base, wheat:-1}),null);
assert.equal(bread({...base, bakeries:0.5}),null);
const batch = {seed:12000, mills:1, raw:1000, price:2200, fees:480};
assert.deepEqual(canola(batch),{litres:4800,leftover:2400,delta:480,threshold:2100});
assert.equal(canola({...batch, price:2100}).delta,0);
assert.equal(canola({...batch, price:2000}).delta,-480);
assert.equal(canola({...batch, mills:2}).litres,6000);
assert.equal(canola({...batch, seed:19}).threshold,null);
assert.equal(canola({...batch, seed:21}).leftover,1);
assert.equal(canola({...batch, fees:-1}),null);
console.log('PASS: mixed greenhouses, batch-limited bread and oil opportunity cost.');

const farm = require('../assets/js/fs25-farm.js');
const { machines } = require('../data/fs25/farm.json');
assert.deepEqual(machines.flatMap(row=>row[0].split(' ')).sort(),require('../data/fs25/crops.json').crops.map(c=>c.id).sort());
assert.deepEqual(farm('crop-profit',{area:2,yieldRate:17800,price:500,cost:1000,extra:100}),[7850,15700,17800,2100*1000/35600]);
assert.deepEqual(farm('crop-profit',{area:0.5,yieldRate:1000,price:0,cost:100,extra:10}),[-120,-60,0,120]);
assert.deepEqual(farm('machinery',{buy:100000,resale:40000,rent:7000,jobs:10}),[9,70000,60000,10000]);
assert.deepEqual(farm('machinery',{buy:100000,resale:40000,rent:6000,jobs:10}),[10,60000,60000,0]);
assert.deepEqual(farm('livestock',{count:20,rate:80,months:3,stock:1300}),[3500,4800,1600,0.8125]);
assert.equal(farm('livestock',{count:20,rate:80,months:3,stock:4900})[0],0);
console.log('PASS: crop returns, machinery coverage and lease costs, feed reserves.');

const herd = {heads:20,sales:3500,feed:1000,overhead:500,setup:15000};
assert.deepEqual(farm('livestock-profit',herd),[2000,100,24000,7.5]);
assert.deepEqual(farm('livestock-profit',{...herd,sales:1500}),[0,0,0,null]);
assert.deepEqual(farm('livestock-profit',{...herd,sales:1300}),[-200,-10,-2400,null]);
const line = {raw:225,product:90,batches:10,rawPrice:400,productPrice:1500,fees:90};
assert.deepEqual(farm('production-profit',line),[360,900,1350,1100]);
assert.equal(farm('production-profit',{...line,productPrice:1100})[0],0);
assert.equal(farm('production-profit',{...line,productPrice:1000})[0],-90);
const start = {cash:100000,land:50000,supplies:5000,monthly:1000,wait:5,reserve:10000,purchase:45000,lease:8000};
assert.deepEqual(farm('starting-budget',start),[30000,-15000,22000,78000]);
assert.deepEqual(farm('starting-budget',{...start,cash:50000}),[0,-65000,-28000,78000]);
console.log('PASS: herd income, raw opportunity cost and first-sale budget.');

const projectFarm=require('../assets/js/fs25-whole.js');
const planHTML=require('./render-fs25-whole.cjs')(false).main;
const cfg=JSON.parse(planHTML.match(/data-catalog>(.*?)<\/script>/)[1]);
assert.equal(Object.keys(cfg.fields).length,24);
for(const h of Object.values(cfg.herds)) assert(h.feeds.every(k=>cfg.fields[k]));
const plan={cash:40000,start:3,fixed:13000,bills:350,purchase:24000,lease:1200,rent:false,
  fields:{wheat:{area:2,yieldRate:17800,month:7,cost:800,price:400}},
  lines:{bread:{limit:10,price:1500,fee:9}},
  herds:{chickens:{heads:50,feed:'wheat',rate:5,price:500,other:30,sales:300}}};
const year=projectFarm(plan,cfg.lines);
assert.deepEqual(year.split.wheat,{harvest:35600,feed:2000,used:18000,sold:15600});
assert.equal(year.months[3].bought,250);
assert.equal(year.months[4].bought,0);
assert.equal(year.months[4].processed,1350);
assert.equal(year.months[11].month,2);
assert.equal(year.balance,16260);
assert.equal(projectFarm({...plan,rent:true},cfg.lines).balance,25860);
const tight=projectFarm({...plan,cash:39000},cfg.lines);
assert(tight.low<0 && tight.balance>0);
const mixed=projectFarm({...plan,lines:{...plan.lines,flour:{limit:500,price:1000,fee:1}}},cfg.lines);
assert.deepEqual(mixed.split.wheat,{harvest:35600,feed:2000,used:33600,sold:0});
assert.equal(mixed.allocations.flour,3120);
const small=projectFarm({...plan,fields:{wheat:{...plan.fields.wheat,yieldRate:125}}},cfg.lines);
assert.equal(small.split.wheat.used,0);
assert.equal(small.months.reduce((s,r)=>s+r.bought,0),2750);
for (const result of [year,tight,mixed,small]) {
  assert.equal(result.months.reduce((s,r)=>s+r.raw+r.processed+r.animals-r.costs,0),result.change);
}
console.log('PASS: 12-month allocation, shared crops, feed shortfalls, machinery and cash minima.');

const carryFarm={...plan,draw:12000,term:24,apr:12,fields:{wheat:{...plan.fields.wheat,sale:1,carry:3000}}};
const first=projectFarm(carryFarm,cfg.lines);
assert.equal(first.debt,6000);
assert.equal(first.interest,1110);
assert.equal(first.balance,19950);
assert.equal(first.months[0].payment,620);
assert.equal(first.months[10].raw,5040);
assert.equal(first.months[9].raw,0);
assert.equal(first.closing.wheat,3000);
const secondPlan=projectFarm.roll(carryFarm,first);
assert.equal(secondPlan.purchase+secondPlan.fixed+secondPlan.draw,0);
assert.equal(secondPlan.fields.wheat.opening,3000);
assert.equal(secondPlan.cash,19950);
assert.equal(secondPlan.debt,6000);
const second=projectFarm(secondPlan,cfg.lines);
assert.equal(second.debt,0);
assert.equal(second.interest,390);
assert.equal(second.months[0].bought,0);
assert.equal(second.months[0].draw,0);
assert.equal(second.months[0].inventory.wheat.left,2750);
const deferred=projectFarm({...plan,fields:{wheat:{...plan.fields.wheat,sale:4}}},cfg.lines);
assert.equal(deferred.closing.wheat,15600);
const prepaid=projectFarm({...carryFarm,extra:12000},cfg.lines);
assert.equal(prepaid.months[0].payment,12120);
assert.equal(prepaid.months[1].payment,0);
assert.equal(prepaid.interest,120);
const interestFree=projectFarm({...plan,debt:6000,term:6},cfg.lines);
assert.equal(interestFree.balance,year.balance-6000);
assert.equal(interestFree.interest,0);
assert.equal(interestFree.months[6].payment,0);
assert.throws(()=>projectFarm.roll(plan,{balance:-1}));
for(const result of [first,second,prepaid,deferred]) {
  const initial=result.balance-result.change;
  let liters=0, cash=initial;
  for(const m of result.months) {
    const item=m.inventory.wheat;
    liters+=item.incoming-item.feed-item.processed-item.sold;
    assert.equal(item.left,liters);
    assert(liters>=0);
    cash+=m.draw+m.raw+m.animals+m.processed-m.costs;
    assert.equal(m.balance,cash);
  }
  assert.equal(liters,result.closing.wheat);
}
console.log('PASS: stock conservation, deferred sale, loan draws, payoff and annual carry.');

const seasonal={...plan,fields:{wheat:{...plan.fields.wheat,sale:1,storage:10,price1:650}}};
const stored=projectFarm(seasonal,cfg.lines);
assert.equal(stored.storage,1636);
assert.equal(stored.months[10].raw,10140);
assert.equal(stored.operating,16024);
assert.equal(stored.balance,18524);
assert.equal(stored.months[4].storage,331);
assert.equal(projectFarm.saleOptions(seasonal.fields.wheat)[6].net,590);
const zero=projectFarm({...seasonal,fields:{wheat:{...seasonal.fields.wheat,price1:0}}},cfg.lines);
assert.equal(zero.months[10].raw,0);
assert.equal(projectFarm({...seasonal,fields:{wheat:{...seasonal.fields.wheat,price1:''}}},cfg.lines).months[10].raw,6240);
const rotation={...seasonal,order:['wheat','barley','canola'],direction:1,fields:{...seasonal.fields,
  barley:{area:0,yieldRate:19200,price:550,month:6,cost:600},
  canola:{area:1,yieldRate:11600,price:550,month:7,cost:600}}};
const forward=projectFarm.forecast(rotation,cfg.lines,1);
assert.deepEqual(forward[1].areas,{wheat:1,barley:2,canola:0});
assert.deepEqual(projectFarm.forecast(rotation,cfg.lines,-1)[1].areas,{wheat:0,barley:1,canola:2});
assert.deepEqual(projectFarm.forecast(rotation,cfg.lines,0)[1].areas,forward[0].areas);
assert.deepEqual(projectFarm.roll(rotation,projectFarm(rotation,cfg.lines)).fields.barley.area,2);
assert.equal(rotation.fields.wheat.area,2);
assert.equal(forward.reduce((n,y)=>n+y.operating,0),68831);
assert.equal(projectFarm({...seasonal,draw:5000,apr:12},cfg.lines).operating,stored.operating);
console.log('PASS: seasonal overrides, month-end fees, operating net and three rotation paths.');

const trialFarm={...plan,cash:50000,maintenance:200,resale:6000,horizon:5,
  fields:{...plan.fields,canola:{area:0,month:7,yieldRate:11600,price:850,cost:700}}};
assert.deepEqual(projectFarm.investment(trialFarm),{owning:30000,leasing:72000,advantage:42000,roi:175,payback:24});
assert.equal(projectFarm.investment({...trialFarm,maintenance:1300}).payback,null);
assert.equal(projectFarm.investment({...trialFarm,resale:30000}),null);
assert.equal(projectFarm({...trialFarm,rent:true},cfg.lines).balance,projectFarm({...trialFarm,rent:true,maintenance:0},cfg.lines).balance);
const rec=projectFarm.recommend(trialFarm,cfg.lines);
assert.equal(rec.current.net,56800);
assert.equal(rec.ranked[0].net,74800);
assert.equal(rec.ranked[0].areas.canola,2);
for(const item of rec.ranked) assert.equal(Object.values(item.areas).reduce((n,a)=>n+a,0),2);
assert.equal(trialFarm.fields.wheat.area,2);
assert.equal(projectFarm.recommend(plan,cfg.lines),null);
const scarce={...trialFarm,cash:3000,purchase:0,fixed:0,bills:0,lines:{},herds:{},fields:{
  wheat:{area:2,yieldRate:1000,month:6,cost:100,price:300},
  canola:{area:0,yieldRate:1000,month:6,cost:5000,price:20000}},maintenance:0,horizon:1};
const risk=projectFarm.recommend(scarce,cfg.lines);
assert.equal(risk.ranked[0].gap,0);
assert(risk.ranked.some(r=>r.net>risk.ranked[0].net && r.gap>0));
const decade=projectFarm.forecast({...trialFarm,priceChange:10},cfg.lines,0,10);
assert.equal(decade.length,10);
assert.equal(decade[0].operating,11360);
assert(Math.abs(decade[1].operating-11984)<1e-6);
assert(Math.abs(decade[9].operating-(5120+6240*1.1**9))<1e-5);
assert.equal(trialFarm.fields.wheat.price,400);
console.log('PASS: bounded planting search, cash-gap priority, equipment ROI and 10-year compounding.');
