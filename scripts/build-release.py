"""Build the unindexed RZ release candidate into a new directory."""
import argparse
from hashlib import sha256
from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://ravshanz-portfolio.netlify.app/'
PAGES = 'index about ai-images chinaway component-library documents dreams hyundai kfu-dpo lato mdr perfume petday travel whoosh xflow'.split()


def build(dest):
    if dest.exists() or dest.is_symlink() or ROOT / 'assets' in dest.resolve().parents:
        raise SystemExit('Choose a new output directory outside assets')
    dest.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=dest.parent) as tmp:
        stage = Path(tmp)
        for name in PAGES + ['drive-deal-preview']:
            src = ROOT / (name + '.html')
            if src.is_symlink():
                raise SystemExit(f'Unexpected symlink: {src}')
            data = src.read_bytes()
            # A shared HTML response cannot canonicalize ?lang=en to the default locale.
            if name in ('index', 'about'):
                path = '' if name == 'index' else 'about.html'
                shared = f'<link rel="canonical" href="{BASE}{path}">'.encode()
                data = data.replace(shared, b'')
            (stage / src.name).write_bytes(data)
        # Pin the reviewed asset set, including files outside Git and unmodified LFS media.
        manifest = Path(__file__).with_name('release-assets.sha256')
        for line in manifest.read_text(encoding='utf-8').splitlines():
            digest, name = line.split('  ', 1)
            src = ROOT / name
            if not name.startswith('assets/') or src.resolve() != src or '..' in src.parts:
                raise SystemExit(f'Unsafe asset path: {name}')
            out = stage / name
            out.parent.mkdir(parents=True, exist_ok=True)
            copyfile(src, out)
            h = sha256()
            with out.open('rb') as f:
                for block in iter(lambda: f.read(1024 * 1024), b''):
                    h.update(block)
            if h.hexdigest() != digest:
                raise SystemExit(f'Check Git LFS or review changed asset: {name}')
        # Public routes only. Do not list JS-only translations as independent HTML.
        urls = ET.Element('urlset', xmlns='http://www.sitemaps.org/schemas/sitemap/0.9')
        for name in PAGES:
            path = '' if name == 'index' else name + '.html'
            ET.SubElement(ET.SubElement(urls, 'url'), 'loc').text = BASE + path
        ET.ElementTree(urls).write(stage / 'sitemap.xml', encoding='utf-8', xml_declaration=True)
        (stage / 'robots.txt').write_text('User-agent: *\nDisallow: /\n', encoding='utf-8')
        (stage / '_headers').write_text('/*\n  X-Robots-Tag: noindex, nofollow\n', encoding='utf-8')
        files = [p for p in stage.rglob('*') if p.is_file()]
        size = sum(p.stat().st_size for p in files)
        stage.rename(dest)
        print(f'{dest}: {len(files)} files, {size} bytes, {size/2**20:.2f} MiB')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    build(parser.parse_args().output.absolute())
