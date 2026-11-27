// Carga los módulos del motor en Node (los mismos archivos que usa el navegador)
const fs = require('fs');
const path = require('path');
for (const f of ['rng.js', 'config.js', 'fisica.js', 'motor.js', 'montecarlo.js']) {
  require(path.join(__dirname, '..', 'js', f));
}
const CH = globalThis.CH;
const cfgPath = path.join(__dirname, '..', 'config.json');
if (fs.existsSync(cfgPath)) {
  const ext = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  const origPorDefecto = CH.config.porDefecto;
  CH.config.porDefecto = () => Object.assign(origPorDefecto(), ext);
}
module.exports = CH;
