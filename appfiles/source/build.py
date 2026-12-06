import glob, os
root = os.path.dirname(os.path.abspath(__file__))
s = open(f'{root}/shell.html').read()
files = sorted(glob.glob(f'{root}/games/*.js'))
games = ''.join(open(f).read() + '\n' for f in files)
s = s.replace('/*CORE*/', open(f'{root}/core.js').read()).replace('/*GAMES*/', games).replace('/*I18N*/', open(f'{root}/i18n.js').read()).replace('/*META*/', open(f'{root}/meta.js').read()).replace('/*ADMIN*/', open(f'{root}/admin.js').read()).replace('/*APP*/', open(f'{root}/app.js').read()).replace('/*CHEATSAFE*/', open(f'{root}/cheatsafe.js').read())
open(f'{root}/../index.html', 'w').write(s)
print('built', len(s) // 1024, 'KB,', len(files), 'game files')
