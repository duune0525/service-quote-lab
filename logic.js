(function(root){
const C=typeof module!=='undefined'?require('./common.js'):root.Common;

/* [name, unit, price, minutes per unit, supplies cost per unit]. Placeholder numbers: each owner sets their own. */
const PRESETS={
  'Auto detailing':[['Exterior wash and wax','vehicle',70,75,8],['Interior detail','vehicle',110,120,12],['Engine bay clean','vehicle',45,30,5],['Headlight restoration','pair',60,40,9],['Pet hair removal','vehicle',40,45,3]],
  'Pressure washing':[['House siding','sq ft',0.18,0.09,0.012],['Driveway or patio','sq ft',0.20,0.08,0.015],['Deck or fence','sq ft',0.60,0.4,0.05],['Gutter face cleaning','linear ft',1.2,0.8,0.08]],
  'Lawn care':[['Mow and edge','1,000 sq ft',9,8,0.6],['Hedge trimming','hour',55,60,3],['Leaf cleanup','1,000 sq ft',18,20,1],['Mulch installed','cubic yard',95,45,38]],
  'House cleaning':[['Standard clean','room',28,25,2],['Deep clean','room',55,55,4],['Bathroom','bathroom',40,35,3],['Inside fridge or oven','appliance',35,30,3]]};
const preset=name=>(PRESETS[name]||[]).map(([n,unit,price,minutes,supplies])=>({name:n,unit,price:String(price),minutes:String(minutes),supplies:String(supplies),qty:''}));
const cents=C.round;
function quote(services,s={}){
  const errors=[],lines=[];
  const fields=['miles','mileRate','driveMinutes','vehicleCost','minimum','tax','discount','deposit','target','days'];
  for(const k of fields){const e=C.issue(s[k],'column '+k,0,['tax','discount','deposit'].includes(k)?100:k==='days'?36500:C.MAX_TOTAL);if(e)errors.push('Settings: '+e)}
  if(C.num(s.days)!==null&&!Number.isInteger(C.num(s.days)))errors.push('Settings, column days: enter a whole number of days.');
  const n=k=>C.num(s[k])??0;
  services.forEach((v,i)=>{
    const active=C.num(v.qty)>0,bad=[];
    for(const k of ['qty','price','minutes','supplies']){const e=C.issue(v[k],'column '+k,0,C.MAX_TOTAL,active&&k==='price');if(e)bad.push(e)}
    if(bad.length){errors.push('Services row '+(i+1)+' ('+(v.name||'unnamed service')+'): '+bad.join(' '));return}
    if(!active)return;
    const line={name:v.name||'Service',unit:v.unit||'each',qty:C.num(v.qty),price:C.num(v.price),minutes:C.num(v.minutes)??0,supplies:C.num(v.supplies)??0,taxable:v.taxable!=='no'&&v.taxable!==false};
    line.total=C.moneyProduct(line.qty,line.price);
    if(![line.total,line.qty*line.minutes,C.moneyProduct(line.qty,line.supplies)].every(C.safeAmount)){errors.push('Services row '+(i+1)+', column qty/price/minutes/supplies: the calculated total exceeds 1 trillion.');return}
    lines.push(line);
  });
  const empty=()=>({lines:[],services:0,discount:0,travel:0,topUp:0,subtotal:0,tax:0,total:0,deposit:0,balance:0,hours:0,supplies:0,vehicle:0,earnings:0,hourly:0,short:0,timeComplete:false,errors});
  if(errors.length)return empty();
  const services_=cents(lines.reduce((a,l)=>a+l.total,0)),travel=lines.length?C.moneyProduct(n('miles'),n('mileRate')):0;
  const discount=C.moneyProduct(services_,n('discount'),.01),before=cents(services_-discount+travel),topUp=lines.length?Math.max(0,cents(n('minimum')-before)):0,subtotal=cents(before+topUp);
  /* Allocate the rounded discount proportionally so taxable + exempt equals the subtotal. */
  const taxableServices=cents(lines.reduce((a,l)=>a+(l.taxable?l.total:0),0));
  const taxableDiscount=services_?C.round(discount*taxableServices/services_):0;
  const base=cents(taxableServices-taxableDiscount+(s.taxTravel==='yes'?travel:0)+(s.taxMinimum==='yes'?topUp:0));
  const tax=C.moneyProduct(base,n('tax'),.01),total=cents(subtotal+tax),deposit=C.moneyProduct(total,n('deposit'),.01);
  const minutes=lines.reduce((a,l)=>a+l.qty*l.minutes,0)+(lines.length?n('driveMinutes'):0),supplies=cents(lines.reduce((a,l)=>a+C.moneyProduct(l.qty,l.supplies),0)),vehicle=lines.length?C.moneyProduct(n('miles'),n('vehicleCost')):0;
  const earnings=cents(subtotal-supplies-vehicle),hourly=minutes?cents(earnings/(minutes/60)):0,timeComplete=lines.every(l=>l.minutes>0);
  const short=n('target')&&minutes&&timeComplete?Math.max(0,cents(n('target')*minutes/60-earnings)):0;
  if(![services_,travel,discount,topUp,subtotal,tax,total,deposit,minutes,supplies,vehicle,earnings,hourly,short].every(C.safeAmount)){errors.push('Calculated totals exceed 1 trillion. Reduce the quantities or split the job.');return empty()}
  return{lines,services:services_,discount,travel,topUp,subtotal,tax,total,deposit,balance:cents(total-deposit),hours:minutes/60,supplies,vehicle,earnings,hourly,short,timeComplete,errors};
}
const rateText=x=>'$'+x.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:20});
function dates(s,now=new Date()){
  const date=new Date(now),until=new Date(now),days=C.num(s.days)??0;
  until.setDate(until.getDate()+days);
  return{today:date.toLocaleDateString('en-US'),until:days?until.toLocaleDateString('en-US'):''};
}
function asText(q,s,now=new Date()){
  const m=x=>'$'+x.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),d=dates(s,now);
  return[s.business?'Quote from '+s.business:'Quote',d.today,s.customer?'For '+s.customer:'',s.address||'','',...q.lines.map(l=>l.name+': '+l.qty+' '+l.unit+' x '+rateText(l.price)+' = '+m(l.total)),q.discount?'Discount: -'+m(q.discount):'',q.travel?'Travel: '+m(q.travel):'',q.topUp?'Minimum job adjustment: '+m(q.topUp):'',q.tax?'Tax: '+m(q.tax):'','Total: '+m(q.total),q.deposit?'Deposit to book: '+m(q.deposit):'',q.deposit?'Due when done: '+m(q.balance):'',d.until?'This quote is good until '+d.until+'.':'',s.contact||''].filter((x,i)=>x||i===4).join('\n');
}
const ALIASES={name:['name','service','description'],unit:['unit'],price:['price','unitprice'],minutes:['minutes','minutesperunit'],supplies:['supplies','suppliescost'],qty:['qty','quantity'],taxable:['taxable','tax']};
function readServices(text){
  const r=C.records(text,ALIASES);if(r.error)return{services:[],errors:[r.error]};
  const missing=['name','price'].filter(k=>!r.keys.includes(k));if(missing.length)return{services:[],errors:['Missing column '+missing.join(', ')+'.']};
  const services=[],errors=[];
  for(const row of r.records){
    const bad=[];
    if(!row.name)bad.push('column name is required.');
    for(const k of ['price','minutes','supplies','qty']){const e=C.issue(row[k],'column '+k,0,C.MAX_TOTAL,k==='price');if(e)bad.push(e)}
    const t=String(row.taxable??'').toLowerCase();if(!['','yes','no','true','false','1','0'].includes(t))bad.push('column taxable must be yes or no.');
    if(bad.length){errors.push('Row '+row.line+': '+bad.join(' '));continue}
    services.push({name:row.name,unit:row.unit||'each',price:row.price,minutes:row.minutes||'',supplies:row.supplies||'',qty:row.qty||'',taxable:['no','false','0'].includes(t)?'no':''});
  }
  return{services:errors.length?[]:services,errors};
}
const R={asText,quote,preset,PRESETS,readServices,dates,rateText};
if(typeof module!=='undefined')module.exports=R;else root.Quote=R;
})(this);
