/* Writes js/images.js from the pictures in media. Run: node js/make-images.js */
const fs = require('fs'), path = require('path');
const media = path.join(__dirname, '../media'), out = {};
for (const f of fs.readdirSync(media, { recursive: true }).sort()) if (f.endsWith('.webp')) out[f.split(path.sep).join('/')] = `data:image/webp;base64,${fs.readFileSync(path.join(media, f)).toString('base64')}`;
fs.writeFileSync(path.join(__dirname, 'images.js'), `window.WORKFOLIO_IMAGES = ${JSON.stringify(out)};\n`);
