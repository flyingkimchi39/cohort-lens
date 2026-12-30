const M=require('./model.cjs'),assert=require('node:assert/strict')
const full=M.run(),young=M.run(false,true)
function counts(fit){
 const older=fit.scores[1].filter(r=>r.age>=65)
 assert.equal(older.length,185)
 return [.2,.3].flatMap(c=>[
 older.filter(r=>r.y===1&&r.p<c).length,
 older.filter(r=>r.y===0&&r.p>=c).length])
}
assert.deepEqual(counts(full),[5,72,12,55])
assert.deepEqual(counts(young),[1,94,26,44])
console.log('sample,n,miss20,false20,miss30,false30')
console.log('all',full.n,...counts(full))
console.log('under65',young.n,...counts(young))
const runs=[]
for(let seed=1;seed<=20;seed++){
 const u=M.rng(seed),a=M.train.slice()
 for(let i=a.length-1;i>0;i--){
  const j=Math.floor(u()*(i+1));[a[i],a[j]]=[a[j],a[i]]
 }
 const sample=a.slice(0,young.n).sort((a,b)=>a.id-b.id)
 const fit=M.run(false,false,sample)
 assert.equal(fit.n,young.n)
 const x=counts(fit);runs.push(x[2]);console.log(seed,fit.n,...x)
}
runs.sort((a,b)=>a-b)
console.log('30% matched sample misses: min, median, max',runs[0],(runs[9]+runs[10])/2,runs[19])
