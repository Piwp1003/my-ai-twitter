"""Scope the approved music preview skin; keep native music-box controls intact."""
from pathlib import Path
import re
root=Path(__file__).resolve().parent.parent
scope='html body #gys_douban'
def selector(s):
    s=s.strip()
    if s.startswith('body.dark'): return 'html body.dark-theme #gys_douban'+s[len('body.dark'):]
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
css=blocks(re.sub(r'/\*.*?\*/','',(root/'文档/豆瓣新版预览.css').read_text(encoding='utf-8'),flags=re.S))
(root/'douban.css').write_text('/* Generated: python tools/build-douban-skin.py */\n'+css+'\n'+(root/'tools/douban-native-layout.css').read_text(encoding='utf-8'),encoding='utf-8')
print('Built scoped douban.css')
