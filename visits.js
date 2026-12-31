const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

function tracker(dir, now = Date.now) {
  const file = dir && path.join(dir, 'visits.json');
  let rows = [], dirty = false, failed = false;
  const active = new Map();
  try {
    if (file && fs.existsSync(file)) {
      rows = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (!Array.isArray(rows)) throw Error();
    }
  } catch {
    failed = true;
    rows = [];
    console.error('Visit history unavailable');
  }
  function tick(id) {
    const r = active.get(id);
    if (!r) return;
    const t = now();
    r.ms += Math.max(0,t-r.last);
    r.last = t;
    dirty = true;
  }
  function stop(id) {
    tick(id);
    active.delete(id);
  }
  function start(p, msg, headers) {
    stop(p.id);
    const t = now();
    let r = msg.t === 'rejoin' && rows.slice().reverse().find(v => v.id === p.id);
    if (r) {
      r.resumes++;
      r.last = t;
    } else {
      const adult = msg.soloAdult === true && msg.t !== 'rejoin' && msg.age === '' && !p.age && !p.mates.length;
      r = {id:p.id, name:adult ? p.name : '',
        city:adult ? require("./city")(headers) : "",
        type:msg.t, first:t, last:t, ms:0, resumes:0};
      rows.push(r);
    }
    active.set(p.id,r);
    dirty = true;
    prune();
  }
  function prune() {
    const cutoff = now()-30*86400000;
    while (rows.length && (rows[0].first < cutoff || rows.length > 10000)) {
      const old = rows.shift();
      if (active.get(old.id) === old) active.delete(old.id);
      dirty = true;
    }
  }
  function save() {
    prune();
    for (const id of active.keys()) tick(id);
    if (!file || failed || !dirty) return;
    try {
      fs.mkdirSync(dir,{recursive:true});
      fs.writeFileSync(file+'.tmp',JSON.stringify(rows),{mode:0o600});
      fs.renameSync(file+'.tmp',file);
      dirty = false;
    } catch { console.error('Visit history could not be saved'); }
  }
  function report() {
    prune();
    return rows.map(({id,...r},i) => {
      const online = active.get(id) === rows[i];
      return {...r, online, ms:r.ms+(online ? Math.max(0,now()-r.last) : 0)};
    }).reverse();
  }
  function serve(req,res,authorised) {
    const key = process.env.VISITS_KEY;
    const auth = Buffer.from(req.headers.authorization || '');
    const expected = Buffer.from('Bearer '+key);
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Type','application/json');
    if (!key || key.length < 24 || req.method !== 'POST' || auth.length !== expected.length ||
        !crypto.timingSafeEqual(auth,expected)) {
      res.writeHead(403); return res.end('{}');
    }
    if (authorised) return authorised(req,res);
    if (failed) { res.writeHead(503); return res.end('{}'); }
    res.end(JSON.stringify(report()));
  }
  return {start,stop,save,report,serve};
}
module.exports = tracker;
