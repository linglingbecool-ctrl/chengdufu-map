// Exercise the production handler with isolated accounts, including a retry after a lost response.
const assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs');
const numbers = require('../cloud-functions/linkMemoryAccount/memory-numbers');
const registry = {schema:1,ready:true,badges:{},aliases:{},memories:{},retired:[],badgeNext:7};
numbers.award(registry,'guest',1234);
const data = {users:{},memoryAccountLinks:{},memoryNumberRegistry:{main:registry}};
let identity={uid:'guest',isAnonymous:true}, info={};
const db={
 runTransaction:async work=>{await work(db)},
 collection(name){
   const table=data[name];
   return {
     where:query=>({limit:()=>({get:async()=>({data:Object.values(table).filter(r=>Object.entries(query).every(([k,v])=>r[k]===v))})})}),
     doc:id=>({get:async()=>({data:structuredClone(table[id])}),set:async row=>{table[id]={...row,_id:id};return {updated:1}},update:async row=>{Object.assign(table[id],row);return {updated:1}}})
   };
 }
};
const auth={getUserInfo:()=>identity,getEndUserInfo:async uid=>{assert.equal(uid,identity.uid);return {userInfo:info}}};
const context={exports:{},require:name=>name==='@cloudbase/node-sdk'?{init:()=>({auth:()=>auth,database:()=>db})}:name==='./memory-numbers'?numbers:require(name)};
vm.runInNewContext(fs.readFileSync('cloud-functions/linkMemoryAccount/index.js','utf8'),context);
const main=context.exports.main, token='a'.repeat(64);
(async()=>{
 const email='reader@example.com',redeem=()=>main({action:'redeem',token,email});
 assert.equal((await main({action:'prepare',email:'invalid',token})).code,'INVALID_EMAIL');
 assert((await main({action:'prepare',email,token})).ok);
 const proof=Object.values(data.memoryAccountLinks)[0];
 assert(!JSON.stringify(proof).includes(email));assert(!JSON.stringify(proof).includes(token));
 assert(!(await redeem()).ok);
 identity={uid:'login',isAnonymous:false};
 info={email:'other@example.com',emailVerified:true};
 assert.equal((await redeem()).code,'PROOF_MISMATCH');
 info={email,emailVerified:false};assert.equal((await redeem()).code,'PROOF_MISMATCH');
 assert(!proof.targetUid);
 info={email:email.toUpperCase(),emailVerified:true};
 assert((await redeem()).ok);assert.equal(proof.targetUid,'login');
 const after=JSON.stringify(data);
 assert((await redeem()).ok);assert.equal(JSON.stringify(data),after);
 assert.equal(numbers.publicBadge(data.memoryNumberRegistry.main,'login').number,7);
 identity={uid:'other',isAnonymous:false};
 assert.equal((await redeem()).code,'ALREADY_LINKED');
 console.log('PASS: mail proof, wrong identity, verified account, badge preservation, safe retries');
})().catch(e=>{console.error(e);process.exitCode=1});
