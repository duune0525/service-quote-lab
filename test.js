const assert=require('assert'),Q=require('./logic.js');
const svc=[{name:'A',price:'50',minutes:'30',supplies:'5',qty:'2'},{name:'B',price:'10',qty:''}];
let q=Q.quote(svc,{miles:'10',mileRate:'1',vehicleCost:'0.5',driveMinutes:'30',discount:'10',tax:'8',deposit:'25',target:'40'});
assert.strictEqual(q.lines.length,1);assert.strictEqual(q.services,100);assert.strictEqual(q.discount,10);assert.strictEqual(q.travel,10);
assert.strictEqual(q.subtotal,100);assert.strictEqual(q.tax,8);assert.strictEqual(q.total,108);assert.strictEqual(q.deposit,27);assert.strictEqual(q.balance,81);
assert.strictEqual(q.hours,1.5);assert.strictEqual(q.earnings,85);assert.strictEqual(q.hourly,56.67);assert.strictEqual(q.short,0);
q=Q.quote(svc,{minimum:'150',target:'200'});assert.strictEqual(q.topUp,50);assert.strictEqual(q.total,150);assert.strictEqual(q.short,60);
q=Q.quote([],{minimum:'99',miles:'5',mileRate:'2'});assert.strictEqual(q.total,0);
q=Q.quote([{price:'-5',qty:'abc'}],{discount:'500'});assert.strictEqual(q.total,0);
assert.strictEqual(Q.quote(svc,{discount:'500'}).total,0);
for(const k in Q.PRESETS){const s=Q.preset(k).map(x=>({...x,qty:'1'}));assert(Q.quote(s,{}).total>0)}
console.log('all tests passed');
