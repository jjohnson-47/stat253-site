"""Reject broken local links and accidental source/operations publication."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
import json, re, sys

class References(HTMLParser):
    def __init__(self): super().__init__(); self.refs=[]
    def handle_starttag(self, tag, attrs):
        attrs=dict(attrs)
        for key in ('src','href','poster'):
            if attrs.get(key): self.refs.append(attrs[key])


def validate(root, config):
    root=Path(root).resolve(); errors=[]
    for item in config['items']:
        if not (root/item['route']/'index.html').is_file(): errors.append('Missing item: '+item['id'])
    for file in sorted(root.rglob('*')):
        if file.is_symlink(): errors.append('Symlink in artifact: '+str(file.relative_to(root)))
        if not file.is_file(): continue
        rel=file.relative_to(root)
        if any(x in {'authoring','blackboard','reference','docs','tests','scripts','node_modules','.git'} for x in rel.parts) or file.name in {'package.json','package-lock.json','course.json'} or file.suffix in {'.py','.qmd','.docx'}:
            errors.append('Source-only file in artifact: '+str(rel))
        if file.suffix != '.html': continue
        text=file.read_text()
        if re.search(r'https?://(?:[^/]+\.)?polyfill\.io/',text): errors.append('Obsolete polyfill: '+str(rel))
        if 'stat253-course-assets' in text: errors.append('Legacy hosting dependency: '+str(rel))
        parser=References(); parser.feed(text)
        for ref in parser.refs:
            url=urlsplit(ref)
            if url.scheme or url.netloc or not url.path: continue
            path=unquote(url.path)
            if path.startswith('/'):
                errors.append(f'{rel}: root-relative URL breaks project hosting: {ref}'); continue
            target=(file.parent/path).resolve()
            if not target.is_relative_to(root): errors.append(f'{rel}: escapes artifact: {ref}'); continue
            if target.is_dir(): target=target/'index.html'
            if not target.is_file(): errors.append(f'{rel}: missing {ref}')
    if errors: raise ValueError('\n'.join(errors))
    return True

if __name__=='__main__':
    root=Path(__file__).resolve().parents[1]
    validate(root/'_site',json.loads((root/'course.json').read_text()))
    print('Public artifact validated')
