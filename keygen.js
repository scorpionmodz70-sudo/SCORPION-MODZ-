const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');

function generateReadableKey(groups = 4, groupLen = 4) {
  // produce something like XXXX-XXXX-XXXX-XXXX
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // avoid ambiguous chars
  let out = [];
  for (let g = 0; g < groups; g++) {
    let part = '';
    for (let i = 0; i < groupLen; i++) {
      const idx = crypto.randomInt(0, chars.length);
      part += chars[idx];
    }
    out.push(part);
  }
  return out.join('-');
}

function generateInternalId() {
  return uuidv4();
}

module.exports = {
  generateReadableKey,
  generateInternalId
};