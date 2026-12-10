import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {chromium} from 'playwright';
import {fileUrl, launchBrowser} from './_launch.mjs';
import worker from '../community-worker.js';

const sqlite = new DatabaseSync(':memory:');
const DB = {
    prepare(sql) {
        let params = [];
        return {
            bind(...values) { params = values; return this; },
            first() { return sqlite.prepare(sql).get(...params); },
            all() { return {results:sqlite.prepare(sql).all(...params)}; },
            run() { return {meta:{last_row_id:sqlite.prepare(sql).run(...params).lastInsertRowid}}; }
        };
    },
    batch(statements) { return statements.map(statement => statement.run()); }
};
const origin = 'https://api.guyu.pw';
const request = (url, token, body) => worker.fetch(new Request(origin+url, {
    method: body ? 'POST' : 'GET',
    headers: token ? {'X-Gy-Token':token} : {},
    body: body ? JSON.stringify(body) : undefined
}), {DB});
const call = async (...args) => (await request(...args)).json();
const owner=await call('/join','',{nick:'isolated-qr-test'});
const started=Date.now();
try {
 const response=await Promise.race([request('/mu/qr',owner.token,{src:'ne'}),new Promise((_,reject)=>setTimeout(()=>reject(new Error('upstream timeout after 15s')),15000))]);
 const j=await response.json();console.log(JSON.stringify({status:response.status,elapsedMs:Date.now()-started,ok:j.ok,error:j.err,hasKey:!!j.key,hasText:!!j.text}));
} catch(e) {console.log(JSON.stringify({elapsedMs:Date.now()-started,error:e.message}));}
sqlite.close();process.exit();
