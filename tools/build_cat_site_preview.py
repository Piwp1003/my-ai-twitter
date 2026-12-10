"""Package approved standalone previews with the cat theme. No production files/data."""
from pathlib import Path
import json
import re

ROOT = Path(__file__).resolve().parents[1]
DOC = ROOT / '文档'
# id, title, group, approved source, initial subview label (when needed)
PAGES = [
 ('today','今天与日程','生活与陪伴','今日统一页预览',''),
 ('together','一起陪伴','生活与陪伴','三页功能整合预览','一起陪伴'),
 ('daily','TA 的日常','生活与陪伴','三页功能整合预览','TA 的日常'),
 ('memories','回忆收藏','生活与陪伴','三页功能整合预览','回忆收藏'),
 ('movie','一起看电影','生活与陪伴','三页功能整合预览','一起看电影'),
 ('reading','一起阅读','生活与陪伴','三页功能整合预览','一起阅读'),
 ('coach','TA 是你的私教','生活与陪伴','三页功能整合预览','TA 是你的私教'),
 ('morning','晨昏陪伴','生活与陪伴','晨昏陪伴预览',''),
 ('weather','行程与天气','生活与陪伴','行程天气新版预览',''),
 ('world','家与世界','生活与陪伴','家与世界预览',''),
 ('house','小屋生活','生活与陪伴','小屋生活统一页预览',''),
 ('relationship','关系与相处记录','角色与关系','关系统一页预览',''),
 ('interaction','互动与心动','角色与关系','互动功能新版预览',''),
 ('character-looks','角色形象','角色与关系','角色形象统一页预览',''),
 ('dress','装扮与表现','角色与关系','装扮统一页预览',''),
 ('memory-book','记忆之书','写作与回忆','记忆之书预览',''),
 ('letters','信件与日记','写作与回忆','六页功能新版预览','信件与日记'),
 ('stories','故事与小说','写作与回忆','六页功能新版预览','故事'),
 ('user-diary','我的日记','写作与回忆','用户日记新版预览',''),
 ('write-letter','写一封信','写作与回忆','用户写信新版预览',''),
 ('role-diary','角色日记本','写作与回忆','角色日记本预览',''),
 ('now','此刻的世界','写作与回忆','六页功能新版预览','此刻'),
 ('profile-edit','我的资料','我的生活','我的资料页面设计预览',''),
 ('personas','人设切换','我的生活','我的资料页面设计预览','人设切换'),
 ('wallet','我的钱包与银行卡','我的生活','我的资料页面设计预览','钱包'),
 ('days','纪念日','我的生活','我的资料页面设计预览','纪念日'),
 ('calendar','我的日历','我的生活','我的资料页面设计预览','日历'),
 ('schedule','我的日程','我的生活','我的资料页面设计预览','日程'),
 ('period','经期记录','我的生活','我的资料页面设计预览','经期'),
 ('ledger','现实账本','我的生活','现实账本预览',''),
 ('float','悬浮窗','我的生活','天气悬浮窗样式预览',''),
 ('wechat','微信','软件与社区','微信软件新版预览',''),
 ('imessage','iMessage','软件与社区','iMessage新版预览',''),
 ('bubble','bubble','软件与社区','泡泡新版预览',''),
 ('music','网易云音乐与音乐盒','软件与社区','网易云音乐新版预览',''),
 ('coverflow','音乐立体封面墙','软件与社区','音乐立体封面墙预览',''),
 ('red','小红书','软件与社区','小红书新版预览',''),
 ('douban','豆瓣','软件与社区','豆瓣新版预览',''),
 ('douyin','抖音','软件与社区','抖音新版预览',''),
 ('community','社区','软件与社区','社区新版预览',''),
 ('games','游戏厅','软件与社区','统一游戏厅预览',''),
 ('phone','小手机模式','软件与社区','小手机模式新版预览',''),
 ('appearance','外观与主题','设置与管理','设置与数据统一改版预览','外观与主题'),
 ('generation','对话与生成','设置与管理','设置与数据统一改版预览','对话与生成'),
 ('context','注入内容管理','设置与管理','设置与数据统一改版预览','注入内容管理'),
 ('notice-cloud','通知与云端','设置与管理','设置与数据统一改版预览','通知与云端'),
 ('data','分模块导出','设置与管理','设置与数据统一改版预览','分模块导出'),
 ('import','导入中心','设置与管理','设置与数据统一改版预览','导入中心'),
 ('help','帮助与客服','设置与管理','设置与数据统一改版预览','帮助与客服'),
 ('download','下载安装包','设置与管理','设置与数据统一改版预览','下载安装包'),
 ('api','API 与模型','设置与管理','设置与数据统一改版预览','API'),
 ('automation','自动化与功能控制','设置与管理','功能控制合并预览',''),
 ('usage','Token 用量','设置与管理','Token用量新版预览',''),
]

def build():
    rows=[]
    for key,title,group,source,tab in PAGES:
        original=DOC/(source+'.html')
        if not original.exists():
            raise FileNotFoundError(original)
        target='小猫整站-'+source+'.html'
        text=original.read_text(encoding='utf-8-sig')
        # Some approved demos update their own query string while booting.
        # Capture the host's requested subview before their scripts run.
        capture='<script>window.__gyCatOptions=Object.fromEntries(new URLSearchParams(location.search));</script>'
        text=re.sub(r'(<meta[^>]*charset[^>]*>)',lambda m:m.group(1)+capture,text,count=1,flags=re.I)
        text=re.sub(r'<title>.*?</title>', '<title>'+title+' · 谷雨小猫主题预览</title>', text, count=1, flags=re.S)
        suffix='<link rel="stylesheet" href="谷雨小猫全站皮肤.css"><script src="谷雨小猫全站子页.js"></script>'
        if '</body>' in text:
            text=text.replace('</body>',suffix+'</body>')
        else:
            text+=suffix
        (DOC/target).write_text(text,encoding='utf-8')
        rows.append(dict(id=key,title=title,group=group,file=target,source=source+'.html',tab=tab))
    (DOC/'谷雨小猫全站目录.js').write_text('window.GYCatSitePages = '+json.dumps(rows,ensure_ascii=False,indent=2)+';\n',encoding='utf-8')
    (DOC/'谷雨小猫全站来源.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf-8')
    print(f'Built {len(rows)} routes from {len(set(p[3] for p in PAGES))} approved previews.')

if __name__=='__main__':
    build()
