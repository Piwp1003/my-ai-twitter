import assert from 'node:assert/strict';
import path from 'node:path';
import {chromium} from 'playwright';
import {fileUrl,launchBrowser} from './_launch.mjs';

const browser=await launchBrowser(chromium);
try {
    const page=await browser.newPage({viewport:{width:390,height:810}});
    await page.route(/^https?:/,r=>r.abort());
    await page.goto(fileUrl(path.resolve('index.html')));
    await page.waitForFunction(()=>window.gyOrderCard&&typeof switchMainView==='function');
    await page.evaluate(async()=>{
        myCharacters.push({id:'role-10',name:'云昭',persona:'植物学家',avatarEmoji:'云'});
        currentChatSessionId='role-10';
        switchMainView('chat');
        window.testOrderCalls={create:0,checkout:0,status:0};
        window.testOrderState='pending';
        window.testOrderAmount=4250;
        window.testOrderQuote={subtotal:4000,packaging:100,delivery:500,discount:350};
        window.testExpires=Date.now()+1800000;
        const result=()=>({orderId:'sandbox-1',state:testOrderState,cents:testOrderAmount,expiresAt:testExpires,quote:testOrderQuote});
        gyOrderCard.register('外卖示例',{
            demo:true,
            async create(order){testOrderCalls.create++;if(order.id==='timeout-1')throw Error('timeout');return result()},
            async status(){testOrderCalls.status++;return result()},
            async openCheckout(){
                testOrderCalls.checkout++;
                await new Promise(resolve=>window.releaseCheckout=resolve);
            }
        });
        window.orderRequest={id:'request-1',platform:'外卖示例',sessionId:'role-10',roleId:'role-10',cents:4250,merchant:'街角食堂',items:'番茄牛腩饭 × 1'};
        await Promise.all([gyOrderCard.submit(orderRequest),gyOrderCard.submit(orderRequest)]);
    });
    const card=page.locator('[data-gy-order-ref="request-1"]');
    await card.getByText('待付款').waitFor();
    assert.match(await card.locator('dl').textContent(),/商品金额¥40.00包装费¥1.00配送费¥5.00优惠−¥3.50/);
    assert.equal(await card.count(),1);
    assert.deepEqual(await page.evaluate(()=>testOrderCalls),{create:1,checkout:0,status:0});
    if(process.argv.includes('--preview'))await card.screenshot({path:'文档/聊天付款卡片预览.png'});
    await card.getByRole('button',{name:'去付款'}).click();
    await page.waitForFunction(()=>testOrderCalls.checkout===1);
    await card.getByText('待付款').waitFor();
    await card.getByText('返回谷雨后会核对付款状态。').waitFor();
    if(process.argv.includes('--preview'))await card.screenshot({path:'文档/付款回跳卡片预览.png'});
    await page.evaluate(()=>{
        testOrderState='paid';
        document.dispatchEvent(new Event('resume'));
        document.dispatchEvent(new Event('newintent'));
        releaseCheckout();
    });
    await card.getByText('已付款').waitFor();
    assert.equal(await card.getByRole('button',{name:'去付款'}).count(),0);
    assert.deepEqual(await page.evaluate(()=>testOrderCalls),{create:1,checkout:1,status:2});
    await page.evaluate(async()=>{
        testOrderState='pending';testOrderAmount=4250;
        await gyOrderCard.submit({...orderRequest,id:'timeout-1'});
        await gyOrderCard.submit({...orderRequest,id:'timeout-1'});
        await gyOrderCard.submit({...orderRequest,id:'expired-1'});
    });
    const unknown=page.locator('[data-gy-order-ref="timeout-1"]');
    await unknown.getByText('结果待核实').waitFor();
    assert.equal(await page.evaluate(()=>testOrderCalls.create),3);
    await page.evaluate(()=>{testOrderAmount=4500});
    await page.locator('[data-gy-order-ref="expired-1"]').getByRole('button',{name:'去付款'}).click();
    await page.locator('[data-gy-order-ref="expired-1"]').getByText('结果待核实').waitFor();
    assert.equal(await page.evaluate(()=>testOrderCalls.checkout),1);
    await page.evaluate(async()=>{
        testOrderAmount=4250;testExpires=Date.now()-1000;
        await gyOrderCard.submit({...orderRequest,id:'past-123'});
    });
    await page.locator('[data-gy-order-ref="past-123"]').getByText('已过期').waitFor();
    assert.equal(await page.locator('[data-gy-order-ref="past-123"]').getByRole('button',{name:'去付款'}).count(),0);
    await page.evaluate(async()=>{
        testExpires=Date.now()+60000;
        await gyOrderCard.submit({...orderRequest,id:'fee-change-1'});
        testOrderQuote={subtotal:4000,packaging:100,delivery:600,discount:450};
    });
    const changed=page.locator('[data-gy-order-ref="fee-change-1"]');
    await changed.getByRole('button',{name:'去付款'}).click();
    await changed.getByText('平台费用明细已变化，请核对原订单。').waitFor();
    assert.match(await changed.locator('dl').textContent(),/配送费¥5.00/);
    assert.equal(await page.evaluate(()=>testOrderCalls.checkout),1);
    await page.evaluate(async()=>{
        testOrderQuote={subtotal:4000,packaging:100,delivery:600,discount:350};
        await gyOrderCard.submit({...orderRequest,id:'bad-fee-1'});
        testOrderQuote={subtotal:4000,packaging:100,delivery:500,discount:350};
    });
    const bad=page.locator('[data-gy-order-ref="bad-fee-1"]');
    await bad.getByText('平台未返回可核对的费用明细。').waitFor();
    assert.equal(await bad.getByRole('button',{name:'去付款'}).count(),0);
    const ledgerRows=()=>page.evaluate(()=>new Promise((resolve,reject)=>{
        const open=indexedDB.open('gyRealLedger',1);
        open.onupgradeneeded=()=>open.result.createObjectStore('bills',{keyPath:['platform','id']});
        open.onerror=()=>reject(open.error);
        open.onsuccess=()=>{const db=open.result,tx=db.transaction('bills'),read=tx.objectStore('bills').getAll();tx.oncomplete=()=>{db.close();resolve(read.result)}};
    }));
    assert.deepEqual(await ledgerRows(),[]);
    await page.evaluate(async()=>{
        const receipt=(order,key,extra={})=>({orderId:'provider-'+order.id,state:'paid',cents:order.cents,
            receipt:{orderId:'provider-'+order.id,platform:'支付宝',transactionId:key,cents:order.cents,paidAt:Date.now(),...extra}});
        gyOrderCard.register('回执测试',{
            async create(order){return {orderId:'provider-'+order.id,state:'pending',cents:order.cents,expiresAt:Date.now()+60000,quote:testOrderQuote}},
            async status(order){
                return order.id==='invalid-1'?receipt(order,'txn-bad-1',{orderId:'someone-else'}):receipt(order,'txn-real-1');
            },
            async openCheckout(){}
        });
        window.receiptRequest={...orderRequest,platform:'回执测试',id:'receipt-1'};
        await gyOrderCard.submit(receiptRequest);
        await gyOrderCard.submit({...receiptRequest,id:'invalid-1'});
        await gyOrderCard.submit({...receiptRequest,id:'reused-1'});
    });
    const recorded=page.locator('[data-gy-order-ref="receipt-1"]');
    await page.evaluate(()=>{
        window.fixturePaid=false;
        gyOrderCard.register('回执测试',{
            async create(){throw Error('unexpected')},
            async status(order){
                if(order.id==='receipt-1'&&!fixturePaid)return {orderId:'provider-'+order.id,state:'pending',cents:order.cents,expiresAt:Date.now()+60000,quote:testOrderQuote};
                const receiptOrderId=order.id==='invalid-1'?'someone-else':'provider-'+order.id;
                return {orderId:'provider-'+order.id,state:'paid',cents:order.cents,
                    receipt:{orderId:receiptOrderId,platform:'支付宝',transactionId:'txn-real-1',cents:order.cents,paidAt:Date.now()}};
            },
            async openCheckout(){window.fixtureCheckout=true}
        });
    });
    await recorded.getByRole('button',{name:'去付款'}).click();
    await page.waitForFunction(()=>window.fixtureCheckout===true);
    assert.equal(await page.getByText('小荷包',{exact:false}).count(),0);
    assert.equal(await page.getByRole('dialog',{name:'选择付款方式'}).count(),0);
    await page.evaluate(()=>{
        fixturePaid=true;
        document.dispatchEvent(new Event('resume'));
        document.dispatchEvent(new Event('visibilitychange'));
    });
    await recorded.getByText('已记入现实账本').waitFor();
    if(process.argv.includes('--preview'))await recorded.screenshot({path:'文档/聊天订单付款后入账预览.png'});
    const invalid=page.locator('[data-gy-order-ref="invalid-1"]');
    await invalid.getByRole('button',{name:'核对状态'}).click();
    await invalid.getByText('等待可对账的付款回执').waitFor();
    const reused=page.locator('[data-gy-order-ref="reused-1"]');
    await reused.getByRole('button',{name:'核对状态'}).click();
    await reused.getByText('实付回执与账本冲突，请核对原账单').waitFor();
    let records=await ledgerRows();
    assert.equal(records.length,1);
    assert.equal(records[0].cents,4250);
    assert.equal(records[0].merchant,'街角食堂');
    const timestamp=records[0].time;
    await page.evaluate(()=>switchMainView('realLedger'));
    const panel=page.locator('#gyBillPreview');
    await panel.locator('input[type=file]').setInputFiles({
        name:'fixture.csv',mimeType:'text/csv',
        buffer:Buffer.from('交易时间,收/支,交易对方,交易状态,交易订单号,金额(元)\n'+timestamp+',支出,账单商户,交易成功,txn-real-1,42.50')
    });
    await panel.locator('ol input').evaluate(el=>el.checked=true);
    await panel.locator('[data-save]').evaluate(el=>el.click());
    await page.waitForFunction(()=>document.querySelector('#gyBillPreview p[role=status]').textContent.includes('重复 1 笔'));
    records=await ledgerRows();
    assert.equal(records.length,1);
    assert.equal(records[0].merchant,'账单商户');
    await page.evaluate(()=>{
        globalChats['role-10'].push({sender:'system',gyMcp:1,timestamp:Date.now(),text:'<span class="gymcp-sys" onclick="ignored()">🧰 测试 查了一下「guyu_takeout_browser」</span>'});
        renderChatMessages();
    });
    assert.equal(await page.locator('.chat-system-msg .gymcp-sys').last().innerText(),'🧰 测试 查了一下「美团外卖」');
    const mealResult=await page.evaluate(async()=>{
        let creates=0;
        const fees={subtotal:1768,delivery:70,discount:442,packaging:260,discountIncluded:true};
        let addressReady=false,minimumMet=false;
        const request={id:'meal-first',sessionId:'role-10',merchant:'面馆',dish:'牛肉面',instruction:'帮我点个外卖',check(){}};
        const offline=await gyOrderCard.orderMeal(request);
        gyOrderCard.register('美团外卖',{
            async quoteMeal(){return {...request,quantity:1,quoteId:'quote-first',addressReady,minimumMet,matchesRequest:true,manualPayment:true,expiresAt:Date.now()+60000,cents:2098,quote:fees}},
            async create(o){creates++;if(o.quoteId!=='quote-first') throw Error();return {state:'pending',orderId:'order-first',cents:2098,expiresAt:Date.now()+60000,quote:fees}},
            async status(){},async openCheckout(){}
        });
        const missingAddress=await gyOrderCard.orderMeal(request);
        addressReady=true;
        const tooSmall=await gyOrderCard.orderMeal(request);
        minimumMet=true;
        const invalidFee=fees.discountIncluded;
        fees.discountIncluded=false;
        const doubleDiscount=await gyOrderCard.orderMeal(request);
        fees.discountIncluded=invalidFee;
        const follow=await gyOrderCard.orderMeal({...request,confirmMeal:true});
        if(follow!=='declined'||creates)throw Error('unexpected submission');
        const over=await gyOrderCard.orderMeal({...request,limits:{maxCents:2097}});
        const avoid=await gyOrderCard.orderMeal({...request,limits:{maxCents:2098,avoid:'花生、牛肉'}});
        const declined=await gyOrderCard.orderMeal({...request,limits:{maxCents:2098,avoid:'花生'}});
        if(over!=='budget_exceeded'||avoid!=='dietary_review'||declined!=='dietary_review'||creates)throw Error('meal plan gate failed');
        const status=await gyOrderCard.orderMeal({...request,limits:{maxCents:2098}});
        await gyOrderCard.orderMeal({...request,id:'meal-second'}).catch(()=>{});
        return {offline,missingAddress,tooSmall,doubleDiscount,status,creates};
    });
    assert.deepEqual(mealResult,{offline:'quote_unverified',missingAddress:'address_required',tooSmall:'below_minimum',doubleDiscount:'quote_unverified',status:'payment_card',creates:1});
} finally {await browser.close()}
console.log('PASS chat order card, order safeguards, paid receipt matching and CSV reconciliation');
