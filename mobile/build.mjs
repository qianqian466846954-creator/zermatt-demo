// One adaptive release. Reject any extra output, including obsolete pages.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
const expected=JSON.parse(fs.readFileSync('mobile/production.json','utf8'))
const files=fs.readdirSync('dist',{recursive:true}).filter(f=>fs.statSync('dist/'+f).isFile())
assert.deepEqual(files.sort(),Object.keys(expected).sort())
for(const [file,sha] of Object.entries(expected)){
  const actual=createHash('sha256').update(fs.readFileSync('dist/'+file)).digest('hex')
  assert.equal(actual,sha,file)
}
console.log('Production checksums matched:',files.length)
