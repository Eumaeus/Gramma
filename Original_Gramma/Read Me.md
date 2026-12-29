# Gramma for Mac

Double-click **Gramma.app** to study offline on this Intel Mac. The app contains all the study data. You can move it without the Source folder, old fonts or the external drive.

## First drill

1. Choose a textbook and chapter range in **Vocabulary**. **Preview study list** shows both translations and the keystrokes for each Greek entry.
2. Choose **Start drill**. Type an English answer and press Return to check it. Press Return again to continue.
3. To practise Greek, choose **English → Greek**. Press **⌘K** for a keyboard guide. For example, `lu/w` displays λύω and `a)/nqrwpos` displays ἄνθρωπος. The default setting accepts answers without accents or breathings. Include iota subscripts with `|` and diaereses with `+`.
4. Under **Verbs** or **Nouns**, click the Greek word selection to choose which forms to practise. **Parse** asks you to identify a form. **Conjugate** or **Decline** asks you to produce it. Use **Drill options** for stricter spelling, all possible readings or all English meanings.

The **Emil** profile starts with a ten-question Athenaze drill and a fresh score history. The profile menu also offers **Greg**, with the readable selections from the old preference files, including Alpha to Omega, chapters 3–5, and 100 questions. No old score files were supplied. The app saves each learner's preferences, answered questions and progress locally on this Mac under the preferences domain `local.gramma.study`. It keeps the most recent 500 drill summaries.

## About this edition

The original PowerPC executable is incompatible with this Mac. This is a local rebuild of the study tools. It uses the supplied separate Data files, which contain later corrections and Athenaze 2. Gramma's original electronic texts and icon remain the work of their original creators. Original Gramma © 2000 Christopher W. Blackwell.

The study list contains 6,204 vocabulary entries, 1,408 nominal forms and 6,550 verb records, including variant spellings. The conversion corrects some damaged characters and identifiable transcription errors. One Athenaze 2 entry for βέβαιος had no English gloss, so its note identifies the matching Reading Greek entry used to supply “secure.” One verb record contained only the numeral 3 and was excluded. The source files are preserved unchanged. The conversion has been tested, but individual textbook answers may still contain errors.

Scoring is new. Missed words get more practice and you can repeat missed questions. The app checks English against the supplied translations and may mark other valid synonyms for review. Its scoring does not reproduce the old program’s sound-alike weighting or read legacy score files.

## Rebuilding and tests

The finished app needs no developer tools. To rebuild on this Mac, use Python 3.9 or later with the Apple command line tools. Run these commands from the project folder.

```sh
python3 -B Source/tools/build.py
python3 -B Source/tests/conversion.py
python3 -B Source/tools/build.py --test
tmp/GrammaTest.app/Contents/MacOS/Gramma
tmp/GrammaTest.app/Contents/MacOS/Gramma --restore-test
```

The conversion test also requires Node.js. The WebKit tests use a separate preferences domain. The app is ad hoc signed for local use on the Intel Mac running macOS 15.8.3 where it was built.
