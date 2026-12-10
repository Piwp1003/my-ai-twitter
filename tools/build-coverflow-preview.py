from pathlib import Path
root=Path(__file__).resolve().parent.parent
lines=(root/'文档/网易云音乐新版预览.js').read_text(encoding='utf-8').splitlines()
parts=[next(l for l in lines if l.startswith(prefix)) for prefix in ['const $=','const paths=','const ic=','const palette=','function fmt(','function cover(']]
(root/'文档/音乐立体封面墙预览.js').write_text('/* Standalone preview. No project storage or account access. */\n'+'\n'.join(parts)+'\n'+(root/'tools/coverflow-preview-runtime.js').read_text(encoding='utf-8'),encoding='utf-8')
print('Built cover-flow preview')
