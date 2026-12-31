"""Bundle the static site into a single HTML file for local use."""
import base64
import json
import sys
from pathlib import Path

site = Path(__file__).resolve().parents[1] / 'site'
html = (site/'index.html').read_text()
tiles = {}
compact = '--compact' in sys.argv[2:]
for path in sorted((site/'tiles').glob('*/*/*.*')):
    if compact and int(path.parent.name) > 3:
        continue
    mime = 'jpeg' if path.suffix == '.jpg' else 'webp'
    tiles[path.relative_to(site).as_posix()] = (
        f'data:image/{mime};base64,' + base64.b64encode(path.read_bytes()).decode())
places = (site/'data/places.json').read_text().replace('<', r'\u003c')
for css in ['vendor/leaflet.css', 'style.css']:
    html = html.replace(f'<link rel="stylesheet" href="{css}">',
                        '<style>' + (site/css).read_text() + '</style>')
for js in ['vendor/leaflet.js', 'app.js']:
    html = html.replace(f'<script src="{js}"></script>',
                        '<script>\n' + (site/js).read_text() + '\n</script>')
html = html.replace('</head>', '<script>window.atlasPlaces=' + places +
                    ';window.atlasTiles=' + json.dumps(tiles) + ';</script>\n</head>')
html = html.replace('<body>', '<body>\n<!--\n' + (site/'vendor/LICENSE').read_text() + '\n-->')
if compact:
    html = html.replace('<head>', '<head><script>window.atlasMaxZoom=3;</script>')
Path(sys.argv[1]).write_text(html)
