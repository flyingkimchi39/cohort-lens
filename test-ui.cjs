const fs=require('fs'),vm=require('vm'),assert=require('assert/strict')
const html=fs.readFileSync('index.html','utf8')
const code=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1])
const el={},document={documentElement:{},addEventListener(){},getElementById:id=>el[id]??={dataset:{},focus(){},addEventListener(n,f){this[n]=f},querySelector(){}}}
const ctx={document,location:{search:'?lang=ko',hash:''},assert,console,history:{replaceState(){}},window:{addEventListener(){},scrollTo(){}},el,fs}
document.getElementById('ml-engine').textContent=code[2]
vm.runInNewContext(code.join('\n')+`
const fire=k=>el.lab.onclick({target:{dataset:{lab:k}}})

function check(fn,fp){
 const count=name=>el.lab.innerHTML.split('class="'+name+'"').length-1
 assert.equal(count('miss'),fn);assert.equal(count('falseAlert'),fp)
 assert.equal(count('safe'),185-fn-fp)
 fire('inspect');assert(el.lab.innerHTML.includes(fn+' <span>'));fire('guide')
}
check(12,55);fire('young');check(26,44);fire('low');check(1,94)
fire('all');check(5,72);fire('normal');check(12,55)
fire('low');fire('young');check(1,94);fire('restart');check(12,55)
fire('guide');fire('restart');fire('ml');fire('resetML')
assert(el.lab.innerHTML.includes('Who does the model miss?')); assert(!ko)
assert.equal(ML.metrics([{y:0,p:.4},{y:1,p:.4}],.3).auc,.5)
assert.equal(ML.metrics([{y:1,p:.8},{y:0,p:.2}],.5).auc,1)
assert.equal(ML.metrics([{y:1,p:.1},{y:0,p:.8}],.5).auc,0)
assert(!ML.auditSplit(ML.train,ML.test.concat(ML.train[0]),['age','outcome']).ok)
assert(!ML.auditSplit(ML.train,ML.test,['outcome']).ok)
assert(ML.auditSplit(ML.train,ML.test,['age']).ok)
let golden=[]
for(const d of [false,true])for(const e of [false,true]){
 const R=ML.run(d,e);assert(R.guard.ok);assert.equal(R.scores[0].length,600)
 R.models.forEach((model,i)=>{
 const s=R.scores[i],m=ML.metrics(s,.3)
 assert.equal(m.tp+m.fp+m.tn+m.fn,600)
 assert.equal(m.tp/(m.tp+m.fn),m.recall)
 assert.equal(m.tp/(m.tp+m.fp),m.precision)
 assert(Math.abs(2*m.precision*m.recall/(m.precision+m.recall)-m.f1)<1e-10)
 assert(s.every((r,j)=>Number.isFinite(r.p)&&r.p>=0&&r.p<=1&&r.id===2401+j))
 for(const q of [0,4,22,309]){
 const x=ML.explain(model,s[q].x,R.ref)
 assert(Math.abs(x.baseline+x.phi.reduce((a,b)=>a+b,0)-s[q].p)<1e-10)
 }
 const positives=s.filter(r=>r.y),negative=s.filter(r=>!r.y)
 const wins=positives.reduce((acc,p)=>acc+negative.reduce((tot,n)=>tot+(p.p>n.p?1:p.p===n.p?.5:0),0),0)
 assert(Math.abs(wins/positives.length/negative.length-m.auc)<1e-10)
 golden.push([R.n,i,m.auc,ML.groups(s,.3)[2].fn])
 })
}
console.log(golden)
el.lab.onchange({target:{id:'exclude65',checked:true}})
assert(el.lab.innerHTML.includes('26 <span>'))
fire('model0');fire('next');fire('challenge');assert(el.lab.innerHTML.includes('Blocked example'))
el.lang.onclick();el.lang.click();assert(el.lab.innerHTML.includes('놓치는'))
fire('audit');assert(el.lab.hidden);fire('ml');fire('resetML')
let files={};save=(name,data)=>{files[name]=data};fire('code');fire('report');assert.equal(JSON.parse(files['simulation.json']).thresholdAudit.length,4)
assert.equal(JSON.parse(files['simulation.json']).scenarios.length,4)
console.log('Passed English default, Korean, leakage, groups, thresholds, SHAP, AUC, F1 and export')
`,ctx)
