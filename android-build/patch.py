# 改离线工程：appid、离线打包 Key、包名、版本号、应用名
# 用法：python3 patch.py <simpleDemo目录> <appid> <包名> <appkey>
import re, sys, pathlib, json
d, appid, pkg, key = sys.argv[1:5]
d = pathlib.Path(d)
m = json.load(open(pathlib.Path(__file__).with_name('www-manifest.json'), encoding='utf-8'))
ver_name, ver_code = m['version']['name'], str(m['version']['code'])

def edit(p, fn):
    p = pathlib.Path(p)
    if not p.exists():
        print('⚠️ 没找到', p); return
    old = p.read_text(encoding='utf-8'); new = fn(old)
    p.write_text(new, encoding='utf-8')
    print(('改了 ' if new != old else '没变 ') + str(p))

# dcloud_control.xml：只留一个 app，appid 换成谷雨的
edit(d / 'src/main/assets/data/dcloud_control.xml',
     lambda s: re.sub(r'<app\s[^>]*?/>', f'<app appid="{appid}" appver=""/>', s, count=1))

# AndroidManifest.xml：离线打包 Key
def man(s):
    # lib.5plus.base-release.aar explicitly disables the dispatcher. Override
    # that lower-priority value during Android's manifest merge.
    if 'xmlns:tools=' not in s:
        s = s.replace('<manifest ', '<manifest xmlns:tools="http://schemas.android.com/tools" ', 1)
    def enable(match):
        tag = match.group()
        name = 'android:enableOnBackInvokedCallback'
        replace = re.search(r'''tools:replace\s*=\s*["']([^"']*)["']''', tag)
        if not replace:
            tag = tag.replace('<application', f'<application tools:replace="{name}"', 1)
        elif name not in replace.group(1):
            tag = tag[:replace.end(1)] + ',' + name + tag[replace.end(1):]
        attr = 'android:enableOnBackInvokedCallback="true"'
        if re.search(r'android:enableOnBackInvokedCallback\s*=', tag):
            return re.sub(r'''android:enableOnBackInvokedCallback\s*=\s*["'][^"']*["']''', attr, tag)
        return tag.replace('<application', '<application ' + attr, 1)
    s = re.sub(r'<application\b[^>]*>', enable, s, count=1)
    if 'dcloud_appkey' in s:
        return re.sub(r'(android:name="dcloud_appkey"\s+android:value=")[^"]*(")', rf'\g<1>{key}\2', s)
    return re.sub(r'(<application[^>]*>)', rf'\1\n        <meta-data android:name="dcloud_appkey" android:value="{key}"/>', s, count=1)
edit(d / 'src/main/AndroidManifest.xml', man)

bridge = d / 'src/main/java/com/guyu/guard/BackGesture.java'
bridge.parent.mkdir(parents=True, exist_ok=True)
bridge.write_bytes(pathlib.Path(__file__).with_name('BackGesture.java').read_bytes())

# The SDK puts mirrors first. A mirror returning 502 stops Gradle before fallback.
def prefer_upstream(s):
    return re.sub(r"(?m)^([ \t]*)maven\s*\{\s*url\s+['\"]https://maven\.aliyun\.com/repository/google['\"]\s*\}",
                  r"\1mavenCentral()\n\1google()\n\1gradlePluginPortal()", s)

if (d.parent / 'build.gradle').is_file():
    edit(d.parent / 'build.gradle', prefer_upstream)

# build.gradle：包名、版本
def gradle(s):
    s = re.sub(r'applicationId\s+["\'][^"\']*["\']', f'applicationId "{pkg}"', s)
    s = re.sub(r'versionCode\s+\d+', f'versionCode {ver_code}', s)
    s = re.sub(r'versionName\s+["\'][^"\']*["\']', f'versionName "{ver_name}"', s)
    # The offline SDK calls Zip4JUtil during runtime.install; a missing jar can crash
    # the installation thread before JavaScript receives either callback.
    if not re.search(r'net\.lingala\.zip4j:zip4j:', s):
        s += "\n// Required by DCloud WGT/WGTU installation\ndependencies { implementation 'net.lingala.zip4j:zip4j:2.11.5' }\n"
    # 谷雨守护：示例工程本来就有 implementation fileTree(dir: 'libs', include: ['*.aar', '*.jar'])，
    # aar 丢进 libs 就会编进去（服务和权限自动合并）。别再另外写 implementation(name:'GuyuGuard')——会重复，编译直接失败（279 那次就是）。
    return s
edit(d / 'build.gradle', gradle)

# strings.xml：应用名
edit(d / 'src/main/res/values/strings.xml',
     lambda s: re.sub(r'(<string name="app_name">)[^<]*(</string>)', rf'\g<1>{m["name"]}\2', s))

# 权限：离线工程默认一条都没有（云打包时 HBuilderX 按模块自动加）。补上谷雨用得到的
PERMS = ['INTERNET', 'ACCESS_NETWORK_STATE', 'ACCESS_WIFI_STATE', 'CHANGE_NETWORK_STATE', 'WAKE_LOCK', 'VIBRATE', 'FLASHLIGHT',
         'CAMERA', 'RECORD_AUDIO', 'MODIFY_AUDIO_SETTINGS', 'ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION',
         'READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE', 'READ_MEDIA_IMAGES', 'READ_MEDIA_VIDEO', 'READ_MEDIA_AUDIO',
         'POST_NOTIFICATIONS', 'FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_MEDIA_PLAYBACK', 'WRITE_SETTINGS',
         # 谷雨守护用到的（aar 清单里也有，这里在主清单再声明一遍，防止合并漏掉）
         'PACKAGE_USAGE_STATS', 'QUERY_ALL_PACKAGES', 'SYSTEM_ALERT_WINDOW', 'ACCESS_NOTIFICATION_POLICY',
         'SET_WALLPAPER', 'REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
         # 308：在谷雨里直接装新安装包（大更新）要它
         'REQUEST_INSTALL_PACKAGES']
def perms(s):
    add = ''.join(f'\n    <uses-permission android:name="android.permission.{p}"/>' for p in PERMS if f'permission.{p}"' not in s)
    return re.sub(r'(<manifest[^>]*>)', rf'\1{add}', s, count=1) if add else s
edit(d / 'src/main/AndroidManifest.xml', perms)

# 推送模块（plus.push.createMessage 本地通知要用）：注册 Push 功能，aar 由工作流从 SDK/libs 拷进来
def props(s):
    if 'name="Push"' not in s:
        s = s.replace('<features>', '<features>\n\t\t<feature name="Push" value="io.dcloud.feature.aps.APSFeatureImpl"/>', 1)
    return s.replace('<feature name="plugintest" value="com.example.H5PlusPlugin.PGPlugintest"/>', '')
edit(d / 'src/main/assets/data/dcloud_properties.xml', props)

# 图标：换成谷雨的
import shutil
src = pathlib.Path(__file__).resolve().parent.parent / 'icons' / 'icon-192.png'
for ic in d.glob('src/main/res/drawable*/icon.png'):
    shutil.copyfile(src, ic); print('换了图标', ic)

# 启动图：用 启动页/ 里那套（跟以前 HBuilderX 云打包时一样），按屏幕密度放进去，盖掉 DCloud 默认的 splash
SPLASH = {'drawable': 'xhdpi_720x1242.png', 'drawable-ldpi': 'ldpi_320x442.png', 'drawable-mdpi': 'mdpi_240x282.png',
          'drawable-hdpi': 'hdpi_480x762.png', 'drawable-xhdpi': 'xhdpi_720x1242.png',
          'drawable-xxhdpi': 'xxhdpi_1080x1882.png', 'drawable-xxxhdpi': 'xxxhdpi_1440x2560.png'}
sp = pathlib.Path(__file__).resolve().parent.parent / '启动页'
for folder, img in SPLASH.items():
    if (sp / img).exists():
        (d / 'src/main/res' / folder).mkdir(parents=True, exist_ok=True)
        shutil.copyfile(sp / img, d / 'src/main/res' / folder / 'splash.png')
        print('启动图', folder, '←', img)

# 299：安装包里自带的网页 manifest 版本号写成「安装包版本.网页版本」（跟 tools/make_update.py 的更新包一个写法），
#      App 内的差量更新靠它对上「这台手机现在是哪一版」。出什么岔子都不拦打包。
try:
    www = d / 'src/main/assets/apps' / appid / 'www'
    gv = re.search(r'GY_VERSION\s*=\s*(\d+)', (www / 'index.html').read_text(encoding='utf-8'))
    wm = json.loads((www / 'manifest.json').read_text(encoding='utf-8'))
    if gv:
        wm['version']['name'] = f'{ver_name}.{gv.group(1)}'
        (www / 'manifest.json').write_text(json.dumps(wm, ensure_ascii=False, indent=2), encoding='utf-8')
        print('www/manifest.json 版本号 →', wm['version']['name'])
except Exception as e:
    print('⚠️ 没改 www/manifest.json 的版本号（不影响打包）：', e)
