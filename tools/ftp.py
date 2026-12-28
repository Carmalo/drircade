#!/usr/bin/env python3
"""Moves the drircade site between this repo and the web host over FTPS. Used by .github/workflows/ftp-*.yml.

  ftp.py deploy DIR   upload what changed in DIR, remove files an earlier deploy put there that are gone now
  ftp.py pull DIR     download the live site into DIR

Reads FTP_HOST, FTP_USER, FTP_PASS and optionally FTP_DIR from the environment. Never write them in a file.
"""
import ftplib, hashlib, io, json, os, ssl, sys
from pathlib import Path, PurePosixPath

MANIFEST = '.drircade-ftp.json'  # on the server: what the last deploy uploaded
SKIP = {'error_log', 'cgi-bin'}


class FTPS(ftplib.FTP_TLS):
    """Many hosts only accept a file transfer that reuses the login's TLS session."""

    def ntransfercmd(self, cmd, rest=None):
        conn, size = ftplib.FTP.ntransfercmd(self, cmd, rest)
        if self._prot_p:
            conn = self.context.wrap_socket(conn, server_hostname=self.host, session=self.sock.session)
        return conn, size


def connect():
    ctx = ssl.create_default_context(cafile=os.environ.get('FTP_CA') or None)
    ctx.maximum_version = ssl.TLSVersion.TLSv1_2  # sessions can't be reused reliably on 1.3
    ftp = FTPS(context=ctx, timeout=60, encoding='utf-8')
    ftp.connect(os.environ['FTP_HOST'].strip(), int(os.environ.get('FTP_PORT') or 21))
    ftp.login(os.environ['FTP_USER'].strip(), os.environ['FTP_PASS'])
    ftp.prot_p()
    if os.environ.get('FTP_DIR'):
        ftp.cwd(os.environ['FTP_DIR'])
    return ftp


def read_manifest(ftp):
    buf = io.BytesIO()
    try:
        ftp.retrbinary('RETR ' + MANIFEST, buf.write)
    except ftplib.error_perm as e:
        if str(e).startswith('550'):
            return {}  # first deploy
        raise
    return json.loads(buf.getvalue())


def deploy(root):
    files = {p.relative_to(root).as_posix(): p for p in root.rglob('*') if p.is_file()}
    if 'index.html' not in files:
        sys.exit(f'{root} has no index.html, not deploying')
    now = {k: hashlib.sha256(p.read_bytes()).hexdigest() for k, p in files.items()}
    ftp = connect()
    old = read_manifest(ftp)
    done, made = dict(old), set()

    def save():
        ftp.storbinary('STOR ' + MANIFEST, io.BytesIO(json.dumps(done, sort_keys=True).encode()))

    # pages go last, so a page never points at a file that isn't there yet
    todo = sorted((k for k in now if old.get(k) != now[k]), key=lambda k: (k.endswith('.html'), k))
    try:
        for i, k in enumerate(todo, 1):
            for d in reversed(PurePosixPath(k).parents[:-1]):
                if str(d) not in made:
                    try:
                        ftp.mkd(str(d))
                    except ftplib.error_perm:
                        pass  # already there
                    made.add(str(d))
            with files[k].open('rb') as f:
                ftp.storbinary('STOR ' + k + '.part', f)
            ftp.rename(k + '.part', k)
            done[k] = now[k]
            print(f'[{i}/{len(todo)}] {k}', flush=True)
        gone = [k for k in old if k not in now]
        for k in gone:
            try:
                ftp.delete(k)
            except ftplib.error_perm:
                pass  # already gone
            del done[k]
            print('removed', k)
    finally:
        save()  # a run that stops halfway carries on from there next time
    ftp.quit()
    print(f'{len(todo)} uploaded, {len(gone)} removed, {len(now) - len(todo)} unchanged')


def pull(root):
    ftp, n = connect(), 0

    def walk(d):
        nonlocal n
        for name, facts in list(ftp.mlsd(d)):
            if facts['type'] not in ('file', 'dir') or name.startswith('.') or name in SKIP:
                continue
            if '/' in name or '\\' in name:
                continue
            path = f'{d}/{name}' if d else name
            if facts['type'] == 'dir':
                walk(path)
                continue
            (root / path).parent.mkdir(parents=True, exist_ok=True)
            with (root / path).open('wb') as f:
                ftp.retrbinary('RETR ' + path, f.write)
            n += 1

    walk('')
    ftp.quit()
    if not (root / 'index.html').is_file():
        sys.exit('no index.html on the server, is the FTP account pointed at the drircade folder?')
    print(f'{n} files downloaded')


if __name__ == '__main__':
    if len(sys.argv) != 3 or sys.argv[1] not in ('deploy', 'pull'):
        sys.exit(__doc__)
    {'deploy': deploy, 'pull': pull}[sys.argv[1]](Path(sys.argv[2]))
