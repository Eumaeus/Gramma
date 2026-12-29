"""Run with python3 Source/tests/conversion.py. Requires Node.js on PATH."""

import json
from pathlib import Path
import subprocess
import sys
import unittest

SOURCE = Path(__file__).resolve().parents[1]
sys.dont_write_bytecode = True
sys.path.insert(0, str(SOURCE / "tools"))
from forms import load_forms
from vocab import load_vocab


KEYBOARD_TEST = r"""
const assert = require('node:assert/strict');
global.window = {};
require('./ui/greek.js');
const { toBeta, toGreek, matches, plain } = window.Greek;
assert.equal(toGreek('*)/anqrwpos'), 'Ἄνθρωπος');
assert.equal(toGreek('[s]mikro/s'), '(σ)μικρός');
assert.equal(toBeta('ἀγρῷ'), 'a)grw=|');
assert.equal(plain('Λόγος'), 'λογοσ');
assert(matches('agros', 'ἀγρός', false));
assert(!matches('agros', 'ἀγρός', true));
assert(matches('a)gros', 'ἀγρός', 'breathings'));
assert(!matches('a(gros', 'ἀγρός', 'breathings'));
assert(!matches('a)grw=', 'ἀγρῷ', true));
assert(!matches('agrw', 'ἀγρῷ', false));
assert(matches('agrw|', 'ἀγρῷ', false));
assert(matches('e)sti/n', 'ἐστί(ν)', true));
assert(matches('e)sti/', 'ἐστί(ν)', true));
assert(!matches('agro', 'ἀγρόν', false));
assert(!matches('', 'λύω', false));

for (const word of JSON.parse(require('node:fs').readFileSync(0, 'utf8'))) {
    const beta = toBeta(word);
    assert.match(beta, /^[ -~]+$/, word);
    assert.equal(toGreek(beta), word);
    assert(matches(beta, word, true), beta);
    assert(matches(word.normalize('NFD'), word, true), word);
    assert(matches(word.normalize('NFD').replace(/[\u0300\u0301\u0342\u0313\u0314]/g,''), word, false), word);
}
"""


class ConversionTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.books = {b["id"]: b["entries"] for b in load_vocab(SOURCE / "Data")}
        cls.forms = load_forms(SOURCE / "Data")

    def test_books(self):
        self.assertEqual({key: len(rows) for key, rows in self.books.items()}, {
            "alpha": 987, "athenaze": 1195, "athenaze2": 1174,
            "chase": 583, "hansen": 970, "reading": 1295,
        })
        meta = next(e for e in self.books["athenaze"] if e["beta"] == "meta/")
        self.assertEqual((meta["chapter"], meta["greek"]), (6, "μετά"))
        self.assertEqual(meta["meanings"], ["with", "after"])
        self.assertEqual(meta["grammar"], ["Genitive", "Accusative"])

    def test_morphology(self):
        for kind, count, lemmas in [("nouns", 1408, 59), ("verbs", 6550, 18)]:
            rows = self.forms[kind]
            self.assertEqual(len(rows), count)
            self.assertEqual(len({row["id"] for row in rows}), count)
            self.assertEqual(len({row["lemma"] for row in rows}), lemmas)
        nouns = {row["id"]: row for row in self.forms["nouns"]}
        verbs = {row["id"]: row for row in self.forms["verbs"]}
        self.assertEqual((nouns["011311"]["case"], nouns["011311"]["form"]), ("Dative", "ἀγρῷ"))
        self.assertIn("τοῦ", nouns["522241"]["alternatives"])
        self.assertEqual(verbs["01115001"]["form"], "λύειν")
        self.assertNotIn("person", verbs["01115001"])
        self.assertIn("ᾔδειν", verbs["17131311"]["alternatives"])

    def test_keyboard(self):
        words = [entry["greek"] for book in self.books.values() for entry in book]
        for rows in self.forms.values():
            for row in rows:
                words.extend([row["lemma"], row["form"], *row["alternatives"]])
        subprocess.run(["node", "-e", KEYBOARD_TEST], cwd=SOURCE,
                       input=json.dumps(words), text=True, check=True)


if __name__ == "__main__":
    unittest.main(verbosity=2)
