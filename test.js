const assert=require('assert'),Q=require('./logic.js');
const svc=[{name:'A',price:'50',minutes:'30',supplies:'5',qty:'2'},{name:'B',price:'10',qty:''}];
let q=Q.quote(svc,{miles:'10',mileRate:'1',vehicleCost:'0.5',driveMinutes:'30',discount:'10',tax:'8',taxTravel:'yes',deposit:'25',target:'40'});
assert.strictEqual(q.lines.length,1);assert.strictEqual(q.services,100);assert.strictEqual(q.discount,10);assert.strictEqual(q.travel,10);
assert.strictEqual(q.subtotal,100);assert.strictEqual(q.tax,8);assert.strictEqual(q.total,108);assert.strictEqual(q.deposit,27);assert.strictEqual(q.balance,81);
assert.strictEqual(q.hours,1.5);assert.strictEqual(q.earnings,85);assert.strictEqual(q.hourly,56.67);assert.strictEqual(q.short,0);
q=Q.quote(svc,{minimum:'150',target:'200'});assert.strictEqual(q.topUp,50);assert.strictEqual(q.total,150);assert.strictEqual(q.short,60);
q=Q.quote([],{minimum:'99',miles:'5',mileRate:'2'});assert.strictEqual(q.total,0);
q=Q.quote([{price:'-5',qty:'abc'}],{discount:'500'});assert.strictEqual(q.total,0);
assert.strictEqual(Q.quote(svc,{discount:'500'}).total,0);
for(const k in Q.PRESETS){const s=Q.preset(k).map(x=>({...x,qty:'1'}));assert(Q.quote(s,{}).total>0)}
const tx=[{name:'A',price:'100',qty:'1'},{name:'B',price:'100',qty:'1',taxable:'no'}];
assert.strictEqual(Q.quote(tx,{tax:'10'}).tax,10);assert.strictEqual(Q.quote(tx,{tax:'10',discount:'50'}).tax,5);
assert.strictEqual(Q.quote([tx[1]],{tax:'10',miles:'5',mileRate:'1'}).tax,0);
assert(Q.asText(Q.quote(tx,{}),{business:'X'}).includes('Total: $200.00'));


// Regression coverage added during the release review.
const Common=require('./common.js');
let regressionCases=0;
function regression(name,fn){try{fn();regressionCases++}catch(e){e.message=name+': '+e.message;throw e}}
const aliases={name:['name','description'],qty:['qty','quantity'],price:['price','unitprice']};
regression('quoted delimiters, escaped quotes, BOM, CRLF and blank rows',()=>{
  assert.deepStrictEqual(Common.parseCSV('\uFEFF\r\nname,qty\r\n"Tape, 2"" wide",2\r\n\r\n'),[['name','qty'],['Tape, 2" wide','2']]);
});
regression('semicolon and quoted commas',()=>assert.deepStrictEqual(Common.parseCSV('name;price\r\n"Box, large";"$1,234.50"'),[['name','price'],['Box, large','$1,234.50']]));
regression('tabs inside quotes do not affect delimiter detection',()=>assert.deepStrictEqual(Common.parseCSV('"na\tme",qty\nX,2'),[['na\tme','qty'],['X','2']]));
regression('tab-separated files',()=>assert.strictEqual(Common.records('name\tqty\r\nBox\t3',aliases).records[0].qty,'3'));
regression('multiline fields retain physical row numbers',()=>assert.strictEqual(Common.records('name,qty\r\n"two\r\nlines",2\r\n\r\nX,3',aliases).records[1].line,5));
regression('duplicate headers fail instead of overwriting',()=>assert.match(Common.records('name,qty,quantity\nA,1,9',aliases).error,/column 3.*duplicate/));
regression('duplicate unknown and blank headers are diagnosed',()=>{assert.match(Common.records('name,extra,EXTRA\nA,1,2',aliases).error,/duplicate/);assert.match(Common.records('name,,qty\nA,x,1',aliases).error,/blank header/)});
regression('wrong row widths and malformed quotes are diagnosed',()=>{
  assert.match(Common.records('name,qty\nA,1,2',aliases).error,/Row 2, column 3/);
  assert.match(Common.records('name,qty\nA',aliases).error,/Row 2, column 2/);
  assert.match(Common.records('name,qty\n"A,1',aliases).error,/closing quote/);
  assert.match(Common.records('name,qty\n"A"x,1',aliases).error,/closing quote/);
});
regression('blank input and header-only input',()=>{assert.strictEqual(Common.parseCSV('').length,0);assert(Common.records('name,qty',aliases).error)});
regression('currency symbols and grouped thousands',()=>{
  assert.strictEqual(Common.num('$1,234,567.89'),1234567.89);assert.strictEqual(Common.num('1 234.50'),1234.5);assert.strictEqual(Common.num('£2.50'),2.5);assert.strictEqual(Common.num('1\u00a0234.50'),1234.5);
});
regression('accounting negatives',()=>{assert.strictEqual(Common.num('($1,234.50)'),-1234.5);assert.strictEqual(Common.num('(2.005)'),-2.005)});
regression('blank and invalid numeric formats stay distinct from zero',()=>{
  assert.strictEqual(Common.num(''),null);assert.strictEqual(Common.num('0'),0);
  for(const x of ['1,00','1,2345','1,23,456','1.234,50','0x10','1e8','Infinity','(-1)'])assert(Number.isNaN(Common.num(x)),x);
  assert(Common.issue('','qty',0,100,true));
});
regression('decimal money rounding is symmetric',()=>{
  assert.strictEqual(Common.round(1.005),1.01);assert.strictEqual(Common.round(-1.005),-1.01);assert.strictEqual(Common.round(2.675),2.68);
  assert.strictEqual(Common.moneyProduct(1.005,1),1.01);assert.strictEqual(Common.moneyProduct(-1,.005),-.01);assert.strictEqual(Common.moneyProduct(.1,.05),.01);assert.strictEqual(Common.round(Infinity),Infinity);
});
regression('spreadsheet formulas with leading spaces are neutralized',()=>{
  for(const x of ['=1+1','  =HYPERLINK("x")','\t@SUM(1)',' +cmd'])assert(Common.csvCell(x).startsWith("'")||Common.csvCell(x).startsWith('"\''));
  assert.strictEqual(Common.csvCell(-2.5),'-2.5');assert(Common.toCSV([['a','b']]).endsWith('\r\n'));
});
regression('oversized text fails explicitly',()=>assert.match(Common.records('x'.repeat(Common.MAX_TEXT+1),aliases).error,/5 MiB/));
regression('malformed imports do not pollute object prototypes',()=>{
  const x=Common.records('__proto__,name,qty\nattack,A,1',aliases);assert.strictEqual(x.records[0].name,'A');assert.strictEqual({}.attack,undefined);
});
regression('keyboard tabs, panel labels and safe text rendering',()=>{
  const vm=require('vm'),nodes={};
  class Element{
    constructor(){this.attrs={};this.children=[];this.dataset={}}
    setAttribute(k,v){this.attrs[k]=String(v)}
    append(...kids){this.children.push(...kids)}
    focus(){doc.activeElement=this}
    set innerHTML(v){throw new Error('HTML injection sink used')}
  }
  const buttons=[new Element(),new Element()];buttons.forEach((b,i)=>{b.dataset.tab='p'+i;nodes['p'+i]=new Element()});
  const doc={activeElement:null,getElementById:id=>nodes[id],querySelectorAll:q=>q==='[role=tab]'?buttons:[],createElement:()=>new Element()};
  const context={document:doc,console,setTimeout,clearTimeout};vm.createContext(context);vm.runInContext(require('fs').readFileSync(require('path').join(__dirname,'ui.js'),'utf8'),context);
  const show=context.tabs();assert.strictEqual(buttons[0].attrs['aria-controls'],'p0');assert.strictEqual(nodes.p0.attrs['aria-labelledby'],'sectionTab0');
  let prevented=false;buttons[0].onkeydown({key:'ArrowRight',preventDefault(){prevented=true}});assert(prevented);assert.strictEqual(doc.activeElement,buttons[1]);assert(nodes.p0.hidden);
  buttons[1].onkeydown({key:'Home',preventDefault(){}});assert.strictEqual(doc.activeElement,buttons[0]);
  buttons[0].onkeydown({key:'End',preventDefault(){}});assert.strictEqual(doc.activeElement,buttons[1]);
  show('p0');assert.strictEqual(doc.activeElement,buttons[0]);
  const malicious='<img src=x onerror="throw 1">';assert.strictEqual(context.el('div',null,malicious).children[0],malicious);
});

regression('invalid and out-of-range inputs produce errors without clamping',()=>{
  for(const settings of [{discount:'101'},{deposit:'-1'},{tax:'abc'},{miles:'-2'}]){const z=Q.quote(svc,settings);assert(z.errors.length);assert.strictEqual(z.lines.length,0)}
  assert(Q.quote([{qty:'1',price:''}],{}).errors.some(e=>e.includes('price')));assert(Q.quote([{qty:'-1',price:'1'}],{}).errors.some(e=>e.includes('qty')));
});
regression('large quantity is used instead of silently capped',()=>assert.strictEqual(Q.quote([{qty:'10000001',price:'1'}],{}).total,10000001));
regression('unsafe money totals are rejected',()=>assert(Q.quote([{qty:'1000000000',price:'1000000000'}],{}).errors.some(e=>e.includes('1 trillion'))));
regression('line rounding uses exact decimal multiplication',()=>assert.strictEqual(Q.quote([{qty:'1',price:'1.005'}],{}).total,1.01));
regression('tax checkbox supports false and no',()=>{
  assert.strictEqual(Q.quote([{qty:'1',price:'100',taxable:false}],{tax:'10'}).tax,0);assert.strictEqual(Q.quote(tx,{tax:'10',discount:'50'}).tax,5);
});
regression('tax on travel and minimum adjustment is explicit',()=>{
  const a=[{qty:'1',price:'100',taxable:'no'}],s={tax:'10',miles:'10',mileRate:'1',minimum:'150'};assert.strictEqual(Q.quote(a,s).tax,0);assert.strictEqual(Q.quote(a,{...s,taxTravel:'yes'}).tax,1);assert.strictEqual(Q.quote(a,{...s,taxMinimum:'yes'}).tax,4);assert.strictEqual(Q.quote(a,{...s,taxTravel:'yes',taxMinimum:'yes'}).tax,5);
});
regression('rounded discount is allocated consistently across tax choices',()=>{
  const z=Q.quote([{qty:'1',price:'.01'},{qty:'1',price:'.01',taxable:'no'}],{discount:'50',tax:'100'});assert.strictEqual(z.discount,.01);assert.strictEqual(z.total,.01);
});
regression('missing service time cannot imply complete hourly earnings',()=>{
  assert.strictEqual(Q.quote([{qty:'1',price:'10',minutes:''},{qty:'1',price:'10',minutes:'60'}],{}).timeComplete,false);
});
regression('copy text includes address, balance, validity and precise rates',()=>{
  const s={address:'Example job site',days:'30',deposit:'25'},z=Q.quote([{name:'Work',qty:'100',price:'.0125',minutes:'1'}],s),t=Q.asText(z,s,new Date(2026,0,1));
  assert(t.includes('Example job site'));assert(t.includes('Due when done: $0.94'));assert(t.includes('1/31/2026'));assert(t.includes('$0.0125'));assert(!t.includes('Supplies'));assert(!t.includes('earnings'));
});
regression('quote dates use calendar days and reject fractional days',()=>{assert(Q.quote([],{days:'1.5'}).errors.length);assert.strictEqual(Q.dates({days:'0'},new Date(2026,0,1)).until,'')});
regression('service CSV import handles semicolons, thousands and tax flags',()=>{
  const z=Q.readServices('name;unit;price;minutes;supplies;qty;taxable\r\n"Service, one";each;"$1,000.50";30;1;2;no');assert.strictEqual(z.services[0].taxable,'no');assert.strictEqual(Q.quote(z.services,{}).total,2001);assert.strictEqual(z.errors.length,0);
});
regression('service CSV import is atomic and identifies physical row and column',()=>{
  const z=Q.readServices('name,price,taxable\nA,1,yes\n\nB,x,maybe');assert.strictEqual(z.services.length,0);assert.match(z.errors[0],/Row 4.*price.*taxable/);
});
regression('more than 100 services are retained',()=>{
  const a=Array.from({length:101},(_,i)=>({name:'Service '+i,price:'1',qty:'1'}));assert.strictEqual(Q.quote(a,{}).lines.length,101);
});
regression('empty job never charges travel, minimum, tax or deposit',()=>assert.strictEqual(Q.quote([],{minimum:'100',miles:'10',mileRate:'2',tax:'10',deposit:'50',taxTravel:'yes',taxMinimum:'yes'}).total,0));



regression('saved projects reject wrong field types and preserve long data',()=>{
  const vm=require('vm'),ctx={document:{querySelectorAll:()=>[]}};vm.createContext(ctx);vm.runInContext(require('fs').readFileSync(require('path').join(__dirname,'ui.js'),'utf8'),ctx);
  const expected={app:'test',po:'',services:[]};assert(ctx.validProject({app:'test',po:'x'.repeat(500001),services:[{price:'1',taxable:false}]},expected));
  assert(!ctx.validProject({app:'test',po:1,services:[]},expected));assert(!ctx.validProject({app:'test',po:'',services:[null]},expected));assert(!ctx.validProject({app:'other',po:'',services:[]},expected));
  assert.strictEqual(vm.runInContext('str('+JSON.stringify('x'.repeat(500001))+')',ctx).length,500001);
});
regression('money differences preserve half cents after subtraction and division',()=>{
  assert.strictEqual(Common.moneyDelta([1.01],1,[1.015],1,1),.01);assert.strictEqual(Common.moneyDelta([1.015],1,[1.01],1,1),-.01);assert.strictEqual(Common.moneyDelta([10.1],10,[10.15],10,1),.01);
});
regression('numeric underflow is not accepted as zero',()=>assert(Number.isNaN(Common.num('0.'+'0'.repeat(400)+'1'))));
regression('table pagination retains all rows for printing',()=>{
  const vm=require('vm'),node={closest:()=>null},ctx={document:{querySelectorAll:()=>[],getElementById:()=>node}};vm.createContext(ctx);vm.runInContext(require('fs').readFileSync(require('path').join(__dirname,'ui.js'),'utf8'),ctx);
  const rows=Array.from({length:201},(_,i)=>i);assert.strictEqual(ctx.pageRows('rows',rows,()=>{}).length,100);ctx.lastTablePage('rows',201);assert.strictEqual(ctx.pageRows('rows',rows,()=>{})[0],200);
  vm.runInContext('printAllRows=true',ctx);assert.strictEqual(ctx.pageRows('rows',rows,()=>{}).length,201);
});
async function clipboardChecks(){
  const vm=require('vm'),nodes={},body={children:[],append(n){this.children.push(n)}};
  class Node{
    constructor(tag){this.tag=tag;this.attrs={};this.children=[]}
    setAttribute(k,v){this.attrs[k]=v;if(k==='id')nodes[v]=this}
    append(...kids){this.children.push(...kids);if(this.tag==='textarea')this.value=kids.join('')}
    focus(){doc.activeElement=this}select(){this.selected=true}showModal(){this.open=true}close(){this.open=false}remove(){body.children=body.children.filter(n=>n!==this)}addEventListener(k,fn){(this.events??={})[k]=fn}
  }
  const doc={activeElement:null,querySelectorAll:()=>[],getElementById:id=>nodes[id],createElement:tag=>new Node(tag),body,execCommand:()=>false};nodes.toast=new Node('div');
  const ctx={document:doc,navigator:{clipboard:{writeText:()=>Promise.reject(Error('blocked'))}},setTimeout:()=>0,clearTimeout(){}};vm.createContext(ctx);vm.runInContext(require('fs').readFileSync(require('path').join(__dirname,'ui.js'),'utf8'),ctx);
  const target=new Node('button');await ctx.copyText('Quote\nTotal: $10.00',target);assert.strictEqual(body.children.length,1);const dialog=body.children[0],area=dialog.children.find(n=>n.tag==='textarea');assert(dialog.open);assert(area.selected);assert(area.value.includes('Total: $10.00'));dialog.children.find(n=>n.tag==='button').events.click();assert.strictEqual(doc.activeElement,target);
  body.children=[];ctx.navigator.clipboard=undefined;await ctx.copyText('No API');assert.strictEqual(body.children.length,1);
  body.children=[];ctx.navigator.clipboard={writeText:()=>Promise.resolve()};await ctx.copyText('Copy succeeds');assert.strictEqual(body.children.length,0);
  regressionCases++;
}


regression('storage failure is visible and does not repeatedly add banners',()=>{
  const vm=require('vm'),nodes={},main={children:[],prepend(n){this.children.unshift(n)}};
  class Node{constructor(){this.children=[]}setAttribute(k,v){if(k==='id')nodes[v]=this}append(...kids){this.children.push(...kids)}}
  const ctx={document:{querySelectorAll:()=>[],querySelector:()=>main,getElementById:id=>nodes[id],createElement:()=>new Node()},localStorage:{getItem(){throw Error('blocked')},setItem(){throw Error('full')}}};
  vm.createContext(ctx);vm.runInContext(require('fs').readFileSync(require('path').join(__dirname,'ui.js'),'utf8'),ctx);vm.runInContext("store.get('x');store.set('x',{});store.set('x',{})",ctx);
  assert.strictEqual(main.children.length,1);assert(main.children[0].children[0].includes('Save project'));
});
regression('file-size and read failures have clear messages',()=>{
  const vm=require('vm'),toastNode={},ctx={document:{querySelectorAll:()=>[],getElementById:()=>toastNode},Common,setTimeout:()=>0,clearTimeout(){}};let read=false;
  ctx.FileReader=class{readAsText(){read=true;this.onerror()}};
  vm.createContext(ctx);vm.runInContext(require('fs').readFileSync(require('path').join(__dirname,'ui.js'),'utf8'),ctx);
  const input={files:[{size:Common.MAX_TEXT+1}],value:'file'};ctx.readFile(input,()=>assert.fail());assert(!read);assert.strictEqual(input.value,'');assert(toastNode.textContent.includes('5 MiB'));
  ctx.readFile({files:[{size:1}],value:'file'},()=>assert.fail());assert(read);assert(toastNode.textContent.includes('could not be read'));
});

regression('finite numeric values remain valid independently of text notation',()=>{assert.strictEqual(Common.num(.0000001),.0000001);assert(Number.isNaN(Common.num(Infinity)))});
clipboardChecks().then(()=>console.log('all tests passed ('+regressionCases+' regression cases plus original cases)'),e=>{console.error(e);process.exitCode=1});
