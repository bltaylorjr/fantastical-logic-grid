#!/usr/bin/env python3
"""Independent checker for every puzzle generator (SAT based, python-sat).

For each dumped puzzle:
  * the engine's answer obeys every rule (checked by the SAT model),
  * no second answer exists (uniqueness),
  * for each removable given / clue: is it needed for uniqueness?
Prints one JSON line per puzzle.
usage: verify.py in.jsonl > out.jsonl
"""
import json, sys, itertools
from pysat.solvers import Cadical153
from pysat.card import CardEnc, EncType
from pysat.formula import IDPool


class M:
    def __init__(self):
        self.pool = IDPool()
        self.cls = []          # rule clauses
        self.items = []        # (name, [clauses]) removable
        self.sol = []          # literals of the engine's answer
        self.cut = None        # lazy cut generator: model -> list of clauses or []

    def v(self, *k):
        return self.pool.id(k)

    def add(self, c):
        self.cls.append(list(c))

    def card(self, lits, k, kind='eq'):
        f = {'eq': CardEnc.equals, 'le': CardEnc.atmost, 'ge': CardEnc.atleast}[kind]
        enc = f(lits=lits, bound=k, vpool=self.pool, encoding=EncType.seqcounter if kind != 'eq' or len(lits) < 60 else EncType.totalizer)
        return [list(c) for c in enc.clauses]

    def exactly(self, lits, k=1, into=None):
        cl = self.card(lits, k, 'eq')
        (into if into is not None else self.cls).extend(cl)
        return cl


def run(m):
    """Return dict: ok (answer valid), unique, needed[] per item."""
    s = Cadical153()
    for c in m.cls:
        s.add_clause(c)
    sel = []
    for i, (name, cl) in enumerate(m.items):
        a = m.v('__sel', i)
        sel.append(a)
        for c in cl:
            s.add_clause([-a] + c)
    # 1. the engine's answer satisfies everything
    ok = s.solve(assumptions=sel + m.sol)
    if ok and m.cut:
        ok = not m.cut(set(l for l in s.get_model() if l > 0), check_only=True)
    if not ok:
        return {'ok': False}
    s.add_clause([-l for l in m.sol])  # block it

    def another(assume):
        while True:
            if not s.solve(assumptions=assume):
                return False
            if not m.cut:
                return True
            cuts = m.cut(set(l for l in s.get_model() if l > 0))
            if not cuts:
                return True
            for c in cuts:
                s.add_clause(c)
    unique = not another(sel)
    needed = []
    if unique:
        for i in range(len(sel)):
            needed.append(another(sel[:i] + sel[i + 1:]))
    s.delete()
    return {'ok': True, 'unique': unique, 'needed': needed, 'items': [n for n, _ in m.items]}


# ---------------- latin helpers ----------------

def latin(m, N, cells=None):
    x = lambda c, d: m.v('x', c, d)
    for c in range(N * N):
        m.exactly([x(c, d) for d in range(1, N + 1)])
    for r in range(N):
        for d in range(1, N + 1):
            m.exactly([x(r * N + k, d) for k in range(N)])
            m.exactly([x(k * N + r, d) for k in range(N)])
    return x


def givens_items(m, x, givens, label='given'):
    for c, d in enumerate(givens):
        if d:
            m.items.append((f'{label}:{c}', [[x(c, d)]]))


def sol_lits(m, x, sol):
    m.sol = [x(c, d) for c, d in enumerate(sol) if d]


# ---------------- games ----------------

def g_np(d):
    m = M(); N = d['size']; br, bc = d['box']
    x = lambda c, v: m.v('x', c, v)
    units = []
    for r in range(N):
        units.append([r * N + k for k in range(N)])
        units.append([k * N + r for k in range(N)])
    for b0 in range(0, N, br):
        for b1 in range(0, N, bc):
            units.append([(b0 + i) * N + b1 + j for i in range(br) for j in range(bc)])
    if 'diagonal' in d['variants']:
        units.append([i * N + i for i in range(N)])
        units.append([i * N + N - 1 - i for i in range(N)])
    for c in range(N * N):
        m.exactly([x(c, v) for v in range(1, N + 1)])
    for u in units:
        for v in range(1, N + 1):
            m.exactly([x(c, v) for c in u])
    if 'parity' in d['variants']:
        ev = set(d['evenCells'])
        for c in range(N * N):
            for v in range(1, N + 1):
                if (v % 2 == 0) != (c in ev):
                    m.add([-x(c, v)])
    givens_items(m, x, d['givens'])
    sol_lits(m, x, d['solution'])
    return m


def cage_ok(op, t, vals):
    if op == '=': return vals[0] == t
    if op == '+': return sum(vals) == t
    if op == '×':
        p = 1
        for v in vals: p *= v
        return p == t
    if len(vals) != 2: return False
    a, b = max(vals), min(vals)
    if op == '−': return a - b == t
    if op == '÷': return a == t * b
    return False


def g_cm(d):
    m = M(); N = d['size']
    x = latin(m, N)
    for k, cg in enumerate(d['cages']):
        cells = cg['cells']
        tv = []
        for vals in itertools.product(range(1, N + 1), repeat=len(cells)):
            if not cage_ok(cg['op'], cg['target'], vals):
                continue
            # same row/col repeats are impossible anyway (latin), skip them to keep it small
            bad = False
            for i in range(len(cells)):
                for j in range(i):
                    if vals[i] == vals[j] and (cells[i] // N == cells[j] // N or cells[i] % N == cells[j] % N):
                        bad = True
            if bad: continue
            t = m.v('cage', k, vals)
            tv.append(t)
            for c, v in zip(cells, vals):
                m.add([-t, x(c, v)])
        m.add(tv)
    givens_items(m, x, [0] * (N * N))  # '=' cages are cages, not removable
    sol_lits(m, x, d['solution'])
    return m


def g_sc(d):
    m = M(); R = d['size']; C = d['cols']; sol = d['solution']
    white = [v > 0 for v in sol]
    x = lambda c, v: m.v('x', c, v)
    for c in range(R * C):
        if white[c]:
            m.exactly([x(c, v) for v in range(1, 10)])
    clue_at = {c[0]: c for c in d['clues']}
    runs = []
    for i in range(R * C):
        if white[i]: continue
        for di, step in ((1, 1), (2, C)):
            cells = []
            k = i + step
            while k < R * C and white[k] and not (step == 1 and k % C == 0):
                cells.append(k); k += step
            if cells:
                if i not in clue_at or not clue_at[i][di]:
                    raise Exception(f'run without clue at {i}')
                runs.append((cells, clue_at[i][di]))
    for cells, s in runs:
        for v in range(1, 10):
            m.cls.extend(m.card([x(c, v) for c in cells], 1, 'le'))
        combos = [cs for cs in itertools.combinations(range(1, 10), len(cells)) if sum(cs) == s]
        if not combos:
            raise Exception('impossible run')
        tv = []
        for cs in combos:
            t = m.v('combo', tuple(cells), cs); tv.append(t)
            for c in cells:
                m.add([-t] + [x(c, v) for v in cs])
        m.add(tv)
    givens_items(m, x, d['givens'])
    sol_lits(m, x, sol)
    return m


def line_dfa(m, cells, clue, lit, tag):
    """cells: list of cell ids; lit(c) true = shaded. Deterministic automaton."""
    clue = [k for k in clue if k > 0]
    # states: ('G', j) gap before block j (j = len -> end), ('B', j, k) k cells of block j done
    def delta(s, v):
        if s[0] == 'G':
            j = s[1]
            if not v: return s
            if j == len(clue): return None
            return ('B', j, 1) if clue[j] > 1 else ('E', j)
        if s[0] == 'B':
            j, k = s[1], s[2]
            if not v: return None
            return ('B', j, k + 1) if k + 1 < clue[j] else ('E', j)
        # 'E' block j complete; need a 0 next
        j = s[1]
        if v: return None
        return ('G', j + 1)
    st = lambda i, s: m.v('dfa', tag, i, s)
    layer = {('G', 0)}
    m.add([st(0, ('G', 0))])
    for i, c in enumerate(cells):
        nxt = set()
        for s in layer:
            for v in (0, 1):
                t = delta(s, v)
                l = lit(c) if v else -lit(c)
                if t is None:
                    m.add([-st(i, s), -l])
                else:
                    nxt.add(t)
                    m.add([-st(i, s), -l, st(i + 1, t)])
        layer = nxt
    acc = [('G', len(clue))] + ([('E', len(clue) - 1)] if clue else [])
    n = len(cells)
    for s in layer:
        if s not in acc:
            m.add([-st(n, s)])


def g_pg(d):
    m = M(); R = d['size']; C = d['cols']
    lit = lambda c: m.v('s', c)
    for r, cl in enumerate(d['rowClues']):
        line_dfa(m, [r * C + k for k in range(C)], cl, lit, ('r', r))
    for k, cl in enumerate(d['colClues']):
        line_dfa(m, [r * C + k for r in range(R)], cl, lit, ('c', k))
    for c, g in enumerate(d['givens']):
        if g:
            m.items.append((f'given:{c}', [[lit(c) if g == 1 else -lit(c)]]))
    m.sol = [lit(c) if v == 1 else -lit(c) for c, v in enumerate(d['solution'])]
    return m


def g_ml(d):
    m = M(); N = d['size']
    x = latin(m, N)
    for s in d['signs']:
        a = s['c']; b = a + 1 if s['d'] == 'r' else a + N
        lo, hi = (a, b) if s['lt'] else (b, a)
        cl = [[-x(lo, u), -x(hi, w)] for u in range(1, N + 1) for w in range(1, N + 1) if u >= w]
        m.items.append((f"sign:{s['c']}{s['d']}", cl))
    givens_items(m, x, d['givens'])
    sol_lits(m, x, d['solution'])
    return m


def g_sk(d):
    m = M(); N = d['size']
    x = latin(m, N)
    lines = []
    for r in range(N):
        row = [r * N + k for k in range(N)]
        lines.append(('left', r, row)); lines.append(('right', r, row[::-1]))
    for k in range(N):
        col = [r * N + k for r in range(N)]
        lines.append(('top', k, col)); lines.append(('bottom', k, col[::-1]))
    for side, i, cells in lines:
        clue = d['clues'][side][i]
        if not clue: continue
        tag = (side, i)
        # mx(j, v): max of first j+1 cells >= v
        mx = lambda j, v: m.v('mx', tag, j, v)
        vis = []
        cl = []
        for j, c in enumerate(cells):
            for v in range(1, N + 1):
                # mx(j,v) <-> mx(j-1,v) or x(c, >=v)
                ors = [x(c, u) for u in range(v, N + 1)] + ([mx(j - 1, v)] if j else [])
                cl.append([-mx(j, v)] + ors)
                for o in ors: cl.append([mx(j, v), -o])
            vj = m.v('vis', tag, j); vis.append(vj)
            # visible <-> value v with not mx(j-1, v)
            if j == 0:
                cl.append([vj])
            else:
                terms = []
                for v in range(1, N + 1):
                    t = m.v('visv', tag, j, v); terms.append(t)
                    cl.append([-t, x(c, v)]); cl.append([-t, -mx(j - 1, v)])
                    cl.append([t, -x(c, v), mx(j - 1, v)])
                cl.append([-vj] + terms)
                for t in terms: cl.append([vj, -t])
        cl += m.card(vis, clue, 'eq')
        m.items.append((f'edge:{side}{i}', cl))
    givens_items(m, x, d['givens'])
    sol_lits(m, x, d['solution'])
    return m


def g_sf(d):
    m = M(); N = d['size']; K = d['stars']
    s = lambda c: m.v('s', c)
    for r in range(N):
        m.exactly([s(r * N + k) for k in range(N)], K)
        m.exactly([s(k * N + r) for k in range(N)], K)
    regs = {}
    for c, g in enumerate(d['regions']):
        regs.setdefault(g, []).append(c)
    for g, cs in regs.items():
        m.exactly([s(c) for c in cs], K)
    for r in range(N):
        for k in range(N):
            for dr, dk in ((0, 1), (1, -1), (1, 0), (1, 1)):
                rr, kk = r + dr, k + dk
                if 0 <= rr < N and 0 <= kk < N:
                    m.add([-s(r * N + k), -s(rr * N + kk)])
    for c, g in enumerate(d['givens']):
        if g:
            m.items.append((f'given:{c}', [[s(c) if g == 1 else -s(c)]]))
    m.sol = [s(c) if v == 1 else -s(c) for c, v in enumerate(d['solution'])]
    return m


def g_ll(d):
    m = M(); R = d['size']; C = d['cols']
    W = C + 1; H = (R + 1) * C; E = H + R * W
    hE = lambda r, c: r * C + c
    vE = lambda r, c: H + r * W + c
    e = lambda i: m.v('e', i)
    ends = {}
    for r in range(R + 1):
        for c in range(C): ends[hE(r, c)] = (r * W + c, r * W + c + 1)
    for r in range(R):
        for c in range(C + 1): ends[vE(r, c)] = (r * W + c, (r + 1) * W + c)
    dots = {}
    for i, (a, b) in ends.items():
        dots.setdefault(a, []).append(i); dots.setdefault(b, []).append(i)
    for dd, es in dots.items():
        lits = [e(i) for i in es]
        # degree 0 or 2
        for i in range(len(lits)):
            m.add([-lits[i]] + [lits[j] for j in range(len(lits)) if j != i])
        for a, b, c in itertools.combinations(lits, 3):
            m.add([-a, -b, -c])
    m.add([e(i) for i in range(E)])
    for c, k in enumerate(d['clues']):
        if k < 0: continue
        r, cc = divmod(c, C)
        sides = [e(hE(r, cc)), e(vE(r, cc + 1)), e(hE(r + 1, cc)), e(vE(r, cc))]
        m.items.append((f'clue:{c}', m.card(sides, k, 'eq')))
    for i, g in enumerate(d['givens']):
        if g:
            m.items.append((f'given:{i}', [[e(i) if g == 1 else -e(i)]]))
    m.sol = [e(i) if v == 1 else -e(i) for i, v in enumerate(d['solution'])]

    def cut(model, check_only=False):
        on = [i for i in range(E) if e(i) in model]
        adj = {}
        for i in on:
            a, b = ends[i]; adj.setdefault(a, []).append((b, i)); adj.setdefault(b, []).append((a, i))
        seen = set(); comps = []
        for i in on:
            if i in seen: continue
            stack = [i]; comp = set()
            while stack:
                j = stack.pop()
                if j in comp: continue
                comp.add(j)
                for dd in ends[j]:
                    for _, k in adj[dd]:
                        if k not in comp: stack.append(k)
            seen |= comp; comps.append(comp)
        if len(comps) <= 1:
            return []
        if check_only:
            return True
        out = []
        for comp in comps:
            for f in range(E):
                if f not in comp:
                    out.append([-e(i) for i in comp] + [-e(f)])
        return out
    m.cut = cut
    return m


def g_ib(d):
    m = M(); C = d['cols']; isl = d['islands']; links = d['links']
    # recompute links independently
    at = {(s['r'], s['c']): i for i, s in enumerate(isl)}
    mine = []
    R = d['size']
    for a, s in enumerate(isl):
        for c in range(s['c'] + 1, C):
            if (s['r'], c) in at: mine.append((a, at[(s['r'], c)], 'h')); break
        for r in range(s['r'] + 1, R):
            if (r, s['c']) in at: mine.append((a, at[(r, s['c'])], 'v')); break
    if sorted(mine) != sorted((l['a'], l['b'], l['dir']) for l in links):
        raise Exception('links differ from map')
    b1 = lambda k: m.v('b1', k); b2 = lambda k: m.v('b2', k)
    for k in range(len(links)):
        m.add([-b2(k), b1(k)])
    inc = [[] for _ in isl]
    for k, l in enumerate(links):
        inc[l['a']].append(k); inc[l['b']].append(k)
    for i, s in enumerate(isl):
        lits = [b1(k) for k in inc[i]] + [b2(k) for k in inc[i]]
        m.exactly(lits, s['n'])
    for k, h in enumerate(links):
        if h['dir'] != 'h': continue
        r = isl[h['a']]['r']; c1 = isl[h['a']]['c']; c2 = isl[h['b']]['c']
        for f, v in enumerate(links):
            if v['dir'] != 'v': continue
            c = isl[v['a']]['c']; r1 = isl[v['a']]['r']; r2 = isl[v['b']]['r']
            if r1 < r < r2 and c1 < c < c2:
                m.add([-b1(k), -b1(f)])
    sol = d['solution']
    cnt = [0 if v == 3 else v for v in sol]   # 3 = no bridge
    if not all(sum(cnt[k] for k in inc[i]) == s['n'] for i, s in enumerate(isl)):
        raise Exception('solution does not fill the islands')
    m.sol = []
    for k, n in enumerate(cnt):
        m.sol += [b1(k) if n >= 1 else -b1(k), b2(k) if n >= 2 else -b2(k)]

    def cut(model, check_only=False):
        parent = list(range(len(isl)))
        def find(i):
            while parent[i] != i: i = parent[i]
            return i
        for k, l in enumerate(links):
            if b1(k) in model:
                parent[find(l['a'])] = find(l['b'])
        groups = {}
        for i in range(len(isl)): groups.setdefault(find(i), set()).add(i)
        if len(groups) <= 1: return []
        if check_only: return True
        out = []
        for g in groups.values():
            out.append([b1(k) for k, l in enumerate(links) if (l['a'] in g) != (l['b'] in g)])
        return out
    m.cut = cut
    return m


def g_flg(d):
    m = M(); K = d['K']; N = d['N']; sol = d['sol']
    # y(c, i, e): item i of category c belongs to entity e; category 0 item e = entity e
    def y(c, i, e):
        return m.v('y', c, i, e)
    for i in range(N):
        for e in range(N):
            m.add([y(0, i, e)] if i == e else [-y(0, i, e)])
    for c in range(1, K):
        for i in range(N):
            m.exactly([y(c, i, e) for e in range(N)])
        for e in range(N):
            m.exactly([y(c, i, e) for i in range(N)])
    cat = lambda g: g // N
    it = lambda g: g % N
    P = lambda g, e: y(cat(g), it(g), e)
    V = lambda e, o, k: y(o, k, e)   # entity e has value k in ordinal category o
    E = range(N)
    for n, cl in enumerate(d['clues']):
        t = cl['type']; out = []
        if t == 'is':
            for e in E: out.append([-P(cl['a'], e), P(cl['b'], e)])
        elif t == 'not':
            for e in E: out.append([-P(cl['a'], e), -P(cl['b'], e)])
        elif t == 'neither':
            for x in cl['xs']:
                for e in E: out.append([-P(x, e), -P(cl['b'], e)])
        elif t == 'either':
            for e in E:
                out.append([-P(cl['a'], e), P(cl['b1'], e), P(cl['b2'], e)])
                out.append([-P(cl['a'], e), -P(cl['b1'], e), -P(cl['b2'], e)])
        elif t == 'pairs':
            # {ent(x1), ent(x2)} == {ent(y1), ent(y2)} with x1,x2 different entities
            for e in E:
                out.append([-P(cl['x1'], e), P(cl['y1'], e), P(cl['y2'], e)])
                out.append([-P(cl['x2'], e), P(cl['y1'], e), P(cl['y2'], e)])
                out.append([-P(cl['x1'], e), -P(cl['x2'], e)])
        elif t == 'allDiff':
            for a, b in itertools.combinations(cl['items'], 2):
                for e in E: out.append([-P(a, e), -P(b, e)])
        elif t in ('less', 'diff'):
            o = cl['o']
            for ea in E:
                for eb in E:
                    for ka in range(N):
                        for kb in range(N):
                            good = (ka < kb) if t == 'less' else (kb - ka == cl['d'])
                            if ea == eb and ka != kb: continue
                            if ea == eb: good = False
                            if not good:
                                out.append([-P(cl['a'], ea), -P(cl['b'], eb), -V(ea, o, ka), -V(eb, o, kb)])
        elif t == 'ifthen':
            p0, p1 = cl['p']; q0, q1 = cl['q']
            for e in E:
                for f in E:
                    # same(p) at e and q0 at f, q1 not at f -> violation
                    out.append([-P(p0, e), -P(p1, e), -P(q0, f), P(q1, f)])
        else:
            raise Exception('unknown clue type ' + t)
        m.items.append((f'clue{n+1}:{t}', out))
    m.sol = []
    for c in range(1, K):
        for e in range(N):
            m.sol.append(y(c, sol[c][e], e))
    return m


GAMES = dict(np=g_np, cm=g_cm, sc=g_sc, pg=g_pg, ml=g_ml, sk=g_sk, sf=g_sf, ll=g_ll, ib=g_ib, flg=g_flg)

if __name__ == '__main__':
    for line in open(sys.argv[1]):
        rec = json.loads(line)
        if 'error' in rec:
            print(json.dumps({'g': rec['g'], 't': rec['t'], 'seed': rec['seed'], 'genError': rec['error']})); continue
        try:
            m = GAMES[rec['g']](rec['data'])
            r = run(m)
        except Exception as ex:
            r = {'ok': False, 'exc': repr(ex)}
        redundant = [n for n, need in zip(r.get('items', []), r.get('needed', [])) if not need]
        print(json.dumps({'g': rec['g'], 't': rec['t'], 'seed': rec['seed'], 'ok': r.get('ok'), 'unique': r.get('unique'),
                          'nItems': len(r.get('items', [])), 'notNeeded': redundant, 'exc': r.get('exc')}), flush=True)
