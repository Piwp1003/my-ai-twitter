# 谷雨淘宝后台查询

桌面版谷雨可以通过本地 MCP 让独立的 Playwright 浏览器查询淘宝并查看商品。查询结果进入角色私聊的商品推荐卡，用户点击卡片后在自己的淘宝页面确认商品。

## 本机接入

需要 Node.js 20 或以上，以及 Microsoft Edge。先在仓库根目录安装依赖。

```powershell
npm install --prefix shopping-mcp
```

在桌面版「我的 MCP」添加本地服务器。命令填 `node`，参数单独一行填仓库里 `shopping-mcp/server.mjs` 的绝对路径。Windows 示例：

```text
D:\MyTwitterAI\克劳德神了\shopping-mcp\server.mjs
```

点「测试连接」，启用「淘宝后台搜索商品」和「淘宝后台查看商品」。在角色私聊里发送「帮我在淘宝找一条 USB-C 数据线，发商品卡」。测试连接只验证 MCP 握手和工具清单，搜索才会启动浏览器。

浏览器默认使用独立配置目录。渠道返回需要登录或验证时，在弹出的电脑浏览器中完成操作，再回谷雨重新发起查询。登录信息由独立浏览器配置保存。也可以在 MCP 环境变量中用 `GUYU_SHOPPING_BROWSER=chrome` 选择本机 Chrome，或用 `GUYU_SHOPPING_ISOLATED=1` 为本次进程建立临时配置。无界面的单次验收可另加 `GUYU_SHOPPING_HEADLESS=1`。

## 查询工具

| 工具 | 参数 | 结果 |
| --- | --- | --- |
| `gy_shopping_search` | `platform: "taobao"`、`query` | 最多八项包含标题和商品直链的结果，能识别单一人民币页面价时附上分值 |
| `gy_shopping_inspect` | `platform: "taobao"`、搜索返回的 `url` | 同一商品的页面标题和直链 |

工具用 `structuredContent.status` 区分可确认结果、需要登录、需要验证、未识别页面和浏览器故障。浏览代码只打开搜索和商品详情页。这个进程通过桌面版 stdio 连接，预留给多人或手机独立使用的云端账户隔离和授权接入仍待实现。

```powershell
node ./_开发测试/shopping-taobao-mcp-test.mjs
node ./_开发测试/shopping-taobao-mcp-test.mjs --browser
```

后一项用本机浏览器加载模拟页面，覆盖 DOM 读取和跳转，连接真实淘宝需单独验证。
