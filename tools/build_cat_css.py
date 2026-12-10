"""Build the single, self-contained custom CSS requested by the user."""
from pathlib import Path
import base64
import re
import sys

ROOT=Path(__file__).resolve().parents[1]
ASSETS={
 'nav-home':'cat-app-feed.png','nav-follow':'cat-app-relations.png',
 'nav-notice':'cat-app-notifications.png','nav-chat':'cat-app-chat.png',
 'nav-features':'cat-app-mini.png','nav-profile':'cat-app-today.png',
 'nav-roles':'cat-app-characters.png','nav-settings':'cat-app-settings.png',
 'nav-more':'cat-app-kit.png','widget-note':'cat-widget-note.png',
 'widget-heart':'cat-widget-accent-heart.png',
}

def build():
    definitions=[]
    for key,name in ASSETS.items():
        file=ROOT/'img/phone-cat'/name
        encoded=base64.b64encode(file.read_bytes()).decode('ascii')
        definitions.append(f' --cat-{key}:url("data:image/png;base64,{encoded}");')
    header='/* 谷雨 · 小猫来信主题 / 独立 CSS / 2026-12-10\n   将本文件完整内容粘贴到谷雨的「全局自定义 CSS」，保存即可。\n   自带 11 张小猫素材，不依赖其他图片文件；删除此 CSS 即可撤销。\n   不复制预览示例、不修改聊天/角色/钱包/存档或接口设置。\n*/\n'
    template=(ROOT/'文档/小猫来信主题样式源.css').read_text(encoding='utf-8')
    apps=':is(#gys_wechat,#gys_imsg,#gys_bubble,#gys_music,#gys_red,#gys_douban,#gys_douyin,#gys_community,#gys_pdd,.gys-root)'
    template=template.replace('html:root body .gys-root', 'html:root body '+apps)
    # Match the existing dynamic panels' IDs so their later inline stylesheets
    # cannot silently restore an old blue/white surface after the theme is saved.
    roots=set()
    for file in list((ROOT/'js').glob('*.js'))+list(ROOT.glob('*.css')):
        text=file.read_text(encoding='utf-8-sig')
        for key in re.findall(r'#((?:gy|rt|user|char|post|preset|worldbook|regex)[A-Za-z0-9_-]+)',text):
            if re.search(r'(?:Modal|Overlay|Ov|Dialog|Hub|Panel|Popup)$',key,re.I):roots.add(key)
    selectors=','.join('#'+key for key in sorted(roots))
    native='html:root body :is('+selectors+')'
    extras='\n/* 自动核对的原生页面 / 弹窗表面：'+str(len(roots))+' 个根选择器。 */\n'
    extras+=native+':is(dialog,.modal-box,.gyp-box,.gyx-box,.gy-blue-panel){background-color:var(--cat-paper)!important;color:var(--cat-ink)!important;border-color:var(--cat-line)!important}\n'
    extras+=native+' :is(.modal-box,.modal-content,.gyp-box,.gyx-box,.gykit-box,.gyday-box,.gynow-box,.gyrel-box,.gygs-box,.gymap-box){background-color:var(--cat-paper)!important;color:var(--cat-ink)!important;border-color:var(--cat-line)!important;border-radius:23px!important}\n'
    output=ROOT/'文档/谷雨-小猫来信主题.css'
    output.write_text(header+'html:root{\n'+'\n'.join(definitions)+'\n}\n'+template+extras,encoding='utf-8')
    print(f'{output.name}: {output.stat().st_size:,} bytes, {len(ASSETS)} embedded PNGs, {len(roots)} panel roots')

if __name__=='__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    build()
