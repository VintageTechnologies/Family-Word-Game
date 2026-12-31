// Archive only adjudicated questions. Never copy a room, socket, token or unfinished draft.
const fs = require('node:fs');
const path = require('node:path');
const DAY = 86400000;
module.exports = function archive(root, now = Date.now) {
  const dir = root && path.join(root, 'recaps');
  const valid = /^\d{13}-[a-f0-9]{32}\.json$/;
  function list() {
    if (!dir || !fs.existsSync(dir)) return [];
    const cutoff = now() - 30 * DAY;
    return fs.readdirSync(dir).filter(f => valid.test(f)).sort().reverse().filter((f, i) => {
      if (i < 1000 && Number(f.slice(0,13)) >= cutoff) return true;
      fs.unlinkSync(path.join(dir, f));
      return false;
    });
  }
  function save(game) {
    if (!dir || !valid.test(game.id)) return;
    fs.mkdirSync(dir, {recursive:true, mode:0o700});
    const file = path.join(dir, game.id);
    fs.writeFileSync(file + '.tmp', JSON.stringify(game), {mode:0o600});
    fs.renameSync(file + '.tmp', file);
  }
  function serve(req, res) {
    if (!dir) { res.writeHead(503); return res.end('{}'); }
    try {
      const id = new URL(req.url, 'http://localhost').searchParams.get('id');
      const files = list();
      if (id && !files.includes(id)) { res.writeHead(404); return res.end('{}'); }
      const read = file => JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'));
      if (id) return res.end(JSON.stringify(read(id)));
      return res.end(JSON.stringify(files.map(file => {
        const {id, start, code, game, scores, complete, questions} = read(file);
        return {id, start, code, game, scores, complete, count:questions.length};
      })));
    } catch { res.writeHead(503); res.end('{}'); }
  }
  return {save, list, serve};
};
