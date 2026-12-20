import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
const browser=await launchBrowser(chromium);
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 page.setDefaultTimeout(7000);
 await page.route(/^https?:/,r=>r.abort());
 await page.goto(fileUrl(path.resolve('index.html')));
 await page.waitForFunction(()=>window.__guyuBooted);
 await page.evaluate(()=>{
    const workDays=['桂花冷萃','柠檬气泡','松针拿铁','薄荷冰茶','海盐可可','桂花米乳','橙香拿铁'].map((name,i)=>({
      owner:'a',id:'item'+i,day:'2026-12-'+(i+1),at:new Date(2026,11,i+1).getTime(),job:'咖啡师',position:'cafe',
      title:['秋日小桌','午后的风','林间散步','盛夏','街角的海','落在杯沿的花','窗边的阳光'][i],story:'今天试了新配方。',label:'本日特调',
      result:name+'\n'+['冷萃里落了几朵桂花。','气泡沿着杯壁升起。','一枝迷迭香，留住雨后的森林。','把夏天装进玻璃杯。','一小撮盐，衬出黑巧的苦甜。','热米乳里添一勺桂花蜜。','橙皮擦过杯口，奶泡上撒一层肉桂。'][i]+'\n\n今日来客 12 人 · 成交 8 单',
      shop:{storeId:'cafe',visitors:12,orders:8}
    }));
    workDays.push({...workDays[0],id:'hidden',contact:{id:'gone',name:'停用'},result:'不可见的配方'});
    workDays.push({...workDays[0],id:'other',shop:{...workDays[0].shop,storeId:'other'},result:'其他店的配方'});
    myCharacters.push({id:'a',name:'小壹',workDays,workChanges:[{id:'cafe',action:'创业',at:Date.now(),owner:'a',job:'咖啡师',own:true,place:'小岛咖啡',level:1,title:'创业'}]});
 });
 const d=page.locator('#gyWorldJournalDialog'),list=d.locator('[data-works]'),search=d.getByLabel('搜索本店作品');
 async function open(){
    await page.evaluate(()=>gyOpenSerial());
    await d.getByText('生活',{exact:true}).click();
    await d.locator('#mode').selectOption('role:a');
    await d.locator('summary').filter({hasText:'本店作品'}).click();
 }
 await open();
 await list.getByText('查看更多作品').click();
 assert.equal(await list.locator('.note').count(),7);
 assert.doesNotMatch(await list.innerText(),/今日来客/);
 await search.fill('桂花');assert.equal(await list.locator('.note').count(),2);
 await search.fill('森林');
 await list.getByText('设为招牌').click();
 await list.getByText('取消招牌').waitFor();
 const use=d.getByLabel('经营时参考这件招牌');
 assert.equal(await use.isChecked(),false);
 await use.check();
 await d.getByText('下次经营时生效。').waitFor();
 await page.reload();await page.waitForFunction(()=>window.__guyuBooted);await open();
 await list.getByText('取消招牌').waitFor();
 assert(await use.isChecked());
 assert.match(await list.locator('.note').first().innerText(),/松针拿铁/);
 await list.locator('.note').nth(1).evaluate(el=>el.scrollIntoView({block:'center'}));
 await page.screenshot({path:'文档/世界招牌创作-实装.png'});
 await list.getByText('换为招牌').first().click();
 await list.getByText(/招牌 · 2026-12-7/).waitFor();
 assert.equal(await use.isChecked(),false);
 await list.getByText('取消招牌').click();
 await d.getByText('已取消招牌。').waitFor();
 await list.getByText(/查看日记/).first().click();
 await d.getByText(/今日来客 12 人/).waitFor();
 await d.locator('header button').click();
 await d.locator('summary').filter({hasText:'本店作品'}).click();
 await list.getByText('设为招牌').first().click();
 await use.check();
 await d.getByText('下次经营时生效。').waitFor();
 await page.evaluate(()=>{
    window.getApiMain=()=>({key:'fixture'});
    window.callChatCompletionAPI=async(_,ms)=>(window.source=JSON.parse(ms[1].content).店铺.本店招牌,{choices:[{message:{content:JSON.stringify({
        title:'小店手记',story:'设计了一张杯贴。',result:'手写杯贴\n经营事件 · 新配方',visitors:8,orders:4
    })}}]});
 });
 await d.locator('[data-decide]').click();
 await d.getByText(/今日来客 8 人/).waitFor();
 assert.equal(await page.evaluate(()=>source),'橙香拿铁\n橙皮擦过杯口，奶泡上撒一层肉桂。');
 await d.getByText(/创作参考 · 2026-12-7/).waitFor();
 await d.locator('header button').click();
 await d.locator('summary').filter({hasText:'本店作品'}).click();
 await list.getByText(/手写杯贴/).waitFor();
 assert.equal(await list.getByText(/手写杯贴/).textContent(),'手写杯贴\n经营事件 · 新配方');
 console.log('PASS shop works, legacy text, search, pagination, pin, reload, replace, clear and diary');
}finally{await browser.close()}
