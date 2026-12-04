"""specs.txt -> src/runner/specs.json"""
import re, json, pathlib
root = pathlib.Path(__file__).parent
# specs.txt (1–2-tomlar) + specs-t3.txt, … — har tom o‘z faylida
s = '\n'.join(f.read_text(encoding='utf-8') for f in [root / 'specs.txt', *sorted(root.glob('specs-*.txt'))])
specs = {}
for b in re.split(r'^=== ', s, flags=re.M)[1:]:
    head, *secs = re.split(r'^--- ', b, flags=re.M)
    lines = head.strip().split('\n')
    sid = lines[0].strip()
    sp = {'id': sid}
    for ln in lines[1:]:
        k, _, v = ln.partition(':')
        v = v.strip()
        if k == 'libs': sp['libs'] = [x.strip() for x in v.split(',') if x.strip()]
        elif k == 'preview': sp['preview'] = v == 'yes'
        elif k == 'minTests': sp['minTests'] = int(v)
        else: sp[k.strip()] = v
    for sec in secs:
        name, _, body = sec.partition('\n')
        body = body.rstrip('\n') + '\n'
        body = re.sub(r'\n+$', '\n', body)
        if name.startswith('mutant:'):
            sp.setdefault('mutants', []).append({'name': name[7:].strip(), 'code': body})
        else:
            sp[name.strip()] = body.strip('\n') if name.strip() == 'note' else body
    specs[sid] = sp

# umumiy bo‘laklar: '=== @nom' bloki (--- body), ishlatilishi: alohida qatorda '@include nom'
snips = {k[1:]: v.get('body', '') for k, v in specs.items() if k.startswith('@')}
# bo‘laklar ichidagi @include’lar ham (masalan, tf3 → tf1)
for _ in range(5):
    for k, v in snips.items():
        snips[k] = re.sub(r'^@include\s+([\w-]+)\s*$', lambda m: snips[m.group(1)].rstrip('\n'), v, flags=re.M)
specs = {k: v for k, v in specs.items() if not k.startswith('@')}
inc = re.compile(r'^@include\s+([\w-]+)\s*$', re.M)
for sp in specs.values():
    for k, v in list(sp.items()):
        if isinstance(v, str) and '@include' in v:
            sp[k] = inc.sub(lambda m: snips[m.group(1)].rstrip('\n'), v)
(root / 'src' / 'runner' / 'specs.json').write_text(json.dumps(specs, ensure_ascii=False, indent=0), encoding='utf-8')
print(len(specs), 'specs:', ' '.join(specs))
