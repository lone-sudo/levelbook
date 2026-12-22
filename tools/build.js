/* Builds index.html from the source files.  Run from the folder that holds index.html:  node tools/build.js
   The two engines live in tests/ (core.js, culvert.js) so the tests and the app use the very same text. */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), rd = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const swap = (t) => t.replace("if (typeof module !== 'undefined') module.exports", "if (false) module.exports");
function build() {
  return rd('src/head.html') + rd('src/style.css') + rd('src/body.html') + swap(rd('tests/core.js')) + rd('src/xlsxw.js') + swap(rd('tests/culvert.js')) + rd('src/app.js') + rd('src/tail.html');
}
if (require.main === module) { const out = build(); fs.writeFileSync(path.join(root, 'index.html'), out); console.log('index.html built, ' + out.length + ' characters'); }
module.exports = { build };
