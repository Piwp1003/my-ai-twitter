"""Scope the approved music preview skin; keep native music-box controls intact."""
from pathlib import Path
import re
root=Path(__file__).resolve().parent.parent
scope='html body #gys_music'
def selector(s):
    s=s.strip()
    if s.startswith('body.dark'): return 'html body.dark-theme #gys_music'+s[len('body.dark'):]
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
css=(root/'文档/网易云音乐新版预览.css').read_text(encoding='utf-8')
css=blocks(re.sub(r'/\*.*?\*/','',css,flags=re.S)).replace('@keyframes spin','@keyframes muNativeSpin').replace('animation:spin ','animation:muNativeSpin ')
(root/'music.css').write_text('/* Generated: python tools/build-music-skin.py */\n'+css+'\n'+(root/'tools/music-native-layout.css').read_text(encoding='utf-8'),encoding='utf-8')
print('Built scoped music.css')
preview=(root/'文档/网易云音乐新版预览.js').read_text(encoding='utf-8')
icons=next(line for line in preview.splitlines() if line.startswith('const paths='))
(root/'插件/软件/源码/_music-icons.js').write_text(icons.replace('const paths=','const muPaths='),encoding='utf-8')
