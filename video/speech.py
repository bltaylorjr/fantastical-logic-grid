"""What the narrator says, for every video: the how-to-play and Educators videos
(video/build.py), the game videos (video/games.cjs + build.py) and the promo
and tip videos (media/promo/tools/build.py).

One place for the spoken forms, so a word fixed for one video is fixed in all
of them. Captions always keep the real words; only the voice hears these.

  spoken(text)      the sentence as the narrator should say it (words)
  phonemes(tts, t)  Kokoro's sounds for it, with the sound fixes applied

The rules follow the game's own speechText() in web/js/ai.js and the sound
fixes in web/js/kokoro-words.js, so the videos say things the way the game does.
Check a change with video/say-check.py (every line of every video, voiced and
heard back by a speech recogniser).
"""
import re

ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
TENS = {2: 'twenty', 3: 'thirty', 4: 'forty', 5: 'fifty'}


def clock_words(m):
    """'9:45 PM' -> 'nine forty-five PM', '10:00 PM' -> 'ten PM', '7:05' -> 'seven oh five'."""
    h, mm, ap = int(m.group(1)), int(m.group(2)), m.group(3)
    words = ONES[h] if h < 20 else f'twenty-{ONES[h - 20]}'.replace('-zero', '')
    if mm == 0:
        words += '' if ap else ' hundred' if h > 12 or m.group(1).startswith('0') else " o'clock"
    elif mm < 10:
        words += f' oh {ONES[mm]}'
    elif mm < 20:
        words += f' {ONES[mm]}'
    else:
        words += f' {TENS[mm // 10]}' + (f'-{ONES[mm % 10]}' if mm % 10 else '')
    return words + (f' {ap[0].upper()}M' if ap else '')


CLOCK = re.compile(r'\b([01]?\d|2[0-3]):([0-5]\d)(?:\s*([AaPp])(?:\.[Mm](?:\.(?!\s+[A-Z]|\s*$))?|[Mm]\b))?')


def say_aloud(text):
    """Clock times as words: Kokoro reads '10:00 PM' as 'ten zero zero PM'."""
    return CLOCK.sub(clock_words, text)


# Words the voice gets wrong as written, said the way a person would say them.
# Order matters: earlier rules see the text first.
SAY = [
    # Web addresses: a dot inside one made the voice stop as if a sentence ended.
    (r'\bthelogicgrid\.com\b', 'the logic grid dot com'),
    (r'\bsupport@thelogicgrid\.com\b', 'support at the logic grid dot com'),
    (r'\bNINETIMESNINE\b', 'Nine Times Nine'),
    # Grid sizes and sums: "4×4" is "4 by 4"; a cage's "3×" is "3 times",
    # "12+" is "12 plus", "2−" is "2 minus", "2÷" is "2 divided".
    (r'(\d)\s*[×x]\s*(\d)', r'\1 by \2'),
    (r'(\d)×', r'\1 times'),
    (r'(\d)\+', r'\1 plus'),
    (r'(\d)[−\-](?=[\s,.:;)"”]|$)', r'\1 minus'),
    (r'(\d)÷', r'\1 divided'),
    # A sign on its own ("+ adds the numbers up"): its name.
    (r'(^|\s)\+(?=\s)', r'\1plus'),
    (r'(^|\s)[−](?=\s)', r'\1minus'),
    (r'(^|\s)×(?=\s)', r'\1times'),
    (r'(^|\s)÷(?=\s)', r'\1divided by'),
    (r'(\w) < (\w)', r'\1 is less than \2'),
    (r'(\w) > (\w)', r'\1 is more than \2'),
    (r'\s*×\s*', ' by '),
    # Picture Grid's "Row 2 (3 1) has 10 cells": the numbers in brackets are
    # the row's clue.
    (r'\b(Row|Column|row|column) (\d+) \((\d+(?: \d+)*)\)', r'\1 \2, clue \3,'),
    # "the 0s", "1s and 3s": said as words ("zeros", "ones and threes").
    (r'\b([0-9])s\b', lambda m: ['zeros', 'ones', 'twos', 'threes', 'fours', 'fives', 'sixes', 'sevens', 'eights', 'nines'][int(m.group(1))]),
    # Number ranges and percents: "1-9" is "1 to 9", "50%" is "50 percent".
    (r'(\d)\s*[–-]\s*(\d)', r'\1 to \2'),
    (r'(\d)\s*%', r'\1 percent'),
    (r'#\s?(\d)', r'number \1'),
    (r'\s*&\s*', ' and '),
    # Titles before names.
    (r'\bMr\.\s', 'Mister '),
    (r'\bMrs\.\s', 'Missus '),
    (r'\bMs\.\s', 'Miz '),
    (r'\bDr\.\s(?=[A-Z])', 'Doctor '),
    (r'\bSt\.\s(?=[A-Z])', 'Saint '),
    (r'\be\.g\.,?', 'for example,'),
    (r'\bi\.e\.,?', 'that is,'),
    (r'\betc\.', 'and so on.'),
    # X and O on the grid: the letters, said as letters.
    (r"\bX's and O's\b", 'exes and ohs'),
    (r"\bX's\b", 'exes'),
    (r"\bO's\b", 'ohs'),
    (r'\ban X\b', 'an ex'),
    (r'\ban O\b', 'an oh'),
    (r'\bX\b(?=[\s,.]|$)', 'ex'),
    (r'\bO\b(?=[\s,.]|$)', 'oh'),
    # PDF, PIN and other letters said one by one.
    (r'\bPDFs\b', 'P D Fs'),
    (r'\bPDF\b', 'P D F'),
    (r'\bCSV\b', 'C S V'),
    # Names (player reports, the same as the game): Basil the person is
    # "BAZ-il", the herb "BAY-zil"; Rollie rhymes with Raleigh.
    (r'(?<!\bthe )(?<!\bThe )(?<!\bfresh )(?<!\bsome )\bBasil\b', 'Bazzle'),
    (r'\bRollie\b', 'Rawlee'),
    (r'\bBea\b', 'Bee'),
    (r'\bLevon\b', 'Lee-vohn'),
    (r'\bHmph\b', 'Hmm'),
    (r'\bHooray\b', 'Hurray'),
    # "read": "reed" (players read, read-only), except after is, was, been,
    # being, has or had, where it is "red" (the clue being read), or when a
    # scale, sign or clock "read" a value.
    (r'\b([Rr])ead([- ])only\b', lambda m: f'{m.group(1)}eed{m.group(2)}only'),
    (r'\b(is|are|was|were|be|been|being|has|have|had|just|clues|clue|story|stories) read\b', lambda m: f'{m.group(1)} red'),
    (r'\b(scales?|signs?|clocks?|labels?|tags?|cards?|notes?|screens?|displays?) read\b', lambda m: f'{m.group(1)} red'),
    (r'\b([Rr])ead(s|ing)?\b', lambda m: f'{m.group(1)}eed{m.group(2) or ""}'),
    # "lead to" is "leed to" (clues that lead to this answer).
    (r'\b([Ll])ead(s)? to\b', lambda m: f'{m.group(1)}eed{m.group(2) or ""} to'),
    # "live" in "live scoreboard" / "goes live" rhymes with "five".
    (r'\b([Ll])ive (scoreboard|race|races|results|updates)\b', lambda m: f'{m.group(1)}yve {m.group(2)}'),
    (r'\b(goes|go|went|is|are) live\b', lambda m: f'{m.group(1)} lyve'),
    # A plural possessive ("the players' times") loses its apostrophe: the
    # voice took it for a closing quote and stopped.
    (r"(\ws)['’](?=\s+\w)", r'\1'),
    # An ellipsis is not read out; brackets become a breath.
    (r'…|\.{3}', ''),
    (r'\(([^)]*)\)', r', \1,'),
    # A breath where the sentence turns: at colons, semicolons and dashes.
    (r'\s*[:;]\s+', ', '),
    (r'\s+[–—]\s+', ', '),
    (r'\s*—\s*', ', '),
    (r'\s+([,.!?])', r'\1'),
    (r',\s*([.,!?])', r'\1'),
    (r'\s{2,}', ' '),
]

# Same sound fixes as web/js/kokoro-words.js: eSpeak gives "story" and
# "categories" a long, heavy "or" that Kokoro wasn't trained on.
PHONEME_FIXES = [
    (r'kˈæɾɪɡɚɹ', 'kˈæɾəɡˌɔɹ'),
    (r'[oɔ]ːɹ', 'ɔɹ'),
    (r'ɚɹ', 'əɹ'),
]

# Kokoro learned American English from misaki's sounds, not eSpeak's: one
# letter for each two-part vowel ("A" for the "ay" in "page"), no long marks,
# "ɜɹ" for the "er" in "confirm" (eSpeak drops the r) and a plain t in
# "button". Writing eSpeak's sounds the way misaki does gives clearer,
# steadier words.
MISAKI = [
    ('ʔn', 'tᵊn'), ('ʔ', 't'),
    ('eɪ', 'A'), ('aɪ', 'I'), ('aʊ', 'W'), ('ɔɪ', 'Y'), ('oʊ', 'O'),
    ('dʒ', 'ʤ'), ('tʃ', 'ʧ'),
    ('ɐ', 'ə'), ('ɚ', 'əɹ'),
    ('ɜːɹ', 'ɜɹ'), ('ɜː', 'ɜɹ'), ('ɪə', 'iə'), ('ː', ''),
]

# Whole words whose sounds eSpeak gets wrong even when spelled right, as
# Kokoro (misaki) sounds. Matched on eSpeak's sounds for the word.
WORD_SOUNDS = [
    # "Generate": eSpeak doubles the r ("JEN-er-r-ate").
    (r'dʒˈɛnɚɹeɪt', 'ʤˈɛnəɹAt'),
]


# Whole words, after the misaki rewrite, given the sounds Kokoro knows best
# (found with say-check.py): "email" needs its second stress or it comes out
# like "emo", and "accept" starts with the "a" of "cat", not "except".
AFTER = [
    ('ˈimAl', 'ˈimˌAl'),
    ('əksˈɛpt', 'æksˈɛpt'),
]


def respell(text):
    for a, b in SAY:
        text = re.sub(a, b, text)
    return text.strip()


def spoken(text):
    """The words the narrator says for a caption."""
    return respell(say_aloud(text))


def fix_phonemes(p):
    for a, b in WORD_SOUNDS:
        p = re.sub(a, b, p)
    for a, b in PHONEME_FIXES:
        p = re.sub(a, b, p)
    for a, b in MISAKI:
        p = p.replace(a, b)
    for a, b in AFTER:
        p = p.replace(a, b)
    return p.replace('ɹɹ', 'ɹ')


def phonemes(tts, text):
    return fix_phonemes(tts.tokenizer.phonemize(spoken(text), 'en-us'))
