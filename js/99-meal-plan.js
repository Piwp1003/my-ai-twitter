// Device-local schedules. Never arm a plan from a chat message or a model response.
(() => {
    'use strict';
    const prefix = 'gy.mealPlan.v1.';
    const load = id => {
        try {
            const p = JSON.parse(localStorage.getItem(prefix + id));
            if (p && /^([01]\d|2[0-3]):[0-5]\d$/.test(p.time) &&
                Number.isInteger(p.limit) && p.limit >= 100 && p.limit <= 999900 &&
                typeof p.avoid === 'string' && typeof p.revision === 'string') return p;
        } catch {}
        return null;
    };
    function open(id) {
        const role = myCharacters.find(c => String(c.id) === String(id));
        if (!role) return;
        const prev = load(id);
        const d = document.createElement('dialog');
        d.style.cssText = 'color-scheme:light dark;width:min(380px,92vw);max-height:85vh;overflow:auto;box-sizing:border-box;border:0;border-radius:18px;padding:20px;margin:auto;font:15px/1.55 system-ui';
        d.innerHTML = `<form style="display:grid;gap:13px">
          <strong style="font-size:18px"></strong>
          <label><input name="enabled" type="checkbox"> 每天主动提醒我吃饭</label>
          <label>用餐时间 <input name="mealTime" type="time" required></label>
          <label>每单上限（含打包和配送） ¥ <input name="budget" type="number" style="width:90px" min="1" max="9999" step="0.01" required></label>
          <label>忌口或不想吃的食材<input name="avoid" maxlength="100" placeholder="例如 花生、香菜" style="display:block;width:100%;box-sizing:border-box;padding:10px"></label>
          <label><input name="autoOrder" type="checkbox"> 到点允许角色提交真实待付订单</label>
          <small>仅本机前台运行，错过 5 分钟不补单。需安卓 App、美团已登录并选好地址、角色有 MCP 美团网页权限。预算与忌口会发给所选模型。有忌口需逐单核对，菜名无法确认全部配料。付款始终由你确认。</small>
          <div style="display:flex;gap:10px"><button type="button" style="padding:10px 16px">取消</button><button type="submit" style="flex:1;background:#ffcc32;color:#312409;border:0;border-radius:18px">保存安排</button></div>
        </form>`;
        const f = d.querySelector('form'), e = f.elements;
        d.querySelector('strong').textContent = role.name + ' · 主动点餐';
        e.enabled.checked = prev?.enabled === true;
        e.mealTime.value = prev?.time || '12:00';
        e.budget.value = (prev?.limit || 3000) / 100;
        e.avoid.value = prev?.avoid || '';
        e.autoOrder.checked = e.enabled.checked && prev?.auto === true;
        e.enabled.onchange = () => {
            e.autoOrder.disabled = !e.enabled.checked;
            if (!e.enabled.checked) e.autoOrder.checked = false;
        };
        e.enabled.onchange();
        f.querySelector('button').onclick = () => d.close();
        d.onclose = () => d.remove();
        f.onsubmit = event => {
            event.preventDefault();
            if (!event.isTrusted) return;
            const enabled = e.enabled.checked, auto = enabled && e.autoOrder.checked;
            const time = e.mealTime.value, limit = Math.round(e.budget.valueAsNumber * 100), avoid = e.avoid.value.trim();
            if (auto && !confirm(`允许${role.name}每天 ${time} 按美团当前地址提交一笔真实订单？\n总价不超过 ¥${(limit/100).toFixed(2)}。不自动付款。\n${avoid ? '提交前将请你核对忌口。' : '提交前不再询问，请确认收货地址。'}`)) return;
            try {
                localStorage.setItem(prefix + id, JSON.stringify({enabled, auto, time, limit, avoid, revision:String(Date.now())}));
            } catch { alert('设置保存失败，请检查本机存储'); return; }
            d.close();
            window.GYS?.repaint('pdd');
        };
        document.body.appendChild(d);
        d.showModal();
    }
    function say(role, text) {
        const chat = globalChats[role.id] ||= [];
        chat.push({sender:role.id, text, timestamp:Date.now(), readBy:[]});
        saveAllData();
        if (String(currentChatSessionId) === String(role.id)) renderChatMessages();
        else if (typeof appToast === 'function') appToast(role.name + '：' + text);
    }
    function due(plan, date) {
        const [h,m] = plan.time.split(':').map(Number);
        const elapsed = date.getHours()*60 + date.getMinutes() - h*60 - m;
        return elapsed >= 0 && elapsed < 5;
    }
    let dispatch, busy = false, paused = false, generation = 0;
    document.addEventListener('pause', () => { paused = true; generation++; });
    document.addEventListener('resume', () => { paused = false; });
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') generation++;
    });
    async function tick() {
        if (busy || paused || document.visibilityState !== 'visible' || typeof myCharacters === 'undefined') return;
        busy = true;
        try {
            for (const role of myCharacters) {
                const id = String(role.id), p = load(id), now = new Date();
                if (p?.enabled !== true || !due(p,now)) continue;
                const day = [now.getFullYear(),now.getMonth()+1,now.getDate()].join('-');
                const key = prefix + 'run.' + id;
                if (localStorage.getItem(key) === day) continue;
                localStorage.setItem(key,day);
                if (p.auto !== true) {
                    say(role,'到饭点啦，今天想吃什么？需要我挑的话，跟我说“帮我点个外卖”就好。');
                    continue;
                }
                say(role,'到饭点了，我来看看今天能给你点些什么。');
                const start = generation;
                const active = () => {
                    const current = load(id);
                    return generation === start && !paused && document.visibilityState === 'visible' &&
                        current?.enabled === true && current.auto === true && current.revision === p.revision &&
                        due(p,new Date()) && myCharacters.includes(role) && localStorage.getItem(key) === day;
                };
                let result;
                try {
                    result = await dispatch?.(id,day,p,active);
                } catch { result = 'order_unconfirmed'; }
                if (result === 'payment_card' && typeof appToast === 'function') {
                    appToast(role.name + ' 的待付款卡片已发到私聊，请核对后付款');
                }
                if (result !== 'payment_card' && myCharacters.includes(role)) {
                    say(role, ({
                        budget_exceeded:'加上打包和配送费就超预算了，我没提交。',
                        dietary_review:'这份餐的配料还需要核对，我没提交。',
                        address_required:'需要先去美团选好收货地址，这次没下单。',
                        below_minimum:'没找到合适的起送搭配，我没下单。',
                        switch_blocked:'这家店没选到合适的餐，也没能切换店铺，我没下单。',
                        pair_changed:'配餐或购物车有变化，请先核对，我没提交。',
                        not_meal:'只找到赠品或加购配料，没有下单。',
                        menu_budget:'这批餐品单价或起送价都超过预算了，我没下单。',
                        menu_avoid:'这批菜名都含有你设置的忌口，我没下单。',
                        menu_limits:'这批餐品都超预算或包含忌口，我没下单。',
                        cart_occupied:'购物车已有商品，我没有修改或提交。',
                        dish_missing:'没能在菜单里唯一匹配这道菜，本轮未加购。',
                        quantity_required:'需要多份起购，我没有自动增加数量。',
                        add_missing:'没找到这份餐的加购按钮，本轮未下单。',
                        add_unverified:'没能确认加购数量，请检查购物车，避免重复添加。',
                        spec_required:'没能核实可选规格或价格，本轮未下单。',
                        checkout_unverified:'没有核对到完整的结算明细，请检查地址、费用与支付方式。本轮未下单。',
                        page_closed:'美团页面关闭或切换了，没读完菜单，这次没有下单。',
                        store_not_open:'没能打开店铺，这次没有下单。',
                        store_unverified:'没能核对美团店名，这次没有下单。',
                        menu_unreadable:'没有读到店里的菜品，这次没有下单。',
                        store_choice_failed:'没能选定店铺，这次没有下单。',
                        meal_choice_failed:'没能识别选餐结果，这次没有下单。',
                        no_dish:'这次没找到合适的餐，先不下单了。',
                        unavailable:'还不能代点，请检查安卓 App、模型和角色的 MCP 美团网页权限。',
                        quote_unverified:'没核对好结算信息，我没提交。'
                    })[result] || '这次没能确认订单结果，请先查看美团订单，避免重复下单。');
                }
                break;
            }
        } finally { busy = false; }
    }
    const run = () => {
        const job = navigator.locks ? navigator.locks.request('gy-meal-plan',{ifAvailable:true},lock=>lock && tick()) : tick();
        job.catch(err=>console.warn('主动点餐未完成',err));
    };
    setInterval(run,30000);
    document.addEventListener('visibilitychange',run);
    window.gyMealPlan = Object.freeze({open,load,connect(fn){dispatch ||= fn}});
})();
