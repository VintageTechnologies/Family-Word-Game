// Local-only, approximate. Forwarded headers are hints, never proof of identity.
const {isIP} = require('node:net');
const fs = require('node:fs');
const {Reader} = require('mmdb-lib');
const readers = {};
module.exports = function city(headers = {}) {
  try {
    const ip = (headers['cf-connecting-ip'] || headers['x-real-ip'] ||
      (headers['x-forwarded-for'] || '').split(',').pop()).trim().replace(/^::ffff:/i,'');
    const v = isIP(ip);
    if (!v) return '';
    readers[v] ||= new Reader(fs.readFileSync(require.resolve(
      '@ip-location-db/dbip-city-mmdb/dbip-city-ipv'+v+'.mmdb')));
    return readers[v].get(ip)?.city || '';
  } catch { return ''; }
};
