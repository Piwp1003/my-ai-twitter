import json
from collections import Counter
from pathlib import Path

root=Path(__file__).resolve().parents[1]
m=json.loads((root/'文档/界面改版-分类清单.json').read_text(encoding='utf-8'))
features=m['features']
counts=Counter(f['status'] for f in features)
remaining=[f for f in features if f['status']=='needs-specific']
core_remaining=[('view-home','主页 / 动态流'),('view-theater','TA 们在做什么'),('view-tabloid','瓜条来咯'),('view-profile','个人主页'),('view-post-detail','帖子详情'),('view-following-list','关注列表'),('view-search','搜索结果'),('view-tag','标签动态'),('view-notifications','通知中心'),('view-mobile-trends','话题广场'),('view-character-center','角色中心')]
core_adapted=[('view-mini-hub','小功能首页'),('view-settings','设置首页'),('view-chat','聊天'),*[(v,{'view-memory-hub':'记忆总览','view-ai-enhance':'AI 增强','view-worldbook':'世界书','view-plugins':'插件管理','view-presets':'预设管理'}[v]) for v in m['extraSettingsViews']]]
done=sum(counts[s] for s in ['adapted-shared','adapted-native','adapted-existing'])+len(m['settings'])+len(core_adapted)
todo=len(remaining)+len(core_remaining)
assert len({f['id'] for f in features})==len(features)
assert (done,todo)==(113,82)
lines=['# 蓝白界面改版：完成范围与待改清单','', '更新：2026-12-02。本地源码已接入；本清单统计内置独立页面，不统计用户插件、自建内容、确认弹窗和每个子标签。','', '## 数量','', '| 范围 | 已接入蓝白样式 | 待单独改版 |','| --- | ---: | ---: |',f'| 去重后非软件功能详情页 | {done-len(m["settings"])-len(core_adapted)} | {len(remaining)} |',f'| 设置详情页 | {len(m["settings"])} | 0 |',f'| 其余主页面 | {len(core_adapted)} | {len(core_remaining)} |',f'| 合计 | **{done}** | **{todo}** |','',f'另有 {counts["excluded-software"]} 个软件类入口按要求不改，不计入待改。{counts["alias"]} 个重复入口合并，不另算页面。','', '计数口径：功能清单含 183 个条目，扣除 13 个软件和 3 个别名，得到 167 个独立功能详情页；再加 9 个设置详情页、19 个未被功能详情覆盖的主页面，共 195 页。故事续写算故事的子页，势力成员/关系/总览算势力网的子页，通用功能容器不另计。此处“已接入”指本轮通用样式及此前确认的改版，非每个复杂子流程均重新设计。','', '## 本轮实现','', '- 小功能首页及搜索、分组、入口全部纯白，使用蓝色细线 SVG；首页收拢为 11 个主要入口，分组展开与搜索保留全部功能。','- 81 个通用功能页和 13 个原生表单/列表页复用蓝白样式，其中小约定完成原数据驱动的通用布局；心声另按确认的专用布局接入。','- 设置的 API、生成参数、交互、活人感、自动功能、注入管理、外观、通知、数据共 9 个详情页接入；记忆总览、AI 增强、世界书、插件、预设 5 个关联页接入。','- 信件入口归并到“信件与日记”；两套“全部开关”入口归并到设置的同一处；原深链接仍可使用。','- API 详情页下方新增“保存当前 API 配置”和备份列表，支持命名、改名、删除；点击备份选择目标并填入保存。','- API 备份覆盖主 API、副 API、向量记忆/资料库、生图、默认语音、语音转文字、通话朗读、各角色独立语音；保存地址、密钥、模型，语音来源保留适用的供应商参数。备份保存在本机，列表不显示密钥。不同用途的模型须由服务商支持。','', '云端 Worker、通知服务和 MCP 的鉴权属于不同协议，不把模型 API 密钥当作这些服务的令牌自动填入。','', '## 仍需单独设计的功能页（71 页）','', '这些页面包含阅读/创作、图像与媒体、关系图、日历、游戏、桌面挂件或主题预览。当前保留原业务界面；不把专用交互强行套进列表。以下是独立入口清单，部分页面可在之后成组设计。','']
groups={'hub_us':'关系与回顾','hub_with':'一起做与陪伴','hub_ta':'TA 的内容','hub_life':'生活与空间','hub_world':'动态与关系网','hub_custom':'外观、桌面与统计','other':'媒体、创作、游戏与其它'}
for group,label in groups.items():
    rows=[f for f in remaining if f['group']==group]
    if not rows: continue
    lines += [f'### {label}（{len(rows)} 页）','', '| 页面 | 入口 ID |','| --- | --- |']
    lines += [f'| {f["title"]} | `{f["id"]}` |' for f in rows]
    lines += ['']
lines += ['## 其它尚未改版的主页面（11 页）','', '| 页面 | 页面 ID |','| --- | --- |']
lines += [f'| {name} | `{ident}` |' for ident,name in core_remaining]
lines += ['', '## 软件类保留（13 个入口，不计待改）','', '、'.join(f['title'] for f in features if f['status']=='excluded-software')+'。','', '## 验证','', '- 94 个已接入的功能详情入口逐项打开，确认对应页面应用蓝白样式；详见《通用改版-逐页验证.json》。','- 小约定验证原数据创建、完成/奖励、历史、角色切换、聊天约定处理及设置；检查固定顶部和 320、360、768、1440 宽度。','- 检查 9 个设置详情页、5 个关联设置页，以及软件页面与同 ID 专用页面的排除。','- API 备份验证保存、文本转义、密钥不显示、8 类目标回填、角色/语音供应商参数、刷新持久化、删除和取消；测试只使用虚构地址及密钥，不请求模型服务。','- 小功能纯白检查覆盖页面容器、搜索及入口背景。','', '测试为隔离浏览器数据，不读取或更改日常浏览器中的用户配置。']
(root/'文档/界面改版完成与待改清单.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
print(json.dumps({'adapted':done,'remaining':todo,'remaining_features':len(remaining),'remaining_core':len(core_remaining),'excluded_software':counts['excluded-software']},ensure_ascii=False))
