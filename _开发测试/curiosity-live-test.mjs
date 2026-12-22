// Explicitly opt in. Three small paid requests using synthetic history only.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
if(!process.argv.includes('--live') || !process.env.DEEPSEEK_API_KEY)throw Error('Requires --live and DEEPSEEK_API_KEY');
const c={id:'fiction',name:'小林'}, log=[], win={};
let now=Date.now();
class Clock extends Date {static now(){return now}}
const scope=vm.createContext({window:win,Date:Clock,myCharacters:[c],globalChats:{fiction:log},saveAllData(){},console});
for(const name of ['05c-curiosity','05d-continuity'])
    vm.runInContext(fs.readFileSync(new URL('../js/'+name+'.js',import.meta.url),'utf8'),scope);
const interest=win.gyCuriosity;
async function talk(text){
    const mode=text?'chat':'proactive';
    if(text)log.push({sender:'me',text,timestamp:now});
    const turn=interest.prepare(c,mode);
    assert(turn,'expected a valid turn');
    const history=log.slice(-4).map(m=>(m.sender==='me'?'用户':'小林')+'：'+m.text).join('\n');
    const messages=[
        {role:'system',content:'你是小林，喜欢推理小说。和关系亲近的朋友自然聊天，短句，不剧透。'+turn.prompt},
        {role:'user',content:'最近聊天记录\n'+history+'\n'+(text?'先回应用户最后一条消息。':'隔了几天，主动发消息开启一次对话。')+'只输出 JSON，格式示例 {"replies":[{"text":"...","delay":1}]}。'}
    ];
    const response=await fetch('https://api.deepseek.com/chat/completions',{
        method:'POST',headers:{Authorization:'Bearer '+process.env.DEEPSEEK_API_KEY,'Content-Type':'application/json'},
        body:JSON.stringify({model:'deepseek-flash',messages,thinking:{type:'disabled'},temperature:0.4,max_tokens:420,response_format:{type:'json_object'}}),
        signal:AbortSignal.timeout(40000),redirect:'error'
    });
    if(!response.ok)throw Error('DeepSeek HTTP '+response.status);
    const data=await response.json(), parsed=JSON.parse(data.choices[0].message.content);
    console.log('input tokens',data.usage?.prompt_tokens);
    const lines=parsed.replies.map(r=>r.text);
    assert(lines.length && lines.every(t=>typeof t==='string' && !t.includes('curiosity')));
    for(const line of lines)log.push({sender:c.id,text:line,timestamp:now});
    turn.commit(parsed.curiosity);
    console.log(mode,JSON.stringify(lines),JSON.stringify(parsed.curiosity),c.curiosity?.items.map(x=>x.state));
}
await talk('我最近在看《白夜行》，刚看了个开头，打算这几天接着看。');
const book=c.curiosity?.items[0];
assert(book,'reading was not captured');
assert(!interest.prepare(c,'proactive'));
now=book.due+60000;
for(const [i,text] of ['今天风好大','围巾没忘吧','带啦','那就好'].entries())
    log.push({sender:i%2?c.id:'me',text,timestamp:now-3600000+i});
const start=log.length;
await talk();
assert.match(log.slice(start).map(m=>m.text).join(' '),/白夜行|那本|这本|读|看完|看到哪|第几章/,'the user-visible message did not ask about the book');
assert(c.curiosity.items[0].count===1,'follow-up was not recorded');
now+=60000;
await talk('这本书我不想聊了，以后也别问啦。');
assert.equal(c.curiosity.items[0].state,'stop');
now+=3*86400000;
assert(!interest.prepare(c,'proactive'));
console.log('PASS synthetic live conversation');
