#!/usr/bin/env python3
"""Static checks for the portfolio. Dev-only; never shipped."""
import os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
fails = []

# 1. every referenced asset exists on disk (catches case-sensitivity bugs)
for attr in ('src', 'href'):
    for ref in re.findall(r'%s="((?!https?:|mailto:|#|data:)[^"]+)"' % attr, html):
        if not os.path.exists(os.path.join(ROOT, ref)):
            fails.append('missing asset: %s' % ref)

# 2. tag balance
for tag in ('div', 'section', 'figure', 'ul', 'li', 'button', 'a'):
    o = len(re.findall(r'<%s[\s>]' % tag, html))
    c = len(re.findall(r'</%s>' % tag, html))
    if o != c:
        fails.append('unbalanced <%s>: %d open, %d close' % (tag, o, c))

# 2b. proper nesting (tag counts alone miss <div><main></div></main>)
from html.parser import HTMLParser

VOID = {'area','base','br','col','embed','hr','img','input','link',
        'meta','param','source','track','wbr'}

class Nest(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.errors = []
    def handle_starttag(self, tag, attrs):
        if tag not in VOID:
            self.stack.append((tag, self.getpos()[0]))
    def handle_startendtag(self, tag, attrs):
        pass
    def handle_endtag(self, tag):
        if tag in VOID:
            return
        if not self.stack:
            self.errors.append('stray </%s> at line %d' % (tag, self.getpos()[0]))
            return
        if self.stack[-1][0] == tag:
            self.stack.pop()
            return
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                bad = self.stack[i + 1:]
                self.errors.append(
                    'improper nesting: </%s> at line %d closes over %s'
                    % (tag, self.getpos()[0],
                       ', '.join('<%s> (line %d)' % b for b in bad)))
                del self.stack[i:]
                return
        self.errors.append('unmatched </%s> at line %d' % (tag, self.getpos()[0]))

_n = Nest()
_n.feed(html)
fails.extend(_n.errors)
fails.extend('never closed: <%s> at line %d' % t for t in _n.stack)

# 3. external links open in a new tab, safely
for tag in re.findall(r'<a\b[^>]*>', html):
    href = re.search(r'href="(https?:[^"]+)"', tag)
    if href and ('_blank' not in tag or 'noopener' not in tag):
        fails.append('external link missing target/rel: %s' % href.group(1))

# 4. no hardcoded colours outside the tokens file
CSS = os.path.join(ROOT, 'assets/css')
LEGACY = {'templatemo-style.css', 'owl.css', 'lightbox.css',
          'flex-slider.css', 'fontawesome.css'}
for name in sorted(os.listdir(CSS)):
    if name == '01-tokens.css' or not name.endswith('.css'):
        continue
    if name in LEGACY:
        continue  # removed in Task 9; not worth reporting on every run
    css = open(os.path.join(CSS, name), encoding='utf-8').read()
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    # mask/clip stencils are alpha channels, not theme colours: they cannot be
    # themed and must not be tokenised. Exempt the whole declaration.
    css = re.sub(r'(-webkit-)?(mask|clip-path)[a-z-]*\s*:[^;]+;', '', css)
    for lit in re.findall(r'#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(', css):
        fails.append('hardcoded colour in %s: %s' % (name, lit))

# 4b. filter chips and card tags must agree in both directions
chips = set(re.findall(r'<button[^>]*class="chip"[^>]*data-filter="([^"]+)"', html))
chips |= set(re.findall(r'data-filter="([^"]+)"[^>]*class="chip"', html))
tags = set()
for group in re.findall(r'data-tags="([^"]*)"', html):
    tags |= set(group.split())
if chips:
    for t in sorted(tags - chips):
        fails.append('card tag "%s" has no filter chip' % t)
    for c in sorted(chips - tags - {'all'}):
        fails.append('filter chip "%s" matches no card' % c)

# 4c. if JS toggles visibility via the hidden property, CSS must enforce it:
# the UA [hidden] rule loses to any author rule that sets display.
JS = os.path.join(ROOT, 'assets/js')
uses_hidden = any(
    re.search(r'\.hidden\s*=', open(os.path.join(JS, f), encoding='utf-8').read())
    for f in os.listdir(JS) if f.endswith('.js')
)
if uses_hidden:
    all_css = ''.join(
        open(os.path.join(CSS, f), encoding='utf-8').read()
        for f in os.listdir(CSS) if f.endswith('.css'))
    if not re.search(r'\[hidden\][^{]*\{[^}]*display:\s*none', all_css):
        fails.append('JS toggles .hidden but no CSS [hidden] { display: none } rule '
                     'exists; author display rules will override the UA default')

# 4d. every hero stat must either match a count derived from the page, or be
# listed in CLAIMS. Matching neither is a FAIL, so a new stat can't slip
# through unchecked.
DERIVED = {
    'personal': len(re.findall(r'<li class="card', html)),
    'Google Play': len(set(re.findall(
        r'play\.google\.com/store/apps/details\?id=([\w.]+)', html))),
    'technologies': len(re.findall(r'<li class="tile"', html)),
}

# User-supplied claims — not machine-verifiable. Note: "years of" runs from
# Jan 2024 and excludes the Learnship internship on purpose.
CLAIMS = ('years of', 'enterprise projects', 'domains', 'HackerRank')

for item in re.findall(r'<li class="stat">(.*?)</li>', html, re.S):
    num = re.search(r'data-count="(\d+)"', item)
    if not num:
        continue
    label = ' '.join(re.sub(r'<[^>]+>', ' ', item).split())
    accounted = False
    for key, actual in DERIVED.items():
        if key not in label:
            continue
        accounted = True
        if int(num.group(1)) != actual:
            fails.append('hero stat "%s" says %s but the page contains %d'
                         % (key, num.group(1), actual))
    if not accounted and not any(c in label for c in CLAIMS):
        fails.append('hero stat "%s" is neither derivable from the page nor '
                     'listed in CLAIMS; add a derivation or record it as a '
                     'claim in scripts/check.py' % label)

# 6. env(safe-area-inset-*) silently resolves to 0 without viewport-fit=cover.
vp = re.search(r'<meta name="viewport" content="([^"]+)"', html)
if not vp:
    fails.append('no viewport meta tag')
elif 'viewport-fit=cover' not in vp.group(1):
    fails.append('viewport meta lacks viewport-fit=cover; the bottom bar would '
                 'sit under the iPhone home indicator')

# 7. the shell breakpoint must equal --container + --sidebar-w. Media queries
# can't read custom properties, so keep the duplicated literal honest.
tokens_css = open(os.path.join(CSS, '01-tokens.css'), encoding='utf-8').read()
layout_css = open(os.path.join(CSS, '03-layout.css'), encoding='utf-8').read()

def _rem(name):
    m = re.search(r'--%s:\s*([\d.]+)rem' % name, tokens_css)
    return float(m.group(1)) if m else None

_container, _sidebar = _rem('container'), _rem('sidebar-w')
if _container is None or _sidebar is None:
    fails.append('--container or --sidebar-w missing or not in rem')
else:
    want = _container + _sidebar
    HERO = 53.0  # the hero's own two-column threshold
    found = [float(v) for v in
             re.findall(r'@media\s*\(min-width:\s*([\d.]+)rem\s*\)', layout_css)]
    if not any(abs(v - want) < 1e-6 for v in found):
        fails.append('no shell breakpoint at %grem in 03-layout.css '
                     '(--container + --sidebar-w)' % want)
    for v in found:
        if abs(v - want) > 1e-6 and abs(v - HERO) > 1e-6:
            fails.append('unexpected rem breakpoint %grem in 03-layout.css; '
                         'only %grem and %grem are allowed' % (v, want, HERO))

for v in re.findall(r'@media\s*\((?:min|max)-width:\s*(\d+)px\s*\)', layout_css):
    fails.append('px-based breakpoint %spx in 03-layout.css; use the derived '
                 'rem value' % v)

# 8. components must query their container, not the window
comp_css = open(os.path.join(CSS, '04-components.css'), encoding='utf-8').read()
comp_css = re.sub(r'/\*.*?\*/', '', comp_css, flags=re.S)
for m in re.findall(r'@media[^{]*(?:min|max)-width[^{]*', comp_css):
    fails.append('width-based @media in 04-components.css: %s' % ' '.join(m.split()))

# 9. a @container query with no container-type matches nothing
_all_css = ''.join(
    open(os.path.join(CSS, f), encoding='utf-8').read()
    for f in sorted(os.listdir(CSS)) if f.endswith('.css'))
if '@container' in _all_css and not re.search(r'container-type\s*:', _all_css):
    fails.append('@container queries exist but no container-type is declared')

# 5. the pre-paint boot script must be inline in <head>
head = html.split('</head>')[0]
if 'data-theme' not in head:
    fails.append('no pre-paint theme boot script in <head>')

# 10. hero h1 and pitch must be visible at first paint, not waiting on JS
for pat in (r'<h1 class="hero__name"[^>]*>', r'<p class="hero__pitch"[^>]*>'):
    m = re.search(pat, html)
    if not m or 'data-reveal' in m.group(0):
        fails.append('hero h1/pitch missing or carries data-reveal: %s' % pat)

# 11. no third-party font or analytics requests in <head>
for bad in ('googletagmanager', 'fonts.googleapis.com'):
    if bad in head:
        fails.append('<head> references %s' % bad)

# 12. first-paint JS (static import graph from main.js) <= 30 KB gzip
import gzip

def first_paint_js_bytes():
    seen, total, todo = set(), 0, ['main.js']
    first_paint_js_bytes.seen = seen
    while todo:
        f = todo.pop()
        if f in seen:
            continue
        seen.add(f)
        data = open(os.path.join(JS, f), 'rb').read()
        total += len(gzip.compress(data))
        src = data.decode('utf-8')
        todo += [os.path.basename(m) for m in re.findall(
            r"(?:import\s[^;'\"]*?from\s*|import\s*)['\"](\./[^'\"]+\.js)['\"]", src)]
    return total

_fp = first_paint_js_bytes()
if _fp > 30720:
    fails.append('first-paint JS is %d bytes gzip, over the 30720 budget' % _fp)

# 18. metric-matched fallback faces, so the font swap doesn't shift layout
_base = open(os.path.join(CSS, '02-base.css'), encoding='utf-8').read()
_tok = open(os.path.join(CSS, '01-tokens.css'), encoding='utf-8').read()
_ff = re.findall(r'@font-face\s*\{([^}]*)\}', _base)
for fam, var_pat in (('Lato', r'--font-(?:display|body):\s*([^;]*);'),
                     ('JetBrains Mono', r'--font-mono:\s*([^;]*);')):
    fb = fam + ' Fallback'
    blocks = [b for b in _ff if re.search(r'font-family:\s*"%s"' % re.escape(fb), b)]
    if not blocks:
        fails.append('no @font-face for "%s" in 02-base.css' % fb)
    else:
        b = blocks[0]
        for need in ('src: local(', 'size-adjust', 'ascent-override',
                     'descent-override', 'line-gap-override'):
            if need not in b:
                fails.append('"%s" @font-face lacks %s' % (fb, need))
    for stack in re.findall(var_pat, _tok):
        if '"%s", "%s"' % (fam, fb) not in stack:
            fails.append('font stack must list "%s" right after "%s"' % (fb, fam))

# 13. WCAG 2.1 contrast, computed from 01-tokens.css
def _block(sel):
    m = re.search(re.escape(sel) + r'\s*\{(.*?)\n\}', _tok, re.S)
    return dict(re.findall(r'(--[\w-]+):\s*([^;]+);', re.sub(r'/\*.*?\*/', '', m.group(1), flags=re.S))) if m else {}

def _hex(v):
    v = v.strip().lstrip('#')
    if len(v) == 3:
        v = ''.join(c * 2 for c in v)
    return tuple(int(v[i:i + 2], 16) / 255 for i in (0, 2, 4))

def _lum(rgb):
    f = lambda c: c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = map(f, rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b

def _ratio(a, b):
    la, lb = sorted((_lum(_hex(a)), _lum(_hex(b))), reverse=True)
    return (la + 0.05) / (lb + 0.05)

_day = _block(':root')
_themes = {'day': _day, 'night': dict(_day, **_block(':root[data-theme="night"]'))}

def _val(theme, name):
    v = _themes[theme].get(name, '').strip()
    m = re.fullmatch(r'var\((--[\w-]+)\)', v)
    if m:
        v = _themes[theme].get(m.group(1), '').strip()
    return v

for _t in _themes:
    for _name, _bgs, _min in (('--text', ('--canvas', '--surface'), 4.5),
                              ('--text-muted', ('--canvas', '--surface'), 4.5),
                              ('--accent-ink', ('--canvas', '--surface'), 4.5),
                              ('--secondary', ('--canvas', '--surface'), 4.5),
                              ('--accent', ('--canvas',), 3.0)):
        for _bg in _bgs:
            try:
                _r = _ratio(_val(_t, _name), _val(_t, _bg))
            except (ValueError, IndexError):
                fails.append('cannot parse %s %s / %s' % (_t, _name, _bg))
                continue
            if _r < _min:
                fails.append('contrast %s %s on %s is %.2f:1, needs %.1f'
                             % (_t, _name, _bg, _r, _min))

# 14. no colour literals in first-party JS (assets/vendor/ is not scanned)
for _f in sorted(os.listdir(JS)):
    if not _f.endswith('.js'):
        continue
    _src = open(os.path.join(JS, _f), encoding='utf-8').read()
    _src = re.sub(r'/\*.*?\*/', '', _src, flags=re.S)
    _src = re.sub(r'(^|[^:])//[^\n]*', r'\1', _src)
    for _lit in re.findall(r'#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(', _src):
        fails.append('colour literal in %s: %s' % (_f, _lit))

# 15. the old hero sky (washes, stars, birds) and its tokens are retired
for _bad in ('hero__star', 'hero__bird', 'hero__wash'):
    if _bad in html:
        fails.append('index.html still contains %s' % _bad)
for _f in sorted(os.listdir(CSS)):
    if _f.endswith('.css'):
        _c = open(os.path.join(CSS, _f), encoding='utf-8').read()
        for _bad in ('--sky-', '--wash-', '--star-opacity', '--bird-opacity'):
            if _bad in _c:
                fails.append('%s still contains %s' % (_f, _bad))

# 16. depth markers: layers never hold text, and depth never shares an element with reveal
class _Depth(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack, self.layer_depth, self.errors = [], 0, []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if 'data-depth' in a and 'data-reveal' in a:
            self.errors.append('<%s> has both data-depth and data-reveal (line %d)' % (tag, self.getpos()[0]))
        if tag in VOID:
            return
        is_layer = a.get('data-depth') == 'layer'
        self.stack.append(is_layer)
        if is_layer:
            self.layer_depth += 1
    def handle_endtag(self, tag):
        if tag in VOID or not self.stack:
            return
        if self.stack.pop():
            self.layer_depth -= 1
    def handle_data(self, data):
        if self.layer_depth and data.strip():
            self.errors.append('text inside data-depth="layer" (line %d): %r' % (self.getpos()[0], data.strip()[:30]))

_d = _Depth()
_d.feed(html)
fails.extend(_d.errors)

# 17. vendored Three.js: local only, pinned, referenced, and never on the first-paint path
for _f in sorted(os.listdir(JS)):
    if _f.endswith('.js'):
        _src = open(os.path.join(JS, _f), encoding='utf-8').read()
        if re.search(r"(?:from\s*|import\s*\(?\s*)['\"]https?:", _src):
            fails.append('%s imports from a URL; vendor it under assets/vendor/' % _f)

_hs_path = os.path.join(JS, 'hero-scene.js')
VENDOR = os.path.join(ROOT, 'assets/vendor')
if not os.path.exists(_hs_path):
    fails.append('assets/js/hero-scene.js is missing')
else:
    _hs = open(_hs_path, encoding='utf-8').read()
    if not re.match(r'//\s*three r\d+', _hs):
        fails.append('hero-scene.js must start with a "// three rNNN (vendored)" comment')
    _three = re.findall(r"from\s*['\"]([^'\"]*three[^'\"]*)['\"]", _hs)
    if not _three or any(not t.startswith('../vendor/') for t in _three):
        fails.append('hero-scene.js must import Three.js only from ../vendor/')
    if 'hero-scene.js' in first_paint_js_bytes.seen:
        fails.append('hero-scene.js is on the first-paint import graph; it must be dynamic-import only')
    if os.path.isdir(VENDOR):
        _refs = set(os.path.basename(t) for t in _three)
        _todo = list(_refs)
        while _todo:
            _v = _todo.pop()
            _vp = os.path.join(VENDOR, _v)
            if os.path.exists(_vp):
                for _m in re.findall(r"from\s*['\"]\./([^'\"]+)['\"]", open(_vp, encoding='utf-8').read()):
                    if _m not in _refs:
                        _refs.add(_m); _todo.append(_m)
        for _v in sorted(os.listdir(VENDOR)):
            if _v not in _refs:
                fails.append('assets/vendor/%s is not referenced by hero-scene.js' % _v)
        for _v in _refs:
            if not os.path.exists(os.path.join(VENDOR, _v)):
                fails.append('assets/vendor/%s is referenced but missing' % _v)

# 19. retired violet/magenta values must not linger in any stylesheet
_retired = ('ff4fd8', '255 79 216', '7b5cff', '6c5ce7', '4433c9', 'f5f7fc', '68 51 201')
for _f in sorted(os.listdir(CSS)):
    if _f.endswith('.css'):
        _c = open(os.path.join(CSS, _f), encoding='utf-8').read().lower()
        for _bad in _retired:
            if _bad in _c:
                fails.append('%s still contains retired colour %s' % (_f, _bad))

print('\n'.join('FAIL ' + f for f in fails) if fails else 'OK all checks passed')
sys.exit(1 if fails else 0)
