import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import assert from 'node:assert/strict';

const browser=await launchBrowser(chromium);
try {
    const page=await browser.newPage({viewport:{width:390,height:852}});
    page.setDefaultTimeout(6000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('dialog',d=>d.dismiss());
    await page.route(/^https?:/,r=>r.abort());
    const open=async(phone=false)=>{
        await page.goto(fileUrl(process.cwd()+'/index.html'),{timeout:30000});
        await page.waitForFunction(()=>window.__guyuBooted && window.gyOpenControlCenter,null,{timeout:20000});
        await page.evaluate(async phone=>{
            if(phone){gyPmSet(true,true);await gyPmHomeLoad();gyPmUnlock();gyPmOpen('set');}
            else switchMainView('settings');
        },phone);
        await page.locator('#gsdQuery').waitFor();
    };
    const query=page.locator('#gsdQuery');
    const jump=async(q,id)=>{
        await query.fill(q);
        await page.locator('[data-jump="'+id+'"]').click();
        await page.locator('#'+id).waitFor();
        await page.locator('#view-settings .gsd-highlight').first().waitFor();
    };
    const back=async()=>{
        await page.evaluate(()=>settingsBack());
        await query.waitFor();
    };
    const values=()=>page.evaluate(()=>[gyChatReplyMode,chatReplyStyleMode,chatTimeSepEnabled,chatTimeSepMin,
        showStatusInChat,showStatusInPosts,showStatusInComments,showStatusInDiary,aliveSettings.allowFirstImpressions]);
    await open();
    assert.deepEqual(await values(),['auto','limited',true,5,false,true,true,true,false]);
    assert.deepEqual(await page.locator('.gsd-heading:visible').allTextContents(),['智能与演绎','生活与世界','体验与外观','数据与系统']);
    await page.getByRole('button',{name:'收藏对话与生成',exact:true}).click();
    await query.fill('状态栏');
    for(const where of ['Chat','Posts','Comments','Diary']){
        assert(await page.locator('[data-jump="showStatusIn'+where+'"]').isVisible());
    }
    assert(await page.locator('[data-jump="autoRenderStatusChips"]').isVisible());
    await page.getByRole('button',{name:'收藏聊天状态栏',exact:true}).click();
    await page.locator('.gsd-modes button').last().click();
    assert.equal(await page.locator('#setIndex .set-entry:visible').count(),1);
    assert.equal(await page.locator('#gsdMatches [data-jump]').count(),1);
    await query.fill('没有这种设置');
    await page.locator('#gsdEmpty').waitFor();
    await jump('误解','aliveFirstImpressions');
    await page.evaluate(()=>document.getElementById('aliveFirstImpressions').click());
    await back();
    assert.equal(await query.inputValue(),'误解');
    await jump('手动回复','gyChatReplyModeSel');
    await page.selectOption('#gyChatReplyModeSel','manual');
    assert.deepEqual((await values()).slice(0,2),['manual','limited']);
    await back();
    await jump('回复长度','chatReplyStyleModeSelect');
    await page.selectOption('#chatReplyStyleModeSelect','classic');
    await back();
    await jump('时间分隔','chatTimeSepEnabled');
    await page.evaluate(async()=>{
        document.getElementById('chatTimeSepMin').value='13';
        for(const id of ['chatTimeSepEnabled','showStatusInChat','showStatusInDiary','showStatusInPosts']){
            document.getElementById(id).click();
        }
        saveSettings();
        await saveAllData({immediate:true});
    });
    const expected=['manual','classic',false,13,true,false,true,false,true];
    assert.deepEqual(await values(),expected);
    await page.setViewportSize({width:1440,height:1000});
    await open(true);
    assert.deepEqual(await values(),expected);
    await page.locator('.gsd-modes button').last().click();
    assert.equal(await page.locator('button.gsd-pin[aria-pressed=true]:visible').count(),2);
    await jump('状态栏','showStatusInChat');
    assert(await page.isChecked('#showStatusInChat'));
    assert.equal(await page.inputValue('#chatTimeSepMin'),'13');
    assert(!await page.isChecked('#chatTimeSepEnabled'));
    await page.evaluate(async()=>{
        document.getElementById('showStatusInChat').click();
        await saveAllData({immediate:true});
    });
    await back();
    for(const [q,id] of [['偏差','aliveFirstImpressions'],['CSS','globalCSSInput'],['预算','worldbookCharBudgetInput'],['时间分隔','chatTimeSepEnabled'],['动作与心理','allowActionTags'],['日程过期','enableScheduleAutoCheck'],['系统推送','enableBrowserNotifications']]){
        await jump(q,id);
        await back();
    }
    await page.evaluate(()=>gyPmSet(false,true));
    await open();
    expected[4]=false;
    assert.deepEqual(await values(),expected);
    await page.setViewportSize({width:320,height:740});
    await page.locator('.gsd-modes button').last().click();
    await page.getByRole('button',{name:'收藏聊天状态栏',exact:true}).click();
    await page.getByRole('button',{name:'收藏对话与生成',exact:true}).click();
    await page.locator('#gsdEmpty').waitFor();
    await page.locator('.gsd-modes button').first().click();
    assert(await page.locator('#setIndex').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    assert.deepEqual(errors,[]);
    console.log('PASS settings groups, search, favorites, navigation, shared controls and persisted values in both modes');
} finally {await browser.close()}
