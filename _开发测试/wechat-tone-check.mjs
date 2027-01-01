import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const js=readFileSync('js/61-soft.js','utf8');
const source=readFileSync('插件/软件/源码/90-微信.js','utf8').replaceAll('\r\n','\n');
assert(js.includes(JSON.stringify(source).slice(1,-1)));
const S={stickers:()=>[{text:'睡着了zzz'},{text:'花'}],charOf:()=>null};
new Function('S','window',js.slice(js.indexOf('S.promptRow='),js.indexOf('S.chatSticker =')))(S,{});
S.meName=()=>'我';
const {lineOf,wxHint}=new Function('G','charOfW','msgOf',source.slice(source.indexOf('function wxStickerTone'),source.indexOf('const recLines ='))+';return {lineOf,wxHint}')(S,()=>null,t=>t.msgs[0]);
for(const kind of ['chat','group']){
 const t={kind,msgs:[{t:'sticker',from:'me',text:'睡着了zzz'},{from:'me',text:'记得拍照给我',quote:1}]};
 const req=t.msgs.map(m=>lineOf(t,m,'')).join('\n')+wxHint(t,2);
 assert(!req.includes('睡着了zzz'));assert(req.includes('记得拍照给我'));assert(req.includes('花'));assert.equal(t.msgs[0].text,'睡着了zzz');
}
console.log('PASS WeChat source/runtime, quoted sticker, optional library and original data');
