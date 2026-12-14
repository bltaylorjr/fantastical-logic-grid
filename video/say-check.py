"""Listens to the narrator: voices every line of the videos with Kokoro, the way
the videos do (video/speech.py), then hears it back with a speech recogniser
(Whisper small.en through sherpa-onnx, free and offline) and lists the lines
where what was heard is not what was written, plus lines spoken too fast or
too slow. A word the voice says wrong shows up as a word the recogniser
can't match.

  pip install -r video/requirements.txt sherpa-onnx
  python3 video/say-check.py web/media/games/*.vtt web/media/intro.en.vtt
  python3 video/say-check.py --promo            # the promo and tip scripts
  python3 video/say-check.py --scenes video/out/scenes.json

The recogniser (about 600 MB) downloads into video/.asr the first time, from
the sherpa-onnx releases on GitHub. Writes video/say-check.json too.
"""
import difflib, json, os, re, sys, tarfile, urllib.request
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from speech import phonemes, spoken  # noqa: E402

ASR = os.environ.get('ASR_DIR', os.path.join(HERE, '.asr'))
ASR_URL = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-whisper-small.en.tar.bz2'
KDIR = os.environ.get('KOKORO_DIR', os.path.join(HERE, '.kokoro'))
KURL = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/'
VOICE = os.environ.get('VOICE', 'am_michael')
SPEED = float(os.environ.get('SPEED', '0.9'))

ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
TENS = 'zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split()


def words_for(n):
    if n < 20:
        return ONES[n]
    if n < 100:
        return TENS[n // 10] + ('' if n % 10 == 0 else ' ' + ONES[n % 10])
    if n < 1000:
        return ONES[n // 100] + ' hundred' + ('' if n % 100 == 0 else ' ' + words_for(n % 100))
    if n < 10000 and n % 1000 == 0:
        return ONES[n // 1000] + ' thousand'
    return ' '.join(ONES[int(d)] for d in str(n))


SAME = {  # spellings the recogniser may pick for the same sound
    'ok': 'okay', 'colour': 'color', 'x': 'ex', 'xs': 'exes', "x's": 'exes', 'o': 'oh', "o's": 'ohs', 'os': 'ohs',
    'bazzle': 'basil', 'rawlee': 'rollie', 'nine times nine': 'ninetimesnine', 'reed': 'read', 'red': 'read', 'leed': 'lead',
    'percent': 'percent', 'lyve': 'live', 'yve': 'live', 'hurray': 'hooray', 'hmm': 'hmph', 'pdf': 'p d f', 'pdfs': 'p d fs',
}


def norm(text):
    t = text.lower().replace('’', "'")
    # How the recogniser writes what it heard: "4x4", "thelogicgrid.com", "#2".
    t = re.sub(r'(\d)\s*x\s*(\d)', r'\1 by \2', t)
    t = re.sub(r'\bthelogicgrid(\.com)?', lambda m: 'the logic grid' + (' dot com' if m.group(1) else ''), t)
    t = re.sub(r'#\s?(\d)', r'number \1', t)
    t = re.sub(r'(\d),(\d{3})', r'\1\2', t)
    t = re.sub(r'(\d+)(st|nd|rd|th)\b', r'\1', t)
    t = re.sub(r'\d+', lambda m: ' ' + words_for(int(m.group())) + ' ', t)
    t = t.replace('-', ' ')
    t = re.sub(r"[^a-z' ]+", ' ', t)
    out = []
    for w in t.split():
        w = w.strip("'")
        if not w:
            continue
        w = SAME.get(w, w)
        out.extend(w.split())
    return out


def kokoro():
    os.makedirs(KDIR, exist_ok=True)
    for f in ('kokoro-v1.0.onnx', 'voices-v1.0.bin'):
        p = os.path.join(KDIR, f)
        if not os.path.exists(p):
            urllib.request.urlretrieve(KURL + f, p + '.part')
            os.replace(p + '.part', p)
    from kokoro_onnx import Kokoro
    return Kokoro(os.path.join(KDIR, 'kokoro-v1.0.onnx'), os.path.join(KDIR, 'voices-v1.0.bin'))


def recogniser():
    d = os.path.join(ASR, 'sherpa-onnx-whisper-small.en')
    if not os.path.isdir(d):
        os.makedirs(ASR, exist_ok=True)
        tgz = os.path.join(ASR, 'model.tar.bz2')
        urllib.request.urlretrieve(ASR_URL, tgz)
        with tarfile.open(tgz) as t:
            t.extractall(ASR, filter='data')
        os.remove(tgz)
    import sherpa_onnx
    return sherpa_onnx.OfflineRecognizer.from_whisper(
        encoder=os.path.join(d, 'small.en-encoder.int8.onnx'), decoder=os.path.join(d, 'small.en-decoder.int8.onnx'),
        tokens=os.path.join(d, 'small.en-tokens.txt'), language='en', task='transcribe', num_threads=os.cpu_count() or 2)


def vtt_lines(path):
    out, cur = [], []
    for line in open(path, encoding='utf-8').read().split('\n'):
        if '-->' in line:
            cur = []
        elif line.strip() and not line.strip().isdigit() and line.strip() != 'WEBVTT':
            cur.append(line.strip())
        elif not line.strip() and cur:
            out.append(' '.join(cur)); cur = []
    if cur:
        out.append(' '.join(cur))
    return out


def promo_lines():
    sys.path.insert(0, os.path.join(ROOT, 'media', 'promo', 'tools'))
    import build as promo  # noqa
    seen, out = set(), []
    for name in ('WIDE', 'TALL', 'TIP_GRID', 'TIP_CLUES', 'TIP_HINTS'):
        for sc in getattr(promo, name, []):
            for ln in sc.get('lines', []):
                cap = ln[0] if isinstance(ln, list) else ln
                if cap not in seen:
                    seen.add(cap); out.append((f'promo:{name}', cap))
    return out


def main():
    args = sys.argv[1:]
    items = []
    if '--promo' in args:
        items += promo_lines()
    if '--scenes' in args:
        p = args[args.index('--scenes') + 1]
        for sc in json.load(open(p))['scenes']:
            for s in sc['sentences']:
                items.append((p, s[0] if isinstance(s, list) else s))
        args = [a for a in args if a != p]
    for a in args:
        if a.endswith('.vtt'):
            items += [(os.path.relpath(a, ROOT), c) for c in vtt_lines(a)]
    seen, uniq = set(), []
    for src, t in items:
        if t not in seen:
            seen.add(t); uniq.append((src, t))
    tts, asr = kokoro(), recogniser()
    report, flagged = [], 0
    for i, (src, text) in enumerate(uniq, 1):
        samples, sr = tts.create(phonemes(tts, text), voice=VOICE, speed=SPEED, is_phonemes=True, sentence_pause=0.42, clause_pause=0.2)
        a = np.asarray(samples, np.float32)
        st = asr.create_stream()
        st.accept_waveform(sr, a)
        asr.decode_stream(st)
        heard = st.result.text.strip()
        want, got = norm(spoken(text)), norm(heard)
        want = [w for w in want]
        sm = difflib.SequenceMatcher(None, want, got)
        diffs = [(' '.join(want[i1:i2]), ' '.join(got[j1:j2])) for op, i1, i2, j1, j2 in sm.get_opcodes() if op != 'equal']
        secs = len(a) / sr
        wpm = len(norm(text)) / secs * 60 if secs else 0
        bad = bool(diffs) or (len(want) >= 6 and not 120 <= wpm <= 190)
        flagged += bad
        report.append({'source': src, 'text': text, 'spoken': spoken(text), 'heard': heard, 'diffs': diffs, 'wpm': round(wpm), 'flag': bad})
        if bad:
            print(f'[{i}/{len(uniq)}] {src}\n   wrote: {text}\n   heard: {heard}\n   diff:  {diffs}  {round(wpm)} wpm', flush=True)
    json.dump(report, open(os.path.join(HERE, 'say-check.json'), 'w'), indent=1)
    rates = [r['wpm'] for r in report if len(norm(r['text'])) >= 6]
    print(f'{len(uniq)} lines, {flagged} to look at; median pace {int(np.median(rates)) if rates else 0} words a minute')


if __name__ == '__main__':
    main()
