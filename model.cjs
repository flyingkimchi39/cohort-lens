// Standalone educational benchmark. All records simulated. No patient uploads.
const ML=(()=>{
function rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
const sigmoid=z=>1/(1+Math.exp(-z));
function simulate(){
 const u=rng(12177);
 return Array.from({length:3000},(_,i)=>{
  const age=20+Math.floor(u()*66),sex=u()<.5?'F':'M',visits=Math.floor(6*u()**2),stay=1+Math.floor(12*u()**2),marker=Math.round(100*u());
  // Invented mechanism, deliberately includes interaction and selective missingness.
  const z=-3.7+.025*(age-45)+.38*visits+.13*stay+.021*marker+1.4*(age>=65&&visits>=2)+.85*(marker>68&&stay>5);
  const y=Number(u()<sigmoid(z)),miss=u()<(.08+.28*(age>=65)+.12*(sex==='F'));
  return {id:i+1,age,sex,x:[age,visits,stay,miss?null:marker],y}
 })
}
function median(rows){
 const xs=rows.map(r=>r.x[3]).filter(x=>x!==null).sort((a,b)=>a-b);
 if(!xs.length)throw Error('Empty training marker');
 return (xs[Math.floor((xs.length-1)/2)]+xs[Math.floor(xs.length/2)])/2
}
const fill=(rows,m)=>rows.map(r=>({...r,x:r.x.map(v=>v??m)}));
function logistic(rows){
 const d=4,mu=[],sd=[],w=[0,0,0,0,0];
 for(let j=0;j<d;j++){
  mu[j]=rows.reduce((s,r)=>s+r.x[j],0)/rows.length;
  sd[j]=Math.sqrt(rows.reduce((s,r)=>s+(r.x[j]-mu[j])**2,0)/rows.length)||1
 }
 const norm=x=>[1,...x.map((v,j)=>(v-mu[j])/sd[j])],X=rows.map(r=>norm(r.x));
 const score=x=>sigmoid(w[0]+w[1]*x[1]+w[2]*x[2]+w[3]*x[3]+w[4]*x[4]);
 for(let i=0;i<180;i++){
  const g=[0,0,0,0,0];
  for(let k=0;k<X.length;k++){const x=X[k],e=score(x)-rows[k].y;for(let j=0;j<=d;j++)g[j]+=e*x[j]}
  for(let j=0;j<=d;j++)w[j]-=.65*(g[j]/rows.length+(j?.002*w[j]:0))
 }
 return x=>score(norm(x))
}
function forest(rows){
 const u=rng(824);
 function grow(a,depth){
  const n=a.length,p=a.reduce((s,r)=>s+r.y,0),leaf=(p+1)/(n+2);
  if(depth===0||p===0||p===n||n<30)return leaf;
  const first=Math.floor(u()*4),second=(first+1+Math.floor(u()*3))%4;
  let best=p*(n-p)/n,feature=-1,mid;
  for(const j of [first,second]){
   const sorted=a.slice().sort((r,s)=>r.x[j]-s.x[j]);
   let left=0;
   for(let k=1;k<n;k++){
    left+=sorted[k-1].y;
    if(k<15||n-k<15||sorted[k-1].x[j]===sorted[k].x[j])continue;
    const right=p-left,loss=left*(k-left)/k+right*(n-k-right)/(n-k);
    if(loss<best-1e-9){best=loss;feature=j;mid=(sorted[k-1].x[j]+sorted[k].x[j])/2}
   }
  }
  if(feature<0)return leaf;
  const l=[],r=[];for(const row of a)(row.x[feature]<=mid?l:r).push(row);
  return {feature,mid,l:grow(l,depth-1),r:grow(r,depth-1)}
 }
 const trees=Array.from({length:40},()=>grow(Array.from({length:rows.length},()=>rows[Math.floor(u()*rows.length)]),6));
 return x=>{let sum=0;for(let node of trees){while(typeof node!=='number')node=x[node.feature]<=node.mid?node.l:node.r;sum+=node}return sum/trees.length}
}
function metrics(rows,threshold){
 let tp=0,fp=0,tn=0,fn=0;
 for(const {p,y} of rows){if(p>=threshold)y?tp++:fp++;else y?fn++:tn++}
 const div=(a,b)=>b?a/b:null;
 const sorted=rows.slice().sort((a,b)=>b.p-a.p),roc=[[0,0]];
 let x=0,y=0,area=0;
 for(let i=0;i<sorted.length;){
  const prev=x,h=y,score=sorted[i].p;
  while(i<sorted.length&&sorted[i].p===score)sorted[i++].y?y++:x++;
  area+=(x-prev)*(h+y)/2;roc.push([x/(tn+fp||1),y/(tp+fn||1)])
 }
 return {n:rows.length,tp,fp,tn,fn,auc:div(area,(tp+fn)*(tn+fp)),precision:div(tp,tp+fp),recall:div(tp,tp+fn),f1:div(2*tp,2*tp+fp+fn),fpr:div(fp,fp+tn),roc}
}
// Exact interventional Shapley values for four inputs on a fixed empirical reference.
function explain(model,x,ref){
 const v=Array(16).fill(0);
 for(let mask=0;mask<16;mask++)for(const r of ref)v[mask]+=model(x.map((q,j)=>mask&(1<<j)?q:r.x[j]))/ref.length;
 const phi=[0,0,0,0];
 for(let i=0;i<4;i++)for(let m=0;m<16;m++)if(!(m&(1<<i))){
  const k=m.toString(2).split('1').length-1;
  phi[i]+=[1/4,1/12,1/12,1/4][k]*(v[m|(1<<i)]-v[m])
 }
 return {baseline:v[0],phi,pred:v[15]}
}
const demo=simulate(),train=demo.slice(0,2400),test=demo.slice(2400);
function auditSplit(tr,te,features){
 const ids=new Set(tr.map(r=>r.id)),overlap=te.filter(r=>ids.has(r.id)).length;
 const blocked=features.filter(k=>!['age','visits','stay','marker'].includes(k));
 const duplicates=tr.length-ids.size+te.length-new Set(te.map(r=>r.id)).size;
 return {overlap,duplicates,blocked,ok:!overlap&&!duplicates&&!blocked.length}
}
function run(drop=false,exclude=false,training=train){
 const pool=training.filter(r=>!exclude||r.age<65);
 const clean=pool.filter(r=>!drop||r.x[3]!==null);
 const guard=auditSplit(clean,test,['age','visits','stay','marker']);
 if(!guard.ok)throw Error('Invalid split');
 const m=median(clean),tr=fill(clean,m),te=fill(test,m);
 const models=[logistic(tr),forest(tr)];
 const scores=models.map(f=>te.map(r=>({...r,p:f(r.x)})));
 const ref=Array.from({length:48},(_,i)=>tr[Math.floor((i+.5)*tr.length/48)]);
 return {n:tr.length,m,guard,scores,models,ref,drop,exclude,missing:pool.length-pool.filter(r=>r.x[3]!==null).length}
}
function groups(rows,cut){
 return [r=>true,r=>r.age<65,r=>r.age>=65,r=>r.sex==='F',r=>r.sex==='M'].map(filter=>metrics(rows.filter(filter),cut))
}
return {rng,run,metrics,groups,explain,train,test,auditSplit,median}
})();
module.exports=ML;