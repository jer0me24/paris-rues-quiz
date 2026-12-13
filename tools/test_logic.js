// Tests de la logique du jeu et des données : node tools/test_logic.js
"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const L = require("../logic.js");

const data = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "rues.json"), "utf8"));
const streets = data.streets;
let n = 0;
function test(name, fn) { fn(); n++; console.log("ok -", name); }

test("données : nombre et cohérence", () => {
  assert.ok(streets.length > 5000, "au moins 5000 voies");
  assert.strictEqual(data.count, streets.length);
  const names = new Set();
  for (const s of streets) {
    assert.ok(typeof s.n === "string" && s.n.length > 0);
    assert.ok(Array.isArray(s.a) && s.a.length > 0, s.n);
    for (const a of s.a) assert.ok(Number.isInteger(a) && a >= 1 && a <= 20, s.n + " -> " + a);
    assert.deepStrictEqual(s.a, [...s.a].sort((x, y) => x - y));
    assert.strictEqual(new Set(s.a).size, s.a.length);
    const k = s.n.toLocaleLowerCase("fr");
    assert.ok(!names.has(k), "doublon : " + s.n);
    names.add(k);
    assert.ok(!/\b[A-Z]{1,3}\/\d+\b/.test(s.n), "code provisoire : " + s.n);
  }
});

test("données : exemples connus", () => {
  const by = Object.fromEntries(streets.map((s) => [s.n, s]));
  assert.deepStrictEqual(by["Rue de Rivoli"].a, [1, 4]);
  assert.deepStrictEqual(by["Boulevard Saint-Michel"].a, [5, 6]);
  assert.deepStrictEqual(by["Avenue des Champs Élysées"].a, [8]);
  assert.deepStrictEqual(by["Avenue des Tilleuls"].a, [12, 16]);
  assert.strictEqual(by["Avenue Foch"].a.length, 1);
});

test("correction : tout arrondissement d'une voie est accepté", () => {
  for (const s of streets) {
    for (let c = 1; c <= 20; c++) assert.strictEqual(L.isCorrect(s, c), s.a.includes(c));
  }
});

test("libellés", () => {
  assert.strictEqual(L.arrLabel(1), "1er");
  assert.strictEqual(L.arrLabel(12), "12e");
  assert.strictEqual(L.formatArrs([5]), "le 5e");
  assert.strictEqual(L.formatArrs([4, 1]), "les 1er et 4e");
  assert.strictEqual(L.formatArrs([3, 1, 2]), "les 1er, 2e et 3e");
});

test("difficulté : facile = voies connues uniquement", () => {
  const easy = L.filterStreets(streets, "facile");
  assert.ok(easy.length > 100 && easy.length < streets.length);
  assert.ok(easy.every((s) => s.k === 1));
  assert.strictEqual(easy.length, data.known_count);
  assert.strictEqual(L.filterStreets(streets, "difficile").length, streets.length);
});

for (const difficulty of ["facile", "difficile"]) {
  for (const length of [10, 20]) {
    test(`partie ${difficulty} / ${length} questions`, () => {
      for (let trial = 0; trial < 50; trial++) {
        const g = L.newGame(streets, { difficulty, length });
        assert.strictEqual(g.questions.length, length);
        assert.strictEqual(new Set(g.questions.map((s) => s.n)).size, length, "pas de répétition");
        if (difficulty === "facile") assert.ok(g.questions.every((s) => s.k === 1));
        let expected = 0, streak = 0, best = 0;
        for (let i = 0; i < length; i++) {
          assert.strictEqual(g.index, i);
          assert.strictEqual(L.next(g), false, "impossible de passer sans répondre");
          const s = L.currentStreet(g);
          const good = Math.random() < 0.5;
          const choice = good ? s.a[Math.floor(Math.random() * s.a.length)]
            : [...Array(20).keys()].map((x) => x + 1).filter((x) => !s.a.includes(x))[0] ?? null;
          const res = L.answer(g, good || choice === null ? s.a[0] : choice);
          const ok = good || choice === null;
          assert.strictEqual(res.correct, ok);
          assert.strictEqual(L.answer(g, 1), null, "double réponse ignorée");
          if (ok) { expected++; streak++; best = Math.max(best, streak); } else streak = 0;
          assert.strictEqual(g.score, expected);
          assert.strictEqual(g.streak, streak);
          const fin = L.next(g);
          assert.strictEqual(fin, i === length - 1);
        }
        assert.ok(L.isFinished(g));
        assert.strictEqual(g.bestStreak, best);
        assert.strictEqual(g.history.length, length);
        assert.strictEqual(L.answer(g, 1), null);
      }
    });
  }
}

console.log(`\n${n} tests réussis – ${streets.length} voies, dont ${data.known_count} connues.`);
