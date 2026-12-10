"""Scope the approved Bubble preview skin to the native software and its dialogs."""
from pathlib import Path
import re
root = Path(__file__).resolve().parent.parent
scope = 'html body :is(#gys_bubble,dialog.bb-native-dialog)'

def selector(s):
    s = s.strip().replace('#sheetContent', '.bb-dialog-content').replace('#toast', '.bb-unused-toast')
    if s.startswith('body.dark'):
        return 'html body.dark-theme :is(#gys_bubble,dialog.bb-native-dialog)' + s[len('body.dark'):]
    if s.startswith('body'):
        return scope + s[len('body'):]
    if s.startswith('.dark '):
        return 'html body.dark-theme :is(#gys_bubble,dialog.bb-native-dialog) ' + s[len('.dark '):]
    if '#app' in s:
        return s.replace('#app', 'html body #gys_bubble')
    if s.startswith('dialog'):
        return 'html body dialog.bb-native-dialog' + s[len('dialog'):]
    return scope + ' ' + s

def blocks(css):
    out, pos = [], 0
    while pos < len(css):
        opening = css.find('{', pos)
        if opening < 0:
            break
        prelude, depth, end, quote = css[pos:opening].strip(), 1, opening + 1, None
        while depth:
            ch = css[end]
            if quote:
                if ch == '\\':
                    end += 2
                    continue
                if ch == quote:
                    quote = None
            elif ch in ('"', "'"):
                quote = ch
            elif ch == '{':
                depth += 1
            elif ch == '}':
                depth -= 1
            end += 1
        inner = css[opening + 1:end - 1]
        if prelude.startswith('@media'):
            out.append(prelude + '{' + blocks(inner) + '}')
        elif prelude.startswith('@'):
            out.append(prelude + '{' + inner + '}')
        else:
            out.append(','.join(selector(s) for s in prelude.split(',')) + '{' + inner + '}')
        pos = end
    return '\n'.join(out)

css = re.sub(r'/\*.*?\*/', '', (root/'文档/泡泡新版预览.css').read_text(encoding='utf-8'), flags=re.S)
css = blocks(css).replace('@keyframes wave', '@keyframes bbSkinWave').replace('animation:wave ', 'animation:bbSkinWave ')
native = (root/'tools/bubble-native-layout.css').read_text(encoding='utf-8')
(root/'bubble.css').write_text('/* Generated from the approved preview. Run python tools/build-bubble-skin.py. */\n' + css + '\n' + native, encoding='utf-8')
print('Built scoped bubble.css')
