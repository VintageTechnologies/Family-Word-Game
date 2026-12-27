// Puts an answer into its question to make one whole sentence to read out, as pieces:
// [{ text, answer: true for the player's words }].
const Sentence = (() => {
  const GAP = /_{4,}/;
  // Words that keep their capital in the middle of a sentence.
  const PROPER = new Set(('i mam mum dad nan nana gran grandma grandad grandpa auntie aunt uncle father santa christmas easter boxing ' +
    'god lord sir king queen prince princess england scotland wales ireland britain london newcastle paris spain france benidorm ' +
    'tesco asda lidl aldi greggs netflix google facebook amazon ikea tiktok youtube monopoly ' +
    'monday tuesday wednesday thursday friday saturday sunday january february april june july august september october november december').split(' '));
  // What was said is put in quote marks.
  const SPOKEN = /\b(say|says|shout|mutters|whisper|text|wrote|write|slogan|catchphrase|told|tells|advice|hear from (your|the pilot)|excuse|apology|lie|hear from Nan)\b/i;
  const NOT_SPOKEN = /really doing|told off|\bstory\b/i;
  const ENDED = /[.!?…]["'”’]?$/;

  // Names in play keep their capitals too. Anything else loses the one the phone put in.
  function inside(text, names) {
    const [first, ...rest] = text.split(' ');
    const bare = first.replace(/['’]\w+$/, '').replace(/[^\p{L}\p{N}]/gu, '');
    const known = names.some((n) => n.split(' ')[0].toLowerCase() === bare.toLowerCase());
    if ((/^\p{Lu}\p{Ll}[\p{L}-]*ing$/u.test(first) || /^(A|An|The)$/.test(first)) && !known) return text.charAt(0).toLowerCase() + text.slice(1);
    if (known || PROPER.has(bare.toLowerCase()) || /\p{Lu}/u.test(first.slice(1)) || (rest[0] && /^\p{Lu}/u.test(rest[0]))) return text;
    return text.charAt(0).toLowerCase() + text.slice(1);
  }
  const stop = (text) => (ENDED.test(text) ? '' : '.');
  const big = (text) => text.charAt(0).toUpperCase() + text.slice(1);
  const unstop = (text) => text.replace(/([^.])\.$/, '$1');

  function gapped(question, answer, names) {
    const sides = question.split(GAP);
    // One part for each gap; anything left over stays with the last.
    const bits = answer.split(' + ');
    const gaps = sides.length - 1;
    const parts = gaps > 1 ? [...bits.slice(0, gaps - 1), bits.slice(gaps - 1).join(' + ')] : [answer];
    const out = [];
    sides.forEach((side, i) => {
      if (side) out.push({ text: side });
      if (i === sides.length - 1) return;
      const before = out.map((p) => p.text).join('').trimEnd();
      const starts = !before || /[.!?]$/.test(before);
      const after = sides.slice(i + 1).join('').trim();
      let text = (parts[i] || '…').trim();
      if (after || i < sides.length - 2) text = unstop(text);
      // "No a sprout", "400 the geese": the question already has the little word.
      if (/\b(no|our|wrapped|my|the|an?|case of|per cent|free|much|first|one|\d+)$/i.test(before) || /\p{Lu}\p{L}*['’]s$/u.test(before)) text = text.replace(/^(an?|the|my) (?=\S)/i, '');
      // What a sign or a chat-up line says goes in quote marks.
      const said = /\b(would say|to say is|shouting|door says|chat-up line is|line ever:|profile opens with)$/i.test(before);
      if (said) { out[out.length - 1].text += '“'; out.push({ text: text.replace(/^["“‘']+(.*?)["”’']+$/, '$1'), answer: true }, { text: '”' }); return; }
      text = starts ? big(text) : inside(text, names);
      out.push({ text, answer: true });
    });
    const end = stop(out.map((p) => p.text).join('').trimEnd());
    return end ? [...out, { text: end }] : out;
  }

  function sentence(question, answer, names = []) {
    let q = String(question).trim();
    const a = String(answer).trim();
    if (GAP.test(q)) return gapped(q, a, names);
    // An accusation, then the excuse.
    if (/Explain yourself\.$/.test(q)) return [{ text: q + ' ' }, { text: big(a), answer: true }, { text: stop(a) }].filter((p) => p.text);
    // A real question, as players sometimes write: the question, then its answer.
    if (/\?$/.test(q) || /^(who|how|when|where|which|is|are|do|does|did|can|could|would|should|will|has|have)\b/i.test(q) ||
      /^(what|why)(['’]s| is| are| was| were| do| does| did| would| should| could| can| will| has| have)\b/i.test(q)) {
      return [{ text: q.replace(/[.…\s]*\??$/, '? ') }, { text: big(a), answer: true }, { text: stop(a) }].filter((p) => p.text);
    }
    q = q.replace(/[\s.:,…]+$/, '');
    // "Invent a law nobody asked for: compulsory hats."
    const order = /^(give|invent|name|write)\b/i.test(q);
    let link = order ? ': ' : ' is ';
    if (/\b(is|are|was|were|be|because|by|with)$/i.test(q)) link = ' ';
    else if (/^Why /.test(q)) q = q.replace(/^Why /, 'The reason ');
    else if (!order && !/^(something|someone|somebody|an?|the|what|my|our)\b/i.test(q) && !/^\S+( \S+)?(['’]s|s['’]) (?!been|got|going|always|never|not|a |an |the )/i.test(q)) link = ': ';
    if (!order && SPOKEN.test(q) && !NOT_SPOKEN.test(q)) {
      const said = a.replace(/^["“‘']+(.*?)["”’']+$/, '$1');
      return [{ text: q + link + '“' }, { text: said, answer: true }, { text: '”' + stop(said) }];
    }
    return [{ text: q + link }, { text: link === ': ' ? big(a) : inside(a, names), answer: true }, { text: stop(a) }].filter((p) => p.text);
  }
  const plain = (question, answer, names) => sentence(question, answer, names).map((p) => p.text).join('');
  return { sentence, plain };
})();
if (typeof module !== 'undefined') module.exports = Sentence;
