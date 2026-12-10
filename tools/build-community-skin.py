"""Scope the approved music preview skin; keep native music-box controls intact."""
from pathlib import Path
import re
root=Path(__file__).resolve().parent.parent
scope='html body #gys_community'
def selector(s):
    s=s.strip()
    if s.startswith('body.dark'): return 'html body.dark-theme #gys_community'+s[len('body.dark'):]
    if s.startswith('body'): return scope+s[4:]
    if '#app' in s:return s.replace('#app',scope)
    return scope+' '+s
def blocks(css):
    out=[];pos=0
    while pos<len(css):
        opening=css.find('{',pos)
        if opening<0:break
        pre=css[pos:opening].strip();depth=1;end=opening+1;quote=None
        while depth:
            ch=css[end]
            if quote:
                if ch=='\\':end+=2;continue
                if ch==quote:quote=None
            elif ch in ('"',"'"):quote=ch
            elif ch=='{':depth+=1
            elif ch=='}':depth-=1
            end+=1
        inner=css[opening+1:end-1]
        if pre.startswith('@media'):out.append(pre+'{'+blocks(inner)+'}')
        elif pre.startswith('@'):out.append(pre+'{'+inner+'}')
        else:out.append(','.join(selector(s) for s in pre.split(','))+'{'+inner+'}')
        pos=end
    return '\n'.join(out)
css=blocks(re.sub(r'/\*.*?\*/','',(root/'文档/社区新版预览.css').read_text(encoding='utf-8'),flags=re.S))
(root/'community.css').write_text('/* Generated: python tools/build-community-skin.py */\n'+css+'\n'+(root/'tools/community-native-layout.css').read_text(encoding='utf-8'),encoding='utf-8')
print('Built scoped community.css')

preview=(root/"文档/社区新版预览.js").read_text(encoding="utf-8")
icons=next(line for line in preview.splitlines() if line.startswith("const paths="))
(root/"插件/软件/源码/_community-icons.js").write_text(icons.replace("const paths=","const cmNativeIcons="),encoding="utf-8")
