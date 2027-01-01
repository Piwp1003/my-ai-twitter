import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { launchBrowser, fileUrl } from './_launch.mjs';

const browser = await launchBrowser(chromium);
try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route(/^https?:/, route => route.abort());
    const session = await page.context().newCDPSession(page);
    async function boot() {
        await page.waitForFunction(() => window.__guyuBooted, null, {timeout:60000});
        const ms = await page.evaluate(() => Math.round(performance.now()));
        const heap = await session.send('Runtime.getHeapUsage');
        return { ms, heapMiB: Math.round(heap.usedSize / 1048576) };
    }
    await page.goto(fileUrl(process.cwd() + '/index.html'), {timeout:60000});
    const empty = await boot();
    const before = await page.evaluate(async () => {
        await saveAllData({immediate:true});
        const data = getFullDataSnapshot();
        for (const key of ['gyTrialClips','gyTeaSeats','gyTheaterIdeas','gyWorkshopPlans']) delete data[key];
        data.myCharacters = Array.from({length:100}, (_,i) => ({
            id:9000+i, name:'测试角色'+i, handle:'@test'+i, persona:'旧档'+i, worldbooks:[]
        }));
        data.globalChats = Object.fromEntries(data.myCharacters.map(({id}) => [id,
            Array.from({length:100}, (_,j) => ({
                sender:j%2 ? id : 'me', text:id+' 的消息 '+j, timestamp:Date.now()-(100-j)*60000
            }))
        ]));
        await localforage.setItem('myTwitterAppData', data);
        return gyTokenStats.total;
    });
    await page.reload({timeout:60000});
    const loaded = await boot();
    const read = () => page.evaluate(() => ({
        roles:myCharacters.length, persona:myCharacters.at(-1)?.persona,
        messages:myCharacters.reduce((n,c)=>n+globalChats[c.id].length,0),
        first:globalChats[9000]?.[0]?.text, last:globalChats[9099]?.at(-1)?.text,
        extra:[gyTrialClips[0]?.title,gyTeaSeats[0]?.key,gyTheaterIdeas[0]?.text,gyWorkshopPlans.items.length],
        tokens:gyTokenStats.total
    }));
    const expected = {roles:100, persona:'旧档99', messages:10000, first:'9000 的消息 0',
        last:'9099 的消息 99', extra:[undefined,undefined,undefined,0], tokens:before};
    assert.deepEqual(await read(),expected);
    const result = await page.evaluate(async () => {
        gyTrialClips.push({title:'试演收藏',text:'独立试演'});
        gyTeaSeats.push({key:'席位'});
        gyTheaterIdeas.push({text:'独立脑洞'});
        let json;
        const save = window.saveTextFileForApp;
        window.saveTextFileForApp = (_,text) => { json=text; };
        const mods = ['memory','writing','world'];
        try { await gyModExportGo(mods); } finally { window.saveTextFileForApp=save; }
        const backup=JSON.parse(json);
        if ('globalChats' in backup.data || 'myCharacters' in backup.data) throw Error('导出了未选择的模块');
        gyTrialClips.length=gyTeaSeats.length=gyTheaterIdeas.length=0;
        gyModImportOpen(backup);
        return gyModImportGo(mods,{noAsk:true});
    });
    assert.ok(result?.nKeys>0);
    expected.extra=['试演收藏','席位','独立脑洞',0];
    assert.deepEqual(await read(),expected);
    await page.reload({timeout:60000});
    await boot();
    assert.deepEqual(await read(),expected);
    assert.deepEqual(errors,[]);
    console.log('PASS', {empty,loaded,totals:before,restored:result.nKeys});
} finally {
    await browser.close();
}
