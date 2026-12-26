const KEY='service-quote-v1',APP='service-quote-project';
const JOB={customer:'',address:'',miles:'',driveMinutes:'',discount:''};
const BIZ={business:'',contact:'',mileRate:'0.75',vehicleCost:'0.35',minimum:'75',tax:'0',deposit:'0',target:'30',days:'30',taxTravel:'no',taxMinimum:'no'};
const ALL={...JOB,...BIZ},KEYS=['name','unit','price','minutes','supplies','qty','taxable'];
let services=Quote.preset('Auto detailing');
const state=()=>Object.fromEntries([['app',APP],['services',services],...Object.keys(ALL).map(k=>[k,['taxTravel','taxMinimum'].includes(k)?($(k).checked?'yes':'no'):$(k).value])]);
function fill(d){
  if(d&&Array.isArray(d.services))services=d.services.map(v=>Object.fromEntries(KEYS.map(k=>[k,k==='taxable'&&v&&v[k]===false?'no':str(v&&v[k])])));
  else services=Quote.preset('Auto detailing');
  for(const k in ALL)$(k).value=d&&typeof d[k]==='string'?d[k]:ALL[k];
  ['taxTravel','taxMinimum'].forEach(k=>$(k).checked=$(k).value==='yes');
  renderCatalog();renderJob();compute();
}
function compute(){store.set(KEY,state());render()}
function renderCatalog(){
  replaceContent('catRows',(services.length?pageRows('catRows',services,renderCatalog).map((v,j)=>{const i=tablePages.get('catRows').page*100+j;return el('tr',null,...KEYS.slice(0,5).map((k,j)=>el('td',{class:j>1?'n':null},el('input',{value:v[k],'aria-label':(v.name||'Service '+(i+1))+', '+k,inputmode:j>1?'decimal':null,oninput:e=>{v[k]=e.target.value;renderJob();compute()}}))),
    el('td',null,el('input',{type:'checkbox',checked:v.taxable!=='no','aria-label':`Charge tax on ${v.name||'service'}`,style:'width:18px;height:18px',onchange:e=>{v.taxable=e.target.checked?'':'no';compute()}})),
    el('td',null,el('button',{class:'x','aria-label':`Remove ${v.name||'service'}`,onclick:()=>{if(!confirm(`Remove ${v.name||'this service'}?`))return;services.splice(i,1);renderCatalog();renderJob();compute();const next=$('catRows').children[Math.min(i%100,$('catRows').children.length-1)]?.querySelector('input');(next||$('addBtn')).focus()}},'×')))}):[emptyRow(7,'No services yet. Add one or load a starter list.')]));
}
function renderJob(){
  replaceContent('jobRows',(services.length?pageRows('jobRows',services,renderJob).map(v=>el('tr',null,el('td',null,v.name||'Unnamed service'),el('td',{class:'n'},`${Number.isFinite(Common.num(v.price))?Quote.rateText(Common.num(v.price)):'Set price'} per ${v.unit||'each'}`),el('td',null,el('input',{value:v.qty,inputmode:'decimal','aria-label':`How many, ${v.name}`,oninput:e=>{v.qty=e.target.value;compute()}})))):[emptyRow(3,'Add your services on the Services and settings tab.')]));
}
function render(){
  const s=state(),q=Quote.quote(services,s),row=(k,v,cls)=>el('tr',{class:cls||null},el('td',null,k),el('td',{class:'n'},v));
  showErrors('problems',q.errors);
  $('printBtn').disabled=$('copyBtn').disabled=!q.lines.length;
  $('qTitle').textContent=s.business?`Quote from ${s.business}`:'Quote';
  const dates=Quote.dates(s);
  replaceContent('quoteBody',(q.lines.length?[
    el('p',{class:'sub',style:'margin:0 0 10px'},[s.contact,dates.today,s.customer&&`For ${s.customer}`,s.address].filter(Boolean).join(' | ')),
    el('table',null,appendChildren(el('tbody',null),[...q.lines.map(l=>row(el('div',null,l.name,el('div',{class:'sub'},`${fmt(l.qty)} ${l.unit} at ${Quote.rateText(l.price)}`)),money(l.total))),
      q.discount?row('Discount','-'+money(q.discount)):null,q.travel?row('Travel',money(q.travel)):null,q.topUp?row('Minimum job adjustment',money(q.topUp)):null,
      q.tax?row('Tax',money(q.tax)):null,row(el('span',{class:'total'},'Total'),el('span',{class:'total'},money(q.total))),
      q.deposit?row('Deposit to book',money(q.deposit)):null,q.deposit?row('Due when done',money(q.balance)):null])),
    dates.until?el('p',{class:'sub'},`This quote is good until ${dates.until}.`):null
  ].filter(Boolean):[el('div',{class:'empty'},q.errors.length?'Fix the listed entries to build the quote.':'Enter how many of each service to build the quote.')]));
  $('payStat').className='status '+(!q.lines.length||!q.hours||!q.timeComplete||!(Common.num(s.target)>0)?'':q.short?'bad':'ok');
  $('payStat').textContent=!q.lines.length?'':!q.hours||!q.timeComplete?'Add minutes':!(Common.num(s.target)>0)?'No pay target set':q.short?'Under your target':'Meets your target';
  $('ownerBody').replaceChildren(q.lines.length?el('table',null,el('tbody',null,row('Time, with driving',q.timeComplete?fmt(q.hours)+' hours':'Add minutes for every service'),row('Supplies',money(q.supplies)),row('Vehicle cost',money(q.vehicle)),row('After supplies and vehicle costs',money(q.earnings)),row('Per hour',q.hours&&q.timeComplete?money(q.hourly):'-'),q.short?row('Additional earnings needed to meet target',money(q.short)):null)):el('div',{class:'empty'},'Your pay per hour shows here.'));
}
const showTab=tabs();
$('presetPick').replaceChildren(...Object.keys(Quote.PRESETS).map(k=>el('option',{value:k},k)));
for(const k in ALL)$(k).oninput=compute;
project(APP,state,fill);
$('presetBtn').onclick=()=>{if(services.length&&!confirm('Replace your service list with the starter list?'))return;services=Quote.preset($('presetPick').value);renderCatalog();renderJob();compute();toast('Starter list loaded. Set your own prices.')};
$('addBtn').onclick=()=>{services.push({name:'',unit:'each',price:'',minutes:'',supplies:'',qty:''});lastTablePage('catRows',services.length);renderCatalog();renderJob();compute();$('catRows').lastElementChild.querySelector('input').focus()};
$('clearJob').onclick=()=>{for(const k in JOB)$(k).value='';services.forEach(v=>v.qty='');renderJob();compute()};
$('copyBtn').onclick=()=>copyText(Quote.asText(Quote.quote(services,state()),state()),$('copyBtn'));
['taxTravel','taxMinimum'].forEach(k=>$(k).onchange=compute);
$('sampleBtn').onclick=()=>{if((services.some(v=>v.qty)||$('customer').value||$('business').value)&&!confirm('Replace this job and settings with placeholders?'))return;fill({...BIZ,...JOB,services:Quote.preset('Auto detailing').map((v,i)=>({...v,qty:i===0?'1':''}))});showTab('quoteTab');toast('Sample job loaded. Prices, time and costs are placeholders.')};
$('serviceTemplate').onclick=()=>download('services-template.csv','name,unit,price,minutes,supplies,qty,taxable\nExample service,each,50,30,5,1,yes\n');
$('serviceFileBtn').onclick=()=>$('serviceFile').click();
$('serviceFile').onchange=e=>readFile(e.target,t=>{$('servicesText').value=t});
$('importServices').onclick=()=>{const r=Quote.readServices($('servicesText').value);showErrors('importProblems',r.errors);if(r.errors.length)return;if(services.length&&!confirm('Replace your service list with these CSV rows?'))return;services=r.services;renderCatalog();renderJob();compute();toast('Services imported. Review prices and tax choices.')};
$('printBtn').onclick=()=>window.print();
$('newBtn').onclick=()=>{if(confirm('Clear your business details, services and job from this browser?'))fill(null)};
fill(store.get(KEY));

window.addEventListener('beforeprint',()=>{printAllRows=true;render()});
window.addEventListener('afterprint',()=>{printAllRows=false;render()});
