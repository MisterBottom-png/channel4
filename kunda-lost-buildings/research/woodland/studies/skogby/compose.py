from pathlib import Path
open('N3-Skogby.html','w').write(Path('compare.html').read_text().replace('DATAHERE',Path('terrain.json').read_text()))
