// Private built-in deck editor. No room data, player submissions or public owner claims.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const prompts = require('./prompts');
const styles = require('./styles');
const rated = require('./rated');
const learn = require('./learn');
const line = a => [].concat(a).join(' + ');
const key = (kind,text) => crypto.createHash('sha256').update(kind+'\n'+text.toLowerCase()).digest('hex');
const idOf = (kind,text) => key(kind,line(text));

function review(dir) {
  const file = dir && path.join(dir,'deck-review.json');
  let decisions = file && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file,'utf8')) : {};
  const cards = new Map(), undo = new Map();
  const add = (kind,text,pack,label,arr,item,example) => {
    const id = key(kind,text);
    if (!cards.has(id)) cards.set(id,{id,kind,text,packs:[],label,example,refs:[]});
    const c=cards.get(id);
    if (pack && !c.packs.includes(pack)) c.packs.push(pack);
    if (arr) c.refs.push([arr,item]);
  };
  const family={NAMED:prompts.NAMED,SITUATIONS:prompts.PROMPTS,PAIRS:prompts.PAIRS,
    COMBOS:prompts.DOUBLES,RELATIVES:prompts.FAMILY,
    ...Object.fromEntries(['ADVICE','LINK','EXPLAIN','WHO'].map(k=>[k,styles.SHARED[k]]))};
  const packs={Family:family,Kids:styles.KIDS,Adults:styles.ADULT,'X-rated':styles.X};
  for (const [pack,group] of Object.entries(packs)) {
    for (const [label,list] of Object.entries(group)) {
      if (label==='CARDS') continue;
      for (const q of list) add('question',q,pack,label,list,q);
    }
  }
  for (const [pack,group] of Object.entries(packs)) {
    for (const a of group.CARDS||[]) add('answer',a,pack,'Stock',group.CARDS,a);
  }
  for (const arr of [prompts.ROBOT_ANSWERS,prompts.ORIGINALS,...prompts.answerPools]) {
    for (const a of arr) add('answer',a,'Family','Small-E',arr,a);
  }
  for (const [q,list] of Object.entries(styles.ANSWERS)) {
    const source=cards.get(key('question',q));
    if (!source) continue;
    for (const a of list) for(const pack of source.packs) add('answer',line(a),pack,'Small-E',list,a,q);
  }
  const removed=(kind,text)=>decisions[idOf(kind,text)]==='remove';
  const allowed=a=>!removed('answer',a)&&[].concat(a).every(part=>!removed('answer',part));
  function purge(c,temporary) {
    const restore=[];
    for(const [list,item] of c.refs){
      const i=list.indexOf(item);
      if(i<0) continue;
      list.splice(i,1);
      restore.push(()=>list.splice(Math.min(i,list.length),0,item));
    }
    if(c.kind==="answer") for(const group of prompts.duets){
      for(let i=group.length-1;i>0;i--){
        const pair=group[i];
        if(!pair.some(part=>idOf("answer",part)===c.id)) continue;
        group.splice(i,1);
        restore.push(()=>{if(allowed(pair))group.splice(i,0,pair)});
      }
    }
    if(c.kind==='question'){
      if(styles.FIRST.delete(c.text)) restore.push(()=>styles.FIRST.add(c.text));
      delete rated.summary()[c.text];
      rated.save();
    } else {
      for(const name of Object.keys(learn.summary())) {
        if(removed('answer',name)||name.split(' + ').some(part=>removed('answer',part))) delete learn.summary()[name];
      }
      learn.save();
    }
    cards.delete(c.id);
    if(temporary){
      const timer=setTimeout(()=>undo.delete(c.id),10000);
      timer.unref();
      undo.set(c.id,()=>{clearTimeout(timer);undo.delete(c.id);restore.forEach(f=>f());cards.set(c.id,c)});
    }
  }
  for(const c of cards.values()) if(decisions[c.id]==='remove') purge(c,false);
  function run({action,id,previous}) {
    if(action==='list') {
      // How each question has gone down, for the ranking: see rated.js for the score.
      const stats=text=>{const n=rated.summary()[text]||{};return {score:rated.score(text),asked:n.asked||0,
        wrote:n.wrote||0,could:n.could||0,cuts:n.cuts||0,scraps:n.scraps||0,bored:n.bored||0}};
      const list=[...cards.values()].map(({refs,...c})=>({...c,
        example:c.example && !removed('question',c.example)?c.example:undefined,
        kept:decisions[c.id]==='keep', ...(c.kind==='question'?stats(c.text):{bored:0})}));
      // The ones Small-E wrote for a host are ranked too. They belong to that game and cannot be cut here.
      for(const [text,n] of Object.entries(rated.summary())) if(n.ai&&!cards.has(key('question',text)))
        list.push({id:key('question',text),kind:'question',text,packs:['AI-made'],label:'Small-E',kept:false,fixed:true,...stats(text)});
      return {cards:list,removed:Object.keys(decisions).filter(k=>decisions[k]==='remove')};
    }
    const c=cards.get(id);
    if(!file) throw Error('Persistent storage required');
    if(typeof id!=='string'||!['keep','remove','undo'].includes(action)) throw Error('Invalid decision');
    if(action==='undo'){
      if(!undo.has(id)) throw Error('Undo expired. Reload the deck.');
    } else if(!c || (decisions[id]||'new')!==previous) throw Error('Card changed. Reload the deck.');
    const next={...decisions};
    if(action==='undo'){
      if(undo.get(id).prior==='keep') next[id]='keep'; else delete next[id];
    } else next[id]=action;
    fs.mkdirSync(dir,{recursive:true});
    fs.writeFileSync(file+'.tmp',JSON.stringify(next),{mode:0o600});
    fs.renameSync(file+'.tmp',file);
    decisions=next;
    if(action==='undo') undo.get(id)();
    else if(action==='remove'){purge(c,true);undo.get(id).prior=previous}
    return {ok:true};
  }
  // A short PIN can only unlock this editor. Limit guesses across all clients.
  let misses=[];
  const sessions=new Map();
  function serve(req,res){
    res.setHeader('Content-Type','application/json');
    res.setHeader('Cache-Control','no-store');
    const secret=process.env.VISITS_KEY;
    const got=Buffer.from(req.headers.authorization||'');
    const matches=value=>{
      const want=Buffer.from('Bearer '+value);
      return got.length===want.length && crypto.timingSafeEqual(got,want);
    };
    function deny(status){res.writeHead(status);res.end('{}')}
    if(req.method!=='POST'||!got.length)return deny(403);
    const now=Date.now();
    for(const [token,until] of sessions)if(until<=now)sessions.delete(token);
    const owner=secret && secret.length>=24 && matches(secret);
    const session=sessions.has(got.toString());
    if(!owner && !session){
      const pin=process.env.REVIEW_PIN;
      if(!pin||!/^\d{4}$/.test(pin))return deny(403);
      misses=misses.filter(at=>now-at<15*60*1000);
      if(misses.length>=5)return deny(429);
      if(!matches(pin)){misses.push(now);return deny(403)}
      const token=crypto.randomBytes(32).toString('hex');
      if(sessions.size>=100)sessions.delete(sessions.keys().next().value);
      sessions.set('Bearer '+token,now+8*3600000);
      req.resume();
      return res.end(JSON.stringify({token}));
    }
    let raw='';
    req.on('data',part=>{raw+=part;if(raw.length>1024)req.destroy()});
    req.on('end',()=>{
      try{res.end(JSON.stringify(run(JSON.parse(raw))))}
      catch{res.writeHead(409);res.end('{"error":"Could not save. Refresh to check the deck."}')}
    });
  }
  return {run,serve,allowed,removed};
}
module.exports=review;
