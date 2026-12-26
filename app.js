const KEY='service-quote-v1',APP='service-quote-project';
const JOB={customer:'',address:'',miles:'',driveMinutes:'',discount:''};
const BIZ={business:'',contact:'',mileRate:'0.75',vehicleCost:'0.35',minimum:'75',tax:'0',deposit:'0',target:'30',days:'30'};
const ALL={...JOB,...BIZ},KEYS=['name','unit','price','minutes','supplies','qty'];
let services=Quote.preset('Auto detailing');
const state=()=>Object.fromEntries([['app',APP],['services',services],...Object.keys(ALL).map(k=>[k,$(k).value])]);
function fill(d){
  if(d&&Array.isArray(d.services))services=d.services.slice(0,Quote.MAX_SERVICES).map(v=>Object.fromEntries(KEYS.map(k=>[k,str(v&&v[k],k==='name'?80:20)])));
  else services=Quote.preset('Auto detailing');
  for(const k in ALL)$(k).value=d&&typeof d[k]==='string'?d[k].slice(0,120):ALL[k];
  renderCatalog();renderJob();compute();
}
function compute(){store.set(KEY,state());render()}
function renderCatalog(){
  $('catRows').replaceChildren(...(services.length?services.map((v,i)=>el('tr',null,...KEYS.slice(0,5).map((k,j)=>el('td',{class:j>1?'n':null},el('input',{value:v[k],'aria-label':k,maxlength:j?20:80,inputmode:j>1?'decimal':null,oninput:e=>{v[k]=e.target.value;renderJob();compute()}}))),
    el('td',null,el('button',{class:'x','aria-label':`Remove ${v.name||'service'}`,onclick:()=>{if(!confirm(`Remove ${v.name||'this service'}?`))return;services.splice(i,1);renderCatalog();renderJob();compute()}},'×')))):[emptyRow(6,'No services yet. Add one or load a starter list.')]));
}
function renderJob(){
  $('jobRows').replaceChildren(...(services.length?services.map(v=>el('tr',null,el('td',null,v.name||'Unnamed service'),el('td',{class:'n'},`${money(Common.num(v.price)||0)} per ${v.unit||'each'}`),el('td',null,el('input',{value:v.qty,inputmode:'decimal','aria-label':`How many, ${v.name}`,oninput:e=>{v.qty=e.target.value;compute()}})))):[emptyRow(3,'Add your services on the Services and settings tab.')]));
}
function render(){
  const s=state(),q=Quote.quote(services,s),row=(k,v,cls)=>el('tr',{class:cls||null},el('td',null,k),el('td',{class:'n'},v));
  $('printBtn').disabled=!q.lines.length;
  $('qTitle').textContent=s.business?`Quote from ${s.business}`:'Quote';
  const days=Math.min(Math.max(Math.round(Common.num(s.days)||0),0),365),date=new Date(),until=new Date(Date.now()+days*864e5);
  $('quoteBody').replaceChildren(...(q.lines.length?[
    el('p',{class:'sub',style:'margin:0 0 10px'},[s.contact,date.toLocaleDateString('en-US'),s.customer&&`For ${s.customer}`,s.address].filter(Boolean).join(' | ')),
    el('table',null,el('tbody',null,...q.lines.map(l=>row(el('div',null,l.name,el('div',{class:'sub'},`${fmt(l.qty)} ${l.unit} at ${money(l.price)}`)),money(l.total))),
      q.discount?row('Discount','-'+money(q.discount)):null,q.travel?row('Travel',money(q.travel)):null,q.topUp?row('Minimum job charge',money(q.topUp)):null,
      q.tax?row('Tax',money(q.tax)):null,row(el('span',{class:'total'},'Total'),el('span',{class:'total'},money(q.total))),
      q.deposit?row('Deposit to book',money(q.deposit)):null,q.deposit?row('Due when done',money(q.balance)):null)),
    days?el('p',{class:'sub'},`This quote is good until ${until.toLocaleDateString('en-US')}.`):null
  ].filter(Boolean):[el('div',{class:'empty'},'Enter how many of each service to build the quote.')]));
  $('payStat').className='status '+(!q.lines.length||!q.hours?'':q.short?'bad':'ok');
  $('payStat').textContent=!q.lines.length?'':!q.hours?'Add minutes':q.short?'Under your target':'Meets your target';
  $('ownerBody').replaceChildren(q.lines.length?el('table',null,el('tbody',null,row('Time, with driving',fmt(q.hours)+' hours'),row('Supplies',money(q.supplies)),row('Vehicle cost',money(q.vehicle)),row('You keep, before income tax',money(q.earnings)),row('Per hour',q.hours?money(q.hourly):'-'),q.short?row('Raise the price by at least',money(q.short)):null)):el('div',{class:'empty'},'Your pay per hour shows here.'));
}
const showTab=tabs();
$('presetPick').replaceChildren(...Object.keys(Quote.PRESETS).map(k=>el('option',{value:k},k)));
for(const k in ALL)$(k).oninput=compute;
project(APP,state,fill);
$('presetBtn').onclick=()=>{if(services.length&&!confirm('Replace your service list with the starter list?'))return;services=Quote.preset($('presetPick').value);renderCatalog();renderJob();compute();toast('Starter list loaded. Set your own prices.')};
$('addBtn').onclick=()=>{if(services.length>=Quote.MAX_SERVICES)return toast(`The limit is ${Quote.MAX_SERVICES} services.`);services.push({name:'',unit:'each',price:'',minutes:'',supplies:'',qty:''});renderCatalog();renderJob();compute();$('catRows').lastElementChild.querySelector('input').focus()};
$('clearJob').onclick=()=>{for(const k in JOB)$(k).value='';services.forEach(v=>v.qty='');renderJob();compute()};
$('printBtn').onclick=()=>window.print();
$('newBtn').onclick=()=>{if(confirm('Clear your business details, services and job from this browser?'))fill(null)};
fill(store.get(KEY));
