"""Read the original Gramma vocabulary books without the Athenian font.

Files contain a record count, then eight fields per word, seven per English
sense and a "-" terminator. Classic Mac CRs are handled by splitlines().
The numerical links in these fields refer to other records, not definitions.
"""

import re
import unicodedata
from pathlib import Path


BOOKS = (
    ("alpha", "Alpha to Omega", "alpha_to_omega.grv"),
    ("athenaze", "Athenaze", "Athenaze.grv"),
    ("athenaze2", "Athenaze 2", "Athenaze2.grv"),
    ("chase", "Chase & Phillips", "Chase&Philips.grv"),
    ("hansen", "Hansen & Quinn", "Hansen&Quinn.grv"),
    ("reading", "Reading Greek", "ReadingGreek.grv"),
)

GRAMMAR = {
    "None": "", "Acc": "Accusative", "Dat": "Dative", "Gen": "Genitive",
    "Plu": "Plural", "Inf": "Infinitive", "Part": "Participle",
    "Ind": "Indicative", "Opt": "Optative", "Sub": "Subjunctive",
}

LETTERS = dict(zip("abgdezhqiklmncoprstufxyw", "αβγδεζηθικλμνξοπρστυφχψω"))
MARKS = {
    ")": "\u0313", "(": "\u0314", "+": "\u0308", "/": "\u0301",
    "\\": "\u0300", "=": "\u0342", "|": "\u0345",
}
PUNCTUATION = {"[": "(", "]": ")", ",": ",", ".": ".", "'": "'", " ": " "}
TOKEN = re.compile(r"(?:\*([()/=|+\\]*))?([a-z])([()/=|+\\]*)")

# Restrict fixes to the individual affected source strings. Keep the verbatim
# source in each 'beta' field, including odd spacing and original typos.
REPAIRS = {
    "h) e)lpi/s e)lpi/dos": "h( e)lpi/s e)lpi/dos",
    "o) despo/ths": "o( despo/ths",
    "e)pib ouleu/w": "e)pibouleu/w",
    # Zero in place of omicron, and Latin v in place of nu.
    "a)no/ht0s on": "a)no/htos on",
    "e)sqi/w e)/fagov": "e)sqi/w e)/fagon",
    r"to\ shmei=ov tou= shmei/ou": r"to\ shmei=on tou= shmei/ou",
    # Accents attached to consonants, doubled, or in the wrong order.
    r"ta\ sten/a stenw=n": r"ta\ stena/ stenw=n",
    "o( daim/wn dai/monos": "o( dai/mwn dai/monos",
    "fain/w": "fai/nw",
    "a(martan/w [a(mart]": "a(marta/nw [a(mart]",
    "h))rw/thmai": "h)rw/thmai",
    r"h/)\lasa": "h)/lasa",
    "o(/pws mh//": "o(/pws mh/",
    "h( di/kh di/kh=s": "h( di/kh di/khs",
    "dei/knu=mi": "dei/knumi",
    # Initial diacritics belong between the capital marker and the letter.
    "h( )*epi/dauros tou= )*epidau/rou": "h( *)epi/dauros tou= *)epidau/rou",
    "o( (/*ellhn tou= (/*ellhnos": "o( *(/ellhn tou= *(/ellhnos",
    "o( )/*olumpos tou= )*olu/mpou": "o( *)/olumpos tou= *)olu/mpou",
    "h( s*ellas [*(ellad]": "h( *(ella/s [*(ellad]",
    "o( s*ellhn": "o( *(/ellhn",
    # Athenaze ch. 14 pairs the gloss for a Greek with the forms of Greece.
    # The matching record in Athenaze 2 supplies the intended forms.
    "o( *(/ella/s *(ella/dos": "o( *(/ellhn *(/ellhnos",
}


def to_greek(beta: str) -> str:
    """Convert a Gramma vocabulary spelling from Beta Code to NFC Greek."""
    code = " ".join(REPAIRS.get(beta, beta).lower().split())
    output = []
    i = 0
    while i < len(code):
        if code[i] in PUNCTUATION:
            output.append(PUNCTUATION[code[i]])
            i += 1
            continue
        token = TOKEN.match(code, i)
        if token is None or token[2] not in LETTERS:
            raise ValueError(f"Unrecognized Beta Code at offset {i} in {beta!r}")
        before, letter, after = token.groups()
        i = token.end()
        base = LETTERS[letter]
        if before is not None:
            base = base.upper()
        elif letter == "s" and code[i:].lstrip("]")[:1] not in LETTERS:
            base = "ς"
        marks = (before or "") + after
        if marks and letter not in "aehiouwr":
            raise ValueError(f"Invalid diacritics on {letter} in {beta!r}")
        output.append(base + "".join(MARKS[mark] for mark in marks))
    return unicodedata.normalize("NFC", "".join(output))


def _read_entries(path: Path) -> list:
    fields = path.read_text(encoding="ascii").splitlines()
    entries = []
    pos = 1
    for index in range(int(fields[0])):
        try:
            chapter, beta, _, _, _, flag, form, count = fields[pos:pos + 8]
            pos += 8
            if flag != "0" or form != "None":
                raise ValueError("Unexpected word-level qualifier")
            entry = {"chapter": int(chapter), "greek": to_greek(beta), "beta": beta}
            senses = []
            for _ in range(int(count)):
                text, _, _, _, _, flag, form = fields[pos:pos + 7]
                pos += 7
                sense = (" ".join(text.split()), GRAMMAR[form])
                if not sense[0] or flag != ("1" if sense[1] else "0"):
                    raise ValueError(f"Invalid English sense {sense!r}")
                # Keep a repeated gloss if it takes a different case or mood.
                if sense not in senses:
                    senses.append(sense)
            if fields[pos] != "-":
                raise ValueError("Missing word terminator")
            pos += 1
            if not senses:
                if (path.name, chapter, beta) != ("Athenaze2.grv", "13", "be/baios a on"):
                    raise ValueError("No English meanings")
                senses.append(("secure", ""))
                entry["note"] = ("The original entry has no English translation. "
                                 "“Secure” comes from Reading Greek, chapter 2.")
            entry["meanings"] = [text for text, _ in senses]
            if any(form for _, form in senses):
                entry["grammar"] = [form for _, form in senses]
            entries.append(entry)
        except (IndexError, KeyError, ValueError) as error:
            raise ValueError(f"{path.name}, record {index + 1}: {error}") from error
    if pos != len(fields):
        raise ValueError(f"{path.name}: unexpected fields after last record")
    return entries


def load_vocab(data_directory: Path) -> list:
    """Return the six books with stable IDs, in-book order and chapter numbers."""
    return [
        {"id": key, "title": title, "entries": _read_entries(data_directory / filename)}
        for key, title, filename in BOOKS
    ]
