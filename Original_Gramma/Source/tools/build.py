"""Build a self-contained Intel Mac app with the locally supplied Gramma files."""
from pathlib import Path
import sys, json, plistlib, subprocess, shutil

src = Path(__file__).resolve().parents[1]
root = src.parent
testing = '--test' in sys.argv
out = (root/'tmp'/'GrammaTest.app' if testing else root/'Gramma.app')/'Contents'
resources = out/'Resources'
resources.mkdir(parents=True, exist_ok=True)
(out/'MacOS').mkdir(exist_ok=True)
info = dict(CFBundleName='Gramma', CFBundleDisplayName='Gramma', CFBundleExecutable='Gramma',
    CFBundleIdentifier='local.gramma.study' + ('.test' if testing else ''),
    CFBundlePackageType='APPL', CFBundleInfoDictionaryVersion='6.0', CFBundleIconFile='Gramma.icns',
    CFBundleDevelopmentRegion='en', CFBundleShortVersionString='1.0', CFBundleVersion='1',
    NSPrincipalClass='NSApplication', NSHighResolutionCapable=True, LSMinimumSystemVersion='15.0',
    NSHumanReadableCopyright='Local edition for macOS. Original Gramma © 2000 Christopher W. Blackwell.')
(out/'Info.plist').write_bytes(plistlib.dumps(info))
shutil.copyfile(src/'mac/Legacy.icns',resources/'Gramma.icns')
from vocab import load_vocab
from forms import load_forms
db = dict(books=load_vocab(src/'Data'), **load_forms(src/'Data'))
print('Records:', sum(len(b['entries']) for b in db['books']), len(db['nouns']), len(db['verbs']))
html = (src/'ui/index.html').read_text()
for name in ('ui.css','coast.svg','greek.js','app.js'):
    html = html.replace('<!-- '+name+' -->',(src/'ui'/name).read_text())
html = html.replace('<!-- data -->',json.dumps(db, ensure_ascii=False, separators=(',',':')).replace('<',r'\u003c'))
(resources/'Gramma.html').write_text(html)
subprocess.run(['clang','-arch','x86_64','-fobjc-arc','-Wall','-O2','-mmacosx-version-min=10.15',
   '-framework','Cocoa','-framework','WebKit',*(['-DGRAMMA_TEST'] if testing else []),
   src/'mac/Gramma.m','-o',out/'MacOS/Gramma'],check=True)
subprocess.run(['codesign','--force','-s','-',out.parent],check=True)
subprocess.run(['codesign','--verify','--strict','--verbose=1',out.parent],check=True)
