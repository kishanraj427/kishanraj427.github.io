#!/usr/bin/env python3
"""Run Lighthouse (mobile preset) 3 times and print median metrics. Dev-only.

Serve with a compressing server first: npx --yes serve@14 -l 8000
Uses real (devtools) throttling: simulated throttling misestimates localhost.
"""
import json, os, statistics, subprocess, sys, tempfile

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8000/'
THROTTLE = '--throttling-method=devtools'
RUNS = 3
env = dict(os.environ, CHROME_PATH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')

rows = []
for i in range(RUNS):
    out = os.path.join(tempfile.mkdtemp(), 'lh.json')
    subprocess.run(
        ['npx', '--yes', 'lighthouse@12', URL,
         '--only-categories=performance,accessibility', '--output=json',
         '--output-path=' + out, THROTTLE, '--chrome-flags=--headless=new', '--quiet'],
        env=env, check=True)
    d = json.load(open(out))
    a, c = d['audits'], d['categories']
    rows.append((
        a['largest-contentful-paint']['numericValue'],
        a['cumulative-layout-shift']['numericValue'],
        a['total-blocking-time']['numericValue'],
        c['performance']['score'] * 100,
        c['accessibility']['score'] * 100,
    ))

med = [statistics.median(col) for col in zip(*rows)]
print('LCP ms %.0f | CLS %.3f | TBT ms %.0f | perf %.0f | a11y %.0f' % tuple(med))
