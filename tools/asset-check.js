// Verify the compressed payloads served by a running Paint Parade server.
import {get} from 'node:http'
import {gunzipSync} from 'node:zlib'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {names} from '../web/rules.js'
const url=process.env.URL||'http://localhost:5178'
function request(file,encoding){
  return new Promise((resolve,reject)=>{
    get(url+'/'+file,{headers:{'Accept-Encoding':encoding}},async res=>{
      try{
        assert.equal(res.statusCode,200)
        const chunks=[]
        for await(const part of res)chunks.push(part)
        const bytes=Buffer.concat(chunks)
        assert.equal(bytes.length,Number(res.headers['content-length']))
        assert.equal(res.headers['content-encoding'],encoding==='gzip'?'gzip':undefined)
        resolve(bytes)
      }catch(e){reject(e)}
    }).on('error',reject)
  })
}
const sizes=await Promise.all([...names,'ItemBox','SpringPad','Fountain','Volcano','CandyPad'].map(async name=>{
  const file=name+'.glb'
  const [raw,packed]=await Promise.all([readFile('art/models/'+file),request(file,'gzip')])
  assert.deepEqual(gunzipSync(packed),raw)
  return [raw.length,packed.length]
}))
const [uncompressed,compressed]=await Promise.all([request('app.js','gzip;q=0'),request('app.js','gzip')])
assert.deepEqual(uncompressed,gunzipSync(compressed))
console.log('Verified GLBs',sizes.length,'bytes before/after',sizes.reduce(([a,b],[x,y])=>[a+x,b+y],[0,0]))
