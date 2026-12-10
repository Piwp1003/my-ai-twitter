"""独立忧郁雨季预览；复用预览导航，不改正式项目与真实数据。"""
from pathlib import Path
import json,re,colorsys
ROOT=Path(__file__).resolve().parents[1];DOC=ROOT/'文档';ASSET=DOC/'忧郁雨季素材'
RENAMES={name:'雨未停-'+name.replace('谷雨小猫','谷雨') for name in ['谷雨小猫主题预览.css','谷雨小猫全站扩展.css','谷雨小猫管理扩展.css','谷雨小猫全站皮肤.css','谷雨小猫主题预览.js','谷雨小猫全站扩展.js','谷雨小猫管理扩展.js','谷雨小猫全站子页.js','谷雨小猫全站目录.js']}
WORDS=[('小猫来信','雨未停'),('小猫主题','忧郁雨季主题'),('小猫贴纸','雨季装饰'),('小猫插画','雨季插画'),('小猫正在替你看家。','窗边的灯，还为你留着。'),('ฅ^•ﻌ•^ฅ','STILL HERE, STILL WITH YOU'),('made with a little love & cats.','a quiet place for rainy days.'),('一个有你的，小小世界。','雨声里，也有你的回音。'),('今天的小事，<br>也值得被好好记住。','没说出口的话，<br>就先留在这里。'),('A LITTLE NOTE FOR TODAY','A LETTER FROM THE RAIN'),('慢一点，<br>也会遇见喜欢的事。','雨还没停，<br>就再坐一会儿。'),('have a soft day ♡','somewhere, someone is waiting.'),('把今天，<br>过得柔软一点。','等雨停，<br>也等你的一句晚安。'),('今天，也想和你分享。','今天的雨，也想说给你听。'),('有些心情不用很盛大，','有些话，慢慢说就好。'),('一句问候、一点碎碎念，就很好。','窗外有雨，这里有人听。'),('在回家的路上，看见一只猫趴在便利店门口。它好像也在等人。你今天，什么时候回来？','回来的路上又下雨了。在便利店门口站了一会儿，忽然很想听听你的声音。你到家了吗？'),('林：马上，顺便给它带点好吃的。','林：快到了。等我，把伞放在门边。'),('一只晚睡的猫','一封没有寄出的信'),('有呀。今天还看到一只好可爱的小猫。','有呀。今天的雨下了很久。'),('好天气','雨天'),('把今天放慢一点','雨落在旧唱片上'),('陪你听一首','雨夜的唱片'),('午后的好心情','雨天的来信')]
def theme(s):
    for old,new in RENAMES.items():s=s.replace(old,new)
    s=s.replace('../img/phone-cat/cat-${k}.png','忧郁雨季素材/cat-${k}.svg')
    s=re.sub(r'(?:\.\./img/phone-cat/|小手机装饰素材/)([^\s\'"()<>`]+?)\.png',r'忧郁雨季素材/\1.svg',s)
    for a,b in WORDS:s=s.replace(a,b)
    return s
def cool(m):
    raw=m.group()[1:]
    if len(raw) not in (3,4,6,8):return m.group()
    if len(raw) in (3,4):raw=''.join(c*2 for c in raw)
    rgb=[int(raw[i:i+2],16)/255 for i in (0,2,4)]
    h,l,s=colorsys.rgb_to_hls(*rgb)
    if l>.995:return m.group()
    hue=(215 if l<.7 else 207)/360;sat=.16 if l<.72 else .22
    rgb=colorsys.hls_to_rgb(hue,l,sat)
    return '#'+''.join(f'{round(c*255):02x}' for c in rgb)+(raw[6:] if len(raw)==8 else '')
def css(s):return re.sub(r'#[0-9a-fA-F]{3,8}\b',cool,theme(s))
def svg(name):
    rain='<path d="m37 115-5 12m36-12-5 12m37-12-5 12"/>'
    cloud='<path d="M40 98c-25-1-24-32-3-35 0-30 42-37 51-9 29-7 46 37 16 44Z"/>'
    shapes={
      'music':'<circle cx="80" cy="80" r="48" fill="#718695"/><circle cx="80" cy="80" r="20" fill="#dce4e9"/><circle cx="80" cy="80" r="4" fill="#879ba8"/><path d="M53 44a44 44 0 0 1 54 69M43 69a39 39 0 0 0 18 43" stroke="#aebdc7"/>',
      'clock':'<circle cx="80" cy="78" r="43"/><path d="M80 48v32l20 12M44 31l-11 12m83-12 11 12M55 121l-7 10m57-10 7 10"/>',
      'calendar':'<rect x="36" y="40" width="88" height="88" rx="13"/><path d="M36 64h88M58 31v20m44-20v20M56 83h8m23 0h8m-39 23h8m23 0h8"/>',
      'days':'<path d="M80 123S31 94 31 64c0-29 36-36 49-12 13-24 49-17 49 12 0 30-49 59-49 59Z"/><path d="m58 85 13 13 29-31"/>',
      'chat':'<path d="M30 43h100v68H67l-28 19v-19h-9Z"/><path d="M50 66h60M50 86h41"/>',
      'feed':'<rect x="33" y="30" width="94" height="102" rx="13"/><path d="M52 53h56M52 75h56M52 97h35"/>',
      'people':'<circle cx="68" cy="55" r="20"/><path d="M28 126c0-44 80-44 80 0M105 37c25 2 28 36 5 41m8 13c15 4 22 16 22 35"/>',
      'bell':'<path d="M45 105V69a35 35 0 0 1 70 0v36l12 13H33Zm25 26c6 9 14 9 20 0"/>',
      'mini':'<rect x="31" y="31" width="37" height="37" rx="9"/><rect x="92" y="31" width="37" height="37" rx="9"/><rect x="31" y="92" width="37" height="37" rx="9"/><rect x="92" y="92" width="37" height="37" rx="9"/>',
      'bag':'<path d="M35 58h90l-8 74H43ZM58 58V45c0-28 44-28 44 0v13"/>',
      'letter':'<rect x="29" y="46" width="102" height="72" rx="8"/><path d="m32 50 48 39 48-39M30 115l33-34m67 34-33-34"/>',
      'photo':'<rect x="31" y="33" width="98" height="98" rx="8"/><circle cx="60" cy="64" r="11"/><path d="m33 118 30-31 21 19 17-17 27 28"/>',
      'reading':'<path d="M80 50c-16-13-36-11-51-6v78c15-5 35-7 51 6 16-13 36-11 51-6V44c-15-5-35-7-51 6Zm0 0v78"/>',
      'settings':'<circle cx="80" cy="80" r="31"/><circle cx="80" cy="80" r="10"/><path d="M80 30v14m0 72v14M30 80h14m72 0h14M44 44l10 10m52 52 10 10M44 116l10-10m52-52 10-10"/>',
      'rain':cloud+rain,
      'window':'<rect x="34" y="23" width="92" height="110" rx="44" fill="#d8e1e6"/><path d="M34 79h92M80 23v110M25 135h110"/><path d="m54 48-5 11m57-16-5 11M59 101l-5 11m54-16-5 11" stroke="#91a8b8"/><circle cx="105" cy="55" r="9" fill="#f0eee4" stroke="none"/>',
      'moon':'<path d="M97 30a48 48 0 1 0 33 69 44 44 0 0 1-33-69Z" fill="#d2dce3"/><path d="m47 22 2 7 7 2-7 2-2 7-2-7-7-2 7-2Z"/>',
    }
    k='rain'
    for word,key in [('feed','feed'),('relations','people'),('characters','people'),('contact','people'),('notifications','bell'),('mini','mini'),('kit','bag'),('today','calendar'),('music','music'),('clock','clock'),('cal','calendar'),('days','days'),('chat','chat'),('diary','letter'),('note','letter'),('photo','photo'),('reading','reading'),('book','reading'),('set','settings'),('beauty','settings'),('wall-cat','window'),('wall-pair','moon'),('friend','moon')]:
        if word in name:k=key;break
    stroke='4' if 'app-' in name else '2.5'
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><g fill="none" stroke="#7e95a6" stroke-width="'+stroke+'" stroke-linecap="round" stroke-linejoin="round">'+shapes[k]+'</g></svg>'
def build():
    ASSET.mkdir(exist_ok=True)
    names={p.stem for folder in [ROOT/'img/phone-cat',DOC/'小手机装饰素材'] for p in folder.glob('*.png')}
    for name in names:(ASSET/(name+'.svg')).write_text(svg(name),encoding='utf-8')
    for old,new in RENAMES.items():
        if old.endswith('目录.js'):continue
        s=(DOC/old).read_text(encoding='utf-8');s=css(s) if old.endswith('.css') else theme(s)
        (DOC/new).write_text(s,encoding='utf-8')
    rows=json.loads((DOC/'谷雨小猫全站来源.json').read_text(encoding='utf-8'))
    for row in rows:
        original=(DOC/row['file']).read_text(encoding='utf-8');s=theme(original)
        s=re.sub(r'<style\b[^>]*>(.*?)</style>',lambda m:'<style>'+css(m[1])+'</style>',s,flags=re.S)
        row['file']='雨未停整站-'+row['source']
        if row['id']=='phone':
            for dep in set(re.findall(r'(?:src|href)="([^"?]+\.(?:css|js))"',original)):
                if '/' in dep or dep in RENAMES or not (DOC/dep).exists():continue
                content=(DOC/dep).read_text(encoding='utf-8');content=css(content) if dep.endswith('.css') else theme(content)
                content=content.replace('gyLittlePhonePreview','gyRainPhonePreview')
                if dep.endswith('.js'):
                    content=content.replace('小手机装饰素材/','忧郁雨季素材/')
                    content=re.sub(r'(cat-[\w-]+)\.png',r'\1.svg',content)
                    content=content.replace("+n+'.png'","+n+'.svg'")
                target='雨未停-'+dep;(DOC/target).write_text(content,encoding='utf-8');s=s.replace('"'+theme(dep)+'"','"'+target+'"')
            s=s.replace('</body>','<link rel="stylesheet" href="雨未停小手机适配.css"><script src="雨未停小手机适配.js"></script></body>')
        s=s.replace('</body>','<link rel="stylesheet" href="谷雨忧郁雨季主题.css"></body>')
        (DOC/row['file']).write_text(s,encoding='utf-8')
    (DOC/RENAMES['谷雨小猫全站目录.js']).write_text('window.GYCatSitePages='+json.dumps(rows,ensure_ascii=False)+';\n',encoding='utf-8')
    s=theme((DOC/'谷雨小猫主题预览.html').read_text(encoding='utf-8'))
    s=s.replace('</head>','<link rel="stylesheet" href="谷雨忧郁雨季主题.css"></head>').replace('</body>','<script src="谷雨忧郁雨季主题.js"></script></body>')
    (DOC/'谷雨忧郁雨季主题预览.html').write_text(s,encoding='utf-8')
    s=css((DOC/'甜品面包小手机适配.css').read_text(encoding='utf-8')).replace('bakery-phone-preview','rain-phone-preview')
    (DOC/'雨未停小手机适配.css').write_text(s,encoding='utf-8')
    s=(DOC/'甜品面包小手机适配.js').read_text(encoding='utf-8').replace('bakery-phone-preview','rain-phone-preview').replace('bakeryPhoneExit','rainPhoneExit')
    s+="\n"+(DOC/'忧郁胶片小手机装饰.js').read_text(encoding='utf-8')
    (DOC/'雨未停小手机适配.js').write_text(s,encoding='utf-8')
    print('Rain theme:',len(rows),'page entries;',len(names),'vector assets')
if __name__=='__main__':build()
