// Copies browser libraries from node_modules into public/vendor so the app works without outside CDNs.
const fs = require('node:fs');
const path = require('node:path');
const out = path.join(__dirname, '..', 'public', 'vendor');
fs.mkdirSync(out, { recursive: true });
fs.copyFileSync(require.resolve('three/build/three.min.js'), path.join(out, 'three.min.js'));
console.log('vendor: three.min.js copied');
