import assert from 'node:assert/strict';
import path from 'node:path';
import {chromium} from 'playwright';
import {fileUrl,launchBrowser} from './_launch.mjs';

const browser=await launchBrowser(chromium);
try {
    const context=await browser.newContext({viewport:{width:390,height:820}});
    const app=await context.newPage(), web=await context.newPage();
    await app.route(/^https?:/,r=>r.abort());
    await web.route('**/*',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<body>选择商品</body>'}));
    await web.goto('https://pay.meituan.com/');
    await app.exposeFunction('runInMealPage',async code=>{
        await web.evaluate(code);
        return web.title();
    });
    await app.goto(fileUrl(path.resolve('index.html')));
    await app.waitForFunction(()=>window.gysPdd && window.gyShoppingCard);
    await app.evaluate(()=>{
        myCharacters.push({id:'meal-test',name:'测试角色',avatarEmoji:'云'});
        window.shows=0;
        window.plus={nativeUI:{toast:console.log},webview:{create(url,id,opts){
            window.buttons=opts.titleNView.buttons;
            let title='';
            return window.testWeb={
                getURL:()=> 'https://pay.meituan.com/',
                evalJS:code=>runInMealPage(code).then(t=>title=t),
                getTitle:()=>title,addEventListener(name,fn){if(name==='close')this.onClose=fn},show(){shows++},hide(){},close(){}
            };
        }}};
        GYS.open('pdd','to');
        gysPdd.realMeal();
        Array.from(document.querySelectorAll('.gys-sheet [data-i]')).find(el=>el.textContent==='测试角色').click();
    });
    await app.waitForFunction(()=>window.buttons);
    await app.evaluate(()=>buttons[1].onclick());
    assert.equal(await app.evaluate(()=>globalChats['meal-test']?.length||0),0);
    await web.evaluate(()=>{
        document.body.innerHTML='<div>支付订单</div><div>交易剩余时间14:55</div><div id="total">¥20.98</div><div>样例面馆 -123456780000</div><button>确认交易</button>';
        document.querySelector('button').onclick=()=>window.paid=true;
    });
    const card=app.locator('[data-gy-order-ref]').first();
    await card.waitFor({timeout:12000});
    assert.match(await card.innerText(),/20.98/);
    assert.match(await card.innerText(),/样例面馆/);
    await app.evaluate(()=>gyOrderCard.importCashier('meal-test',testWeb));
    assert.equal(await app.evaluate(()=>globalChats['meal-test'].filter(m=>m.type==='realOrder').length),1);
    await card.getByText('去付款').click({timeout:5000});
    await app.waitForFunction(()=>shows===2);
    assert.equal(await web.evaluate(()=>!!window.paid),false);
    await web.evaluate(()=>document.querySelector('#total').textContent='¥30.98');
    await app.evaluate(()=>buttons[0].onclick());
    await card.getByText('结果待核实').waitFor({timeout:5000});
    assert.equal(await card.getByText('去付款').count(),0);
    await web.evaluate(()=>{
        document.querySelector('#total').textContent='¥20.98';
        document.querySelector('button').outerHTML='<div>支付成功</div>';
    });
    await card.getByText('核对状态').click({timeout:5000});
    await card.getByText('已付款').waitFor({timeout:5000});
    await app.evaluate(()=>testWeb.onClose());
    assert.equal(await card.getByText('去付款').count(),0);
    assert.match(await card.innerText(),/已付款/);
    await web.evaluate(()=>{
        document.body.innerHTML='<div>支付订单</div><div>交易剩余时间12:10</div><div>¥22.00</div><div>三米粥铺 -123456780001</div><button>确认交易</button>';
        document.querySelector('button').onclick=()=>window.paid=true;
    });
    await app.evaluate(()=>{
        gyShoppingCard.openTakeout('粥');
        if(gyShoppingCard.continueMeal(-1,'meal-test'))throw Error('stale page');
        if(!gyShoppingCard.continueMeal(1,'meal-test'))throw Error('handoff failed');
    });
    await app.waitForFunction(()=>globalChats['meal-test'].filter(m=>m.type==='realOrder').length===2);
    assert.equal(await web.evaluate(()=>!!window.paid),false);
    console.log('PASS PDD manual checkout, automatic chat card, duplicate suppression, amount change and no payment click');
} finally {await browser.close()}
