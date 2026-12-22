/* Checks that index.html is exactly what tools/build.js makes from src/ and tests/core.js, tests/culvert.js.
   If this fails, someone edited index.html by hand: put the change in src/ and run  node tools/build.js */
const fs = require('fs'), path = require('path'), { build } = require('../tools/build.js');
const have = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), want = build();
const ok = have === want; console.log(ok ? '1 checks, failures 0' : '1 checks, failures 1  (index.html is not what src/ builds)'); process.exit(ok ? 0 : 1);
