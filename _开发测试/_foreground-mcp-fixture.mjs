import fs from 'node:fs';
import assert from 'node:assert/strict';

// Exercise the legacy on-device workflow inside the in-memory phone simulator.
// The shipped role entry point is tested separately by mcp-meituan-routing-test.
export function readForegroundFixture(file) {
    const source = fs.readFileSync('js/'+file,'utf8');
    if(file!=='99-mcp.js')return source;
    assert(source.includes('backgroundShopping: !direct'));
    return source.replace('backgroundShopping: !direct','backgroundShopping: false');
}
