const test = require('node:test');
const assert = require('node:assert/strict');
const tracker = require('../visits');
const fs = require('node:fs');
const p = {id:'a',name:'Example',age:null,mates:[]};
const msg = {t:'create',age:'',soloAdult:true};
const headers = {'x-real-ip':'8.8.8.8'};
test('save, resume, count connected time only, expire',t=>{
  const dir=fs.mkdtempSync(require('path').join(require('os').tmpdir(),'visits-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  let n=0, v=tracker(dir,()=>n);
  v.start(p,msg,headers);
  n=7500;v.stop(p.id);v.save();
  assert.ok(!fs.readFileSync(dir+'/visits.json','utf8').includes('8.8.8.8'));
  v=tracker(dir,()=>n);
  n=9500;v.start(p,{t:'rejoin'});
  n=10500;
  const [r]=v.report();
  assert.equal(r.name,p.name);assert.ok(r.city);assert.equal(r.ms,8500);
  assert.equal(r.resumes,1);assert.equal(v.report().length,1);
  v.stop(p.id);n=31*86400000;v.save();assert.deepEqual(v.report(),[]);
});
test('legacy clients, children and shared devices excluded',()=>{
  const v=tracker();
  v.start(p,{t:'join',age:''},headers);
  v.start({...p,age:8},msg,headers);
  v.start({...p,mates:['Sam']},msg,headers);
  assert.equal(v.report().length,3);
  for(const r of v.report()){assert.equal(r.name,'');assert.equal(r.city,'')}
});
