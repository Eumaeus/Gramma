// Gramma's Beta Code keyboard. Unicode is the display and comparison format.
(() => {
  "use strict";

  const beta = "abgdezhqiklmncoprstufxyw";
  const greek = "αβγδεζηθικλμνξοπρστυφχψω";
  const marks = {
    ")": "\u0313", "(": "\u0314", "+": "\u0308", "/": "\u0301",
    "\\": "\u0300", "=": "\u0342", "|": "\u0345"
  };
  const punctuation = { "[": "(", "]": ")", "_": "—", ":": "·" };
  const invert = table => Object.fromEntries(Object.entries(table).map(([k, v]) => [v, k]));
  const betaMark = invert(marks);
  const betaPunct = invert(punctuation);
  const markOrder = Object.keys(marks);

  // A breathing or diaeresis precedes the accent, the subscript follows it.
  // Combining marks with equal canonical class do not sort themselves in NFC.
  function ordered(keys) {
    return Array.from(keys).sort((a, b) => markOrder.indexOf(a) - markOrder.indexOf(b));
  }

  function toGreek(value) {
    const input = String(value ?? "");
    if (!/[a-z]/i.test(input) && /[\u0370-\u03ff\u1f00-\u1fff]/.test(input)) {
      return input.normalize("NFC");
    }
    // Parentheses around an optional letter can also be typed literally.
    const source = input.replace(/\(([ns])\)/gi, "[$1]");
    const result = source.replace(
      /(?:\*([()+/\\=|\u0300-\u036f]*))?([a-ik-uw-z])([()+/\\=|\u0300-\u036f]*)|[[\]_:]/gi,
      (token, before, key, after) => {
        if (!key) return punctuation[token];
        const letter = greek[beta.indexOf(key.toLowerCase())];
        const upper = before !== undefined;
        const accents = ordered((before || "") + after).map(m => marks[m] || m).join("");
        return (upper ? letter.toUpperCase() : letter) + accents;
      });
    // A parenthesized prefix such as (σ)μικρός still has a medial sigma.
    return result.normalize("NFD").replace(/σ(?!\)*[Α-ΡΣ-Ωα-ω])/g, "ς").normalize("NFC");
  }

  function toBeta(value) {
    return String(value ?? "").normalize("NFD").replace(
      /([Α-ΡΣ-Ωα-ω])([\u0300-\u036f]*)|[()—·]/g,
      (token, letter, accents) => {
        if (!letter) return betaPunct[token];
        const lower = letter.toLowerCase().replace("ς", "σ");
        const key = beta[greek.indexOf(lower)];
        const modifiers = ordered(Array.from(accents, c => betaMark[c] || c)).join("");
        return letter === letter.toUpperCase() ? "*" + modifiers + key : key + modifiers;
      });
  }

  function folded(value) {
    return String(value ?? "").normalize("NFD").toLowerCase().replace(/ς/g, "σ");
  }

  function plain(value) {
    return folded(value).replace(/[\u0300-\u036f]/g, "");
  }

  function comparisonKey(value, strict) {
    let key = folded(value);
    // Retain diaeresis and iota subscript even if accents are optional.
    if (!strict) key = key.replace(/[\u0300\u0301\u0342\u0313\u0314]/g, "");
    if (strict === "breathings") key = key.replace(/[\u0300\u0301\u0342]/g, "");
    return key.replace(/[\u2018\u2019\u02bc\u1fbd]/g, "'")
      .replace(/[.,;:·…!?—]/g, " ").replace(/\s+/g, " ").trim();
  }

  // Input can be Unicode or Beta Code. Only letters marked optional in the
  // expected answer may be dropped. An ordinary final nu may distinguish forms.
  function matches(input, unicodeExpected, strict = false) {
    const typed = comparisonKey(toGreek(input), strict);
    const expected = comparisonKey(unicodeExpected, strict);
    if (!typed || !expected) return false;
    if (typed === expected) return true;
    const optional = /\(([νσ])\)/g;
    const answer = typed.replace(optional, "$1");
    return answer === expected.replace(optional, "$1") || answer === expected.replace(optional, "");
  }

  window.Greek = Object.freeze({ toGreek, toBeta, matches, plain });
})();
