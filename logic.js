(function(root){
const C=typeof module!=='undefined'?require('./common.js'):root.Common;
const MAX_SERVICES=100;
/* [name, unit, price, minutes per unit, supplies cost per unit]. Placeholder numbers: each owner sets their own. */
const PRESETS={
  'Auto detailing':[['Exterior wash and wax','vehicle',70,75,8],['Interior detail','vehicle',110,120,12],['Engine bay clean','vehicle',45,30,5],['Headlight restoration','pair',60,40,9],['Pet hair removal','vehicle',40,45,3]],
  'Pressure washing':[['House siding','sq ft',0.18,0.09,0.012],['Driveway or patio','sq ft',0.20,0.08,0.015],['Deck or fence','sq ft',0.60,0.4,0.05],['Gutter face cleaning','linear ft',1.2,0.8,0.08]],
  'Lawn care':[['Mow and edge','1,000 sq ft',9,8,0.6],['Hedge trimming','hour',55,60,3],['Leaf cleanup','1,000 sq ft',18,20,1],['Mulch installed','cubic yard',95,45,38]],
  'House cleaning':[['Standard clean','room',28,25,2],['Deep clean','room',55,55,4],['Bathroom','bathroom',40,35,3],['Inside fridge or oven','appliance',35,30,3]]};
const preset=name=>(PRESETS[name]||[]).map(([n,unit,price,minutes,supplies])=>({name:n,unit,price:String(price),minutes:String(minutes),supplies:String(supplies),qty:''}));
const n=(v,max)=>{const x=C.num(v);return x>0?Math.min(x,max||1e7):0};
const cents=x=>Math.round(x*100+1e-7)/100;
function quote(services,s){
  const lines=services.map(v=>({name:v.name||'Service',unit:v.unit||'each',qty:n(v.qty),price:n(v.price),minutes:n(v.minutes),supplies:n(v.supplies)}))
    .filter(l=>l.qty>0).map(l=>({...l,total:cents(l.qty*l.price)}));
  const services_=cents(lines.reduce((a,l)=>a+l.total,0));
  const miles=n(s.miles),travel=lines.length?cents(miles*n(s.mileRate)):0;
  const discount=cents(services_*n(s.discount,100)/100);
  const before=cents(services_-discount+travel),minimum=n(s.minimum);
  const topUp=lines.length&&before<minimum?cents(minimum-before):0;
  const subtotal=cents(before+topUp),tax=cents(subtotal*n(s.tax,100)/100),total=cents(subtotal+tax);
  const deposit=cents(total*n(s.deposit,100)/100);
  /* Owner's view: time on the job plus driving, and what is left after supplies and vehicle cost. */
  const minutes=lines.reduce((a,l)=>a+l.qty*l.minutes,0)+(lines.length?n(s.driveMinutes):0);
  const supplies=cents(lines.reduce((a,l)=>a+l.qty*l.supplies,0)),vehicle=lines.length?cents(miles*n(s.vehicleCost)):0;
  const earnings=cents(subtotal-supplies-vehicle),hourly=minutes?cents(earnings/(minutes/60)):0;
  const target=n(s.target),short=target&&minutes&&hourly<target?cents(target*minutes/60-earnings):0;
  return{lines,services:services_,discount,travel,topUp,subtotal,tax,total,deposit,balance:cents(total-deposit),hours:minutes/60,supplies,vehicle,earnings,hourly,short};
}
const R={quote,preset,PRESETS,MAX_SERVICES};
if(typeof module!=='undefined')module.exports=R;else root.Quote=R;
})(this);
