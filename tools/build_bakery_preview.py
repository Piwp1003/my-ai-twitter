"""Create a separate bread/patisserie theme preview from the approved site demo."""
from pathlib import Path
import json,shutil,re,colorsys,sys
ROOT=Path(__file__).resolve().parents[1]
DOC=ROOT/'文档'
ASSET=DOC/'甜品面包素材'
PRIMARY={'feed':22,'relations':37,'notifications':29,'chat':13,'mini':19,'today':32,'characters':15,'kit':23,'settings':11}
WIDGETS={'clock':26,'calendar':18,'music':34,'photo':14,'todo':1,'quote':25,'note':18,'weather':28,'days':16,'battery':36,'contact':20,'unread':5,'mood':21,'year':33,'fortune':40,'food':24,'progress':9,'accent-heart':6,'accent-bow':41}
RENAME={
 '谷雨小猫主题预览.css':'谷雨甜品面包基础.css',
 '谷雨小猫全站扩展.css':'谷雨甜品面包全站.css',
 '谷雨小猫管理扩展.css':'谷雨甜品面包管理.css',
 '谷雨小猫全站皮肤.css':'谷雨甜品面包子页.css',
 '谷雨小猫主题预览.js':'谷雨甜品面包基础.js',
 '谷雨小猫全站扩展.js':'谷雨甜品面包全站.js',
 '谷雨小猫管理扩展.js':'谷雨甜品面包管理.js',
 '谷雨小猫全站子页.js':'谷雨甜品面包子页.js',
 '谷雨小猫全站目录.js':'谷雨甜品面包目录.js',
}
def text_theme(s):
    for old,new in RENAME.items():s=s.replace(old,new)
    s=s.replace('../img/phone-cat/','./甜品面包素材/')
    for old,new in [
        ('小猫来信','奶油烘焙'),('小猫主题','甜品面包主题'),('小猫贴纸','面包贴纸'),
        ('猫猫','奶油'),('ฅ^•ﻌ•^ฅ','♡　BAKED WITH LOVE　♡'),
        ('小猫插画','面包插画'),('小猫钥匙扣','吐司钥匙扣'),
        ('一只好可爱的小猫','一块好香的可颂'),('路过的小猫','隔壁的面包师'),
        ('小猫正在替你看家。','面包正在慢慢发酵。'),
        ('A SOFT LITTLE WORLD','FRESHLY BAKED, JUST FOR YOU'),
        ('MY LITTLE WORLD','A LITTLE BAKERY'),
        ('今天，也想和你分享。','把今天，烤得松软一点。'),
        ('有些心情不用很盛大，','一点甜，一点暖，'),
        ('一句问候、一点碎碎念，就很好。','还有想和你分享的，刚刚好的日常。'),
        ('慢慢看，不着急。','慢慢尝，不着急。'),
        ('把今天，<br>过得柔软一点。','把今天，<br>过得香甜一点。'),
        ('在回家的路上，看见一只猫趴在便利店门口。它好像也在等人。你今天，什么时候回来？','回家的路上，闻到一家面包店刚出炉的香气。想挑一个你喜欢的口味。今天，想吃什么？'),
        ('林：马上，顺便给它带点好吃的。','林：想吃可颂，给我留一个。'),
        ('一只晚睡的猫','一块晚睡的曲奇'),
        ('made with a little love & cats.','fresh bread, little joys & you.'),
    ]:s=s.replace(old,new)
    return s
def warm_color(m):
    raw=m.group()[1:]
    if len(raw) not in (3,4,6,8):return m.group()
    if len(raw) in (3,4):raw=''.join(c*2 for c in raw)
    alpha=raw[6:] if len(raw)==8 else ''
    rgb=tuple(int(raw[i:i+2],16)/255 for i in (0,2,4))
    h,s,l=colorsys.rgb_to_hls(*rgb)
    if min(rgb)>.994:return m.group()
    hue=39/360 if l<.8 else 43/360
    sat=.27 if l<.58 else .40 if l<.83 else .62
    r,g,b=colorsys.hls_to_rgb(hue,l,sat)
    return '#'+''.join(f'{round(c*255):02x}'for c in (r,g,b))+alpha
def build():
    ASSET.mkdir(exist_ok=True)
    source=sorted(Path('D:/BaiduNetdiskDownload/1卡通素材/K441.bread-and-dessert').glob('*.png'))
    manifest=[]
    for i,old in enumerate(sorted((ROOT/'img/phone-cat').glob('cat*.png'))):
        key=old.stem
        if key.startswith('cat-app-'):index=PRIMARY.get(key[8:],(i*7+6)%len(source))
        elif key.startswith('cat-widget-'):index=WIDGETS.get(key[11:],25)
        else:index={'cat-wall-cat':22,'cat-wall-pair':38,'cat-wall-paws':6,'cat-friend':20}.get(key,37)
        shutil.copyfile(source[index],ASSET/old.name)
        manifest.append({'file':old.name,'source':str(source[index])})
    # Older phone skins also reference these aliases; keep their filenames,
    # but use the same bakery material family in this separate preview.
    for i,old in enumerate(sorted((DOC/'小手机装饰素材').glob('*.png'))):
        if old.name in {entry['file'] for entry in manifest}:continue
        selected=source[(i*7+12)%len(source)]
        shutil.copyfile(selected,ASSET/old.name)
        manifest.append({'file':old.name,'source':str(selected)})
    friends=sorted(Path('D:/BaiduNetdiskDownload/1卡通素材/38.c2045奶油泡芙兔 静态24').glob('*.png'))
    for name,index in [('cream-friend.png',2),('cream-heart.png',1),('cream-star.png',0)]:
        shutil.copyfile(friends[index],ASSET/name)
        manifest.append({'file':name,'source':str(friends[index])})
    (ASSET/'来源记录.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
    for old,new in RENAME.items():
        if old.endswith('目录.js'):continue
        s=text_theme((DOC/old).read_text(encoding='utf-8'))
        if old.endswith('.css'):s=re.sub(r'#[0-9a-fA-F]{3,8}\b',warm_color,s)
        (DOC/new).write_text(s,encoding='utf-8')
    rows=json.loads((DOC/'谷雨小猫全站来源.json').read_text(encoding='utf-8'))
    for row in rows:
        old=row['file'];row['file']='甜品面包整站-'+row['source']
        original_html=(DOC/old).read_text(encoding='utf-8')
        s=text_theme(original_html)
        if row['id']=='phone':
            dependencies={}
            for dependency in re.findall(r'(?:src|href)="([^"?]+\.(?:css|js))"',original_html):
                original=DOC/dependency
                if '/' in dependency or dependency in RENAME or not original.exists():continue
                target='甜品面包-'+dependency
                content=text_theme(original.read_text(encoding='utf-8'))
                content=content.replace('小手机装饰素材/','甜品面包素材/').replace('gyLittlePhonePreview','gyBreadPhonePreview')
                if original.suffix=='.css':content=re.sub(r'#[0-9a-fA-F]{3,8}\b',warm_color,content)
                (DOC/target).write_text(content,encoding='utf-8')
                dependencies[dependency]=target
            for original,target in dependencies.items():s=s.replace('"'+text_theme(original)+'"','"'+target+'"')
            s=s.replace('</body>','<link rel="stylesheet" href="甜品面包小手机适配.css"><script src="甜品面包小手机适配.js"></script></body>')
        (DOC/row['file']).write_text(s,encoding='utf-8')
    (DOC/RENAME['谷雨小猫全站目录.js']).write_text('window.GYCatSitePages = '+json.dumps(rows,ensure_ascii=False,indent=2)+';\n',encoding='utf-8')
    s=text_theme((DOC/'谷雨小猫主题预览.html').read_text(encoding='utf-8'))
    s=s.replace('谷雨 · 奶油烘焙','谷雨 · 奶油烘焙室')
    s=s.replace('A LITTLE NOTE FOR TODAY','TODAY’S BAKERY NOTE').replace('慢一点，<br>也会遇见喜欢的事。','日子慢慢烤，<br>快乐一点点变香。').replace('have a soft day ♡','warm bread & a lovely day ♡')
    s=s.replace('把今天放慢一点','一口温暖的午后').replace('陪你听一首','午后的唱片').replace('小猫插画','面包插画')
    s=s.replace('</head>','<link rel="stylesheet" href="谷雨甜品面包主题.css"><link rel="stylesheet" href="甜品面包可爱修订.css"></head>')
    s=s.replace('</body>','<script src="甜品面包可爱修订.js"></script></body>')
    (DOC/'谷雨甜品面包主题预览.html').write_text(s,encoding='utf-8')
    print(f'Bakery preview: {len(manifest)} asset aliases, {len(rows)} subpage entries; originals unchanged.')
if __name__=='__main__':
    sys.stdout.reconfigure(encoding='utf-8');build()
