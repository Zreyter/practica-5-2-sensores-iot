import test from 'node:test';import assert from 'node:assert/strict';import {ApiClient} from '../api-client.js';
test('rechaza HTTP e identificadores inválidos antes de fetch',()=>{
 assert.throws(()=>new ApiClient('http://example.org',1,'x'));
 assert.throws(()=>new ApiClient('https://example.org',-1,'x'));
 assert.throws(()=>new ApiClient('https://a:b@example.org',1,'x'));
});
test('envía ID real por POST; nunca supone ID=código y no acepta código ausente',async()=>{
 const old=globalThis.fetch;let request;
 globalThis.fetch=async(url,opts)=>{request={url,opts};return new Response(JSON.stringify({tipo:'movimiento_individual'}),{status:200});};
 try{const api=new ApiClient('https://example.org',1,'TOKEN_NO_REAL');api.catalog.set(2,{codigo:2,id_comando:123});await api.sendCode(2);
 assert.equal(request.opts.method,'POST');assert.deepEqual(JSON.parse(request.opts.body),{id_comando:123,origen:'Sensores 5.2'});
 await assert.rejects(api.sendCode(0),/ausente/);
 }finally{globalThis.fetch=old;}
});
test('maneja HTTP y JSON inválidos',async()=>{
 const old=globalThis.fetch;const api=new ApiClient('https://example.org',1,'x');
 try{
 globalThis.fetch=async()=>new Response('{"detail":"Sin permiso"}',{status:403});await assert.rejects(api.request('/x'),/HTTP 403/);
 globalThis.fetch=async()=>new Response('<html>',{status:200});await assert.rejects(api.request('/x'),/JSON inválida/);
 }finally{globalThis.fetch=old;}
});
