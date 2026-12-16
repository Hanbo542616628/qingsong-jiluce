const fs = require('node:fs')
const path = require('node:path')

function buildVisitRun(parent = path.resolve(__dirname, '../dist')) {
  const source = path.resolve(__dirname, '../cloudfunctions/visitHistory')
  fs.mkdirSync(parent, { recursive: true })
  // Start clean so a previous deployment's local files cannot be uploaded.
  const output = fs.mkdtempSync(path.join(parent, 'visit-run-'))
  for (const name of ['store.js', 'rules.js', 'reference.js', 'relay.js', 'package.json', 'package-lock.json']) {
    fs.copyFileSync(path.join(source, name), path.join(output, name))
  }
  fs.copyFileSync(path.resolve(__dirname, '../cloudrun/visit-history/index.js'), path.join(output, 'index.js'))
  return output
}

if (require.main === module) console.log(buildVisitRun())
module.exports = { buildVisitRun }
