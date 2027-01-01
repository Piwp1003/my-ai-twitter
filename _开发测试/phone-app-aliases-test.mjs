import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { launchBrowser, fileUrl } from './_launch.mjs';

const routes = [
    ['letters', 'diary', 'mf_letters-diary', 'mf_at_letters'],
    ['stories', 'forum', 'mf_stories'],
    ['forum', 'anon', 'mf_anonymous-forum'],
    ['gallery', 'photos', 'mf_gallery']
];
const aliases = routes.flatMap(row => row.slice(2));
const browser = await launchBrowser(chromium);
try {
    const p = await browser.newPage({viewport:{width:390,height:850}});
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.route(/^https?:/, r => r.abort());
    await p.addInitScript(() => { localStorage.gyPlayOn='1'; localStorage.gySoftOn='1'; });
    async function boot() {
        await p.goto(fileUrl(process.cwd()+'/index.html'));
        await p.waitForFunction(() => window.__guyuBooted && window.gyPmSet);
        await p.evaluate(async () => {
            gyPmSet(true,true);
            await gyPmHomeLoad();
            gyPmUnlock();
            gyPmSyncMinis();
        });
    }
    await boot();
    const installed = await p.evaluate(() => __gyPm.APPS.map(a=>a[0]));
    for(const k of aliases) assert(installed.includes(k), k);
    const desktop = () => p.evaluate(() => {
        const c=gyPmDesktopConfig();
        return c.dock.concat(c.pages.flat().filter(x=>x.t==='app').map(x=>x.k));
    });
    const fresh = await desktop();
    assert(!fresh.some(k=>aliases.includes(k)));
    await p.evaluate(()=>gyPmLibrary());
    const grid = () => p.locator('#gyPmLibGrid [data-pmapp]').evaluateAll(es=>es.map(e=>e.dataset.pmapp));
    const choices = await grid();
    assert.equal(choices.length, installed.length - aliases.length);
    for(const [,key] of routes) {
        assert(choices.includes(key));
        assert.equal(fresh.filter(k=>k===key).length,1);
    }
    for(const [q,k] of [['信件日记','diary'],['图库','photos'],['匿名区','anon'],['故事','forum']]){
        await p.evaluate(q=>gyPmLibQ(q),q);
        assert.deepEqual(await grid(),[k]);
    }
    await p.evaluate(()=>{gyPmLibQ(''); gyPmCloseSheet(); gyPmSearch(); gyPmSearchQ('日记');});
    assert.equal(await p.locator('#gyPmSeRes .pm-se-row').count(),1);
    await p.evaluate(()=>gyPmCloseSheet());
    for (const [target,...keys] of routes) {
        for (const k of keys) {
            await p.evaluate(k=>gyPmOpen(k),k);
            if(target==='gallery') await p.waitForSelector('#gyImageHub [data-image-tab="gallery"][aria-selected="true"]',{timeout:3500});
            else assert.equal(await p.evaluate(()=>GYConfirmed.active),target,k);
            await p.evaluate(()=>gyBack('test'));
            await p.waitForFunction(()=>!GYConfirmed.active && !document.querySelector('#gyImageHub') && !document.body.classList.contains('gyphm-app'));
        }
    }
    // 模拟用户只固定了旧入口，重启后切换合集，不能丢掉图标或重排旧键。
    await p.evaluate(async()=>{
        const c=gyPmDesktopConfig();
        c.pages[0].find(x=>x.k==='diary').k='mf_at_letters';
        c.names.mf_at_letters='旧日手札';
        c.colors.mf_at_letters='#ffcc33';
        c.dock[1]='mf_stories';
        await gyPmDesktopSave();
    });
    await boot();
    // 仅在隔离浏览器中模拟桌面配置快照的还原，不接触真实用户数据。
    await p.evaluate(async()=>{
        const store=__gyPm.store;
        const backup=JSON.stringify(await store.getItem('cfg'));
        gyPmDesktopConfig().names.mf_at_letters='临时改名';
        await gyPmDesktopSave();
        await store.setItem('cfg',JSON.parse(backup));
        await gyPmHomeLoad();
        gyPmHomeRender();
        gyPmIcons();
    });
    assert.equal(await p.locator('.pm-ic-list [data-pmapp="mf_at_letters"]').count(),1);
    await p.evaluate(()=>gyPmCloseSheet());
    for(const each of [true,false,true]){
        await p.evaluate(each=>{gyPmDesktopConfig().mfEach=each;gyPmHomeRender();gyPmLibrary();gyPmLibQ('旧日手札');},each);
        assert.deepEqual(await grid(),['diary']);
        assert.equal(await p.locator('#gyPmLibGrid .pm-app.off').count(),0);
        assert.equal(await p.locator('.pm-page[data-page="0"] [data-pmapp="mf_at_letters"] .pm-lb').textContent(),'旧日手札');
        assert.equal(await p.evaluate(()=>gyPmDesktopConfig().dock[1]),'mf_stories');
        assert.equal(await p.evaluate(()=>gyPmDesktopConfig().colors.mf_at_letters),'#ffcc33');
        await p.evaluate(()=>{gyPmCloseSheet();gyPmOpen('mf_at_letters');});
        assert.equal(await p.evaluate(()=>GYConfirmed.active),'letters');
        await p.evaluate(()=>gyBack('test'));
    }
    assert.deepEqual(errors,[]);
    console.log('PASS phone app aliases',installed.length,choices.length);
} finally { await browser.close(); }
