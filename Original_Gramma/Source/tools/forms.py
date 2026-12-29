"""Read Gramma's original fixed-field morphology files, without legacy fonts.

The .grd spellings use a font keyboard layout distinct from vocabulary Beta
Code. Index files group *some* homographs, with stale links in both indexes.
Build answers from the actual forms instead. Distinct analyses of the same
surface spelling must stay separate, and distinct spellings of one analysis
are all valid when declining/conjugating.
"""

from collections import defaultdict
from pathlib import Path
import unicodedata


_LETTERS = dict(zip('abgdezhqiklmnxoprstufcyw"', 'αβγδεζηθικλμνξοπρστυφχψως'))
_MARKS = {
    'j': '\u0313', 'J': '\u0314', 'v': '\u0301', ';': '\u0300',
    "'": '\u0342', '/': '\u0345', '[': '\u0313\u0301', '{': '\u0314\u0301',
    '\\': '\u0313\u0342', '|': '\u0314\u0342', '?': '\u0308\u0301',
}
_TABLE = {**_LETTERS, **_MARKS, ' ': ' ', '-': '-'}


def _greek(raw):
    # NFC also puts iota subscript after breathing/accent regardless of
    # which order the two glyphs occurred in the file (e.g. w/' and w'/).
    return unicodedata.normalize('NFC', ''.join(_TABLE[c] for c in raw))


_NUMBER = {'1': 'Singular', '2': 'Dual', '3': 'Plural'}
_GENDER = {'1': 'Masculine', '2': 'Feminine', '3': 'Neuter', '4': 'Masculine or Feminine'}
_CASE = {'1': 'Nominative', '2': 'Genitive', '3': 'Dative', '4': 'Accusative', '5': 'Vocative'}
_GROUP = {'1': 'Noun', '2': 'Pronoun', '3': 'Adjective or Participle'}
_VOICE = {'1': 'Active', '2': 'Middle', '3': 'Passive'}
_TENSE = {
    '1': 'Present', '2': 'Future', '3': 'Imperfect', '4': 'First Aorist',
    '5': 'Second Aorist', '6': 'First Perfect', '7': 'Second Perfect',
    '8': 'First Pluperfect', '9': 'Second Pluperfect', '0': 'Future Perfect',
}
_MOOD = {
    '1': 'Indicative', '2': 'Imperative', '3': 'Subjunctive',
    '4': 'Optative', '5': 'Infinitive', '6': 'Participle',
}
_PERSON = {'1': 'First', '2': 'Second', '3': 'Third'}


def _read(path):
    header, *lines = path.read_text(encoding='ascii').splitlines()
    return int(header), lines


def _records(path, width):
    header, lines = _read(path)
    table = dict(line.split(',', 1) for line in lines)
    if len(table) != len(lines) or any(len(k) != width or not k.isdigit() for k in table):
        raise ValueError(f'Invalid or duplicate codes in {path}')
    return header, table


def _nouns(directory):
    count, names = _read(directory / 'NounList.grd')
    lemmas = {line[:2]: line.split(' ', 2)[2] for line in names}
    total, source = _records(directory / 'Nouns.grd', 6)
    if count != len(lemmas) or total != len(source):
        raise ValueError('Incomplete noun data')

    # Use the actual nominatives to avoid two typos in the list of names.
    lemmas['22'] = ' '.join(source['2231' + gender + '1'] for gender in '123')
    lemmas['55'] = source['551121']
    # Two corrupt neuter accusatives have intact nominatives in this file.
    source['383431'] = source['383131']
    source['573433'] = source['573133']
    # Dative plural οὖσιν lost a upsilon in just the masculine row.
    source['593313'] = source['593333']

    rows = []
    for key, raw in source.items():
        word = key[:2]
        group, case, gender_code, number = key[2:]
        gender = _GENDER[gender_code]
        # Earlier paradigms use slot 1 for the sole common ending as well
        # as for the masculine ending in words with three terminations.
        if word in {'11', '13', '47'}:
            gender = 'Any Gender'
        elif word in {'02', '48', '51', '54'} and gender_code == '1':
            gender = _GENDER['4']
        # Only τις uses spaces to separate alternative answers. The other
        # spaces (e.g. ἡμῶν αὐτῶν) are part of a single answer.
        answers = raw.split() if word == '52' else [raw]
        rows.append(dict(
            id=key, lemma=_greek(lemmas[word]), form=_greek(answers[0]),
            alternatives=[_greek(x) for x in answers[1:]], group=_GROUP[group],
            case=_CASE[case], gender=gender, number=_NUMBER[number],
        ))
    return rows


# In these short runs the original record numbers lag by one person.
# Keep original IDs for provenance, but use the person indicated by the
# endings and the parallel paradigms (e.g. 01212 and 01312).
_SHIFTED = {
    '0116413', '0116423', '0131212', '0131222', '0131213', '0131223',
    '0317213', '0317223', '0815312', '0815322', '0815313', '0815323',
}

# Localized transcription repairs, kept here rather than editing the data
# files. Use the corresponding stems, endings and auxiliaries elsewhere in
# the same paradigms. This is not a general spelling replacement rule.
_REPAIRS = {
    '01164223': 'lelukovte ei\\ton',  # another cell appended after 5 spaces
    '03173311': 'leloipw;" h/\\',
    '03174211': 'leloipw;" ei[h"',
    '03174311': 'leloipw;" ei[h',
    '03174321': 'leloipovte eijhvthn',
    '03224331': 'leivyointo',
    '03273111': 'leleimmevno" w\\',
    '03321211': 'leifqhvsh/',
    '03373111': 'leleimmevno" w\\',
    '04131221': 'ejfaivneton',
    '04131321': 'ejfainevthn',
    '04172211': 'pefhnw;" i[sqi',
    '04172311': 'pefhnw;" e[stw',
    '04262211': 'pefasmevno" i[sqi',
    '04362211': 'pefasmevno" i[sqi',
    '04262321': 'pefavnqwn',
    '04362321': 'pefavnqwn',
    '04352331': 'fanevntwn',
    '05163331': 'pefilhkovte" w\\si',
    '05164222': 'pefilhkovte ei\\ton',
    '05221111': 'filhvsomai',
    '05221221': 'filhvsesqon',
    '05221321': 'filhvsesqon',
    '05243111': 'filhvswmai',
    '05243221': 'filhvshsqon',
    '05243321': 'filhvshsqon',
    '05281221': 'ejpefivlhsqon',
    '05343331': "filhqw'si",
    '05344132': 'filhqeivhmen',
    '05346211': "filhqei'sa",
    '05381221': 'ejpefivlhsqon',
    '06321212': 'timhqhvsei',
    '06321131': 'timhqhsovmeqa',
    '06344131': "timhqei'men",
    '07231221': "ejdhlou'sqon",
    '07331221': "ejdhlou'sqon",
    '08163131': 'dedwkovte" w\\men',
    '08163231': 'dedwkovte" h\\te',
    '08163331': 'dedwkovte" w\\si',
    '08221311': 'dwvsetai',
    '08221221': 'dwvsesqon',
    '08221321': 'dwvsesqon',
    '08251131': 'ejdovmeqa',
    '08331331': 'ejdivdonto',
    '09114211': 'tiqeivh"',
    '10214211': "iJstai'o",
    '10314211': "iJstai'o",
    '12144312': 'fhvseie',
    '13205001': 'dedeivxesqai',
    '13305001': 'dedeivxesqai',
    '13231131': 'ejdeiknuvmeqa',
    '13331131': 'ejdeiknuvmeqa',
    '13231331': 'ejdeivknunto',
    '13331331': 'ejdeivknunto',
    '13344131': "deicqei'men",
    '13261331': 'dedeigmevnoi eijsiv',
    '13361331': 'dedeigmevnoi eijsiv',
    '14341111': 'ei{qhn',
    '15206311': 'dedunhsovmenon',
    '16226211': 'bhsomevnh',
    '18152331': 'gnwvntwn',
    '18261331': 'ejgnwsmevnoi eijsiv',
    '18361331': 'ejgnwsmevnoi eijsiv',
    '18324211': 'gnwqhvsoio',
}


def _verbs(directory):
    count, source = _records(directory / 'Verbs.grd', 8)
    # The heading counts lemmas, not rows. One deponent begins in the middle.
    lemmas = {key[:2]: _greek(raw) for key, raw in source.items()
              if key[2:] == '111111' or key == '15211111'}
    if len(lemmas) != count:
        raise ValueError('Incomplete verb data')

    rows = []
    variants = defaultdict(list)
    for key, raw in source.items():
        if (key, raw) == ('17222111', '3'):
            continue  # stray numeral, no Greek answer
        voice, tense, mood, person, number, _variant = key[2:]
        if key[:-1] in _SHIFTED:
            person = str(int(person) + 1)
        raw = ' '.join(_REPAIRS.get(key, raw).split())
        if key[:2] == '09' and key[3:5] == '63':
            raw = raw.replace(" h/'", " h/\\")  # same auxiliary as 02113
        if key[:2] == '18' and raw.startswith('egnw'):
            raw = 'ej' + raw[1:]
        if key.startswith('12142') and raw.startswith('lu'):
            # The plural and dual cells were copied from λύω.
            raw = 'fh' + source['01' + key[2:]][2:]

        # Optional movable nu is valid both ways, not a literal parenthesis.
        form = _greek(raw.removesuffix('(n)'))
        variants[key[:-1]].append(form)
        if raw.endswith('(n)'):
            variants[key[:-1]].append(form + 'ν')
        row = dict(id=key, lemma=lemmas[key[:2]], form=form,
                   voice=_VOICE[voice], tense=_TENSE[tense], mood=_MOOD[mood])
        if mood != '5':
            row['number'] = _NUMBER[number]
            if mood == '6':
                row['gender'] = _GENDER[person]
            else:
                row['person'] = _PERSON[person]
        rows.append(row)

    for row in rows:
        family = variants[row['id'][:-1]]
        row['alternatives'] = [s for s in dict.fromkeys(family) if s != row['form']]
    return rows


def load_forms(data_directory: Path):
    directory = Path(data_directory)
    return {'nouns': _nouns(directory), 'verbs': _verbs(directory)}
