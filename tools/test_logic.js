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

// ---------- Zones (rives) ----------
const LEFT = [5, 6, 7, 13, 14, 15];
const RIGHT = [1, 2, 3, 4, 8, 9, 10, 11, 12, 16, 17, 18, 19, 20];
const byName = Object.fromEntries(streets.map((s) => [s.n, s]));

test("zones : définition des rives (îles = rive droite)", () => {
  assert.deepStrictEqual(L.zoneArrs("gauche"), LEFT);
  assert.deepStrictEqual(L.zoneArrs("droite"), RIGHT);
  assert.strictEqual(L.zoneArrs("tout").length, 20);
  assert.strictEqual(L.normalizeZone(undefined), "tout");
  assert.strictEqual(L.normalizeZone("nimporte"), "tout");
  assert.ok(L.inZone(1, "droite") && L.inZone(4, "droite"));
  assert.ok(!L.inZone(1, "gauche"));
});

const counts = {};
for (const zone of ["tout", "gauche", "droite"]) {
  for (const difficulty of ["facile", "difficile"]) {
    test(`zone ${zone} / ${difficulty} : filtre et assez de voies pour 20 questions`, () => {
      const pool = L.filterStreets(streets, difficulty, zone);
      counts[`${zone}/${difficulty}`] = pool.length;
      assert.ok(pool.length >= 20, `${pool.length} voies`);
      const Z = L.zoneArrs(zone);
      for (const s of pool) {
        assert.ok(s.a.some((a) => Z.includes(a)), s.n + " sans arrondissement dans la zone");
        if (difficulty === "facile") assert.strictEqual(s.k, 1);
      }
      const expected = streets.filter((s) => (difficulty === "difficile" || s.k === 1) && s.a.some((a) => Z.includes(a)));
      assert.strictEqual(pool.length, expected.length);
    });
  }
}

test("zones : ponts entre les deux rives présents des deux côtés", () => {
  const pont = byName["Pont Neuf"];
  assert.deepStrictEqual(pont.a, [1, 6]);
  assert.ok(L.filterStreets(streets, "difficile", "gauche").includes(pont));
  assert.ok(L.filterStreets(streets, "difficile", "droite").includes(pont));
  assert.deepStrictEqual(L.acceptedArrs(pont, "gauche"), [6]);
  assert.deepStrictEqual(L.acceptedArrs(pont, "droite"), [1]);
  assert.deepStrictEqual(L.otherArrs(pont, "gauche"), [1]);
  const gaucheOnly = streets.find((s) => s.a.every((a) => LEFT.includes(a)));
  assert.ok(!L.filterStreets(streets, "difficile", "droite").includes(gaucheOnly));
});

test("zones : restriction des réponses", () => {
  const pont = byName["Pont Saint-Michel"]; // [1, 4, 5, 6]
  assert.deepStrictEqual(pont.a, [1, 4, 5, 6]);
  assert.ok(L.isCorrect(pont, 5, "gauche") && L.isCorrect(pont, 6, "gauche"));
  assert.ok(!L.isCorrect(pont, 1, "gauche") && !L.isCorrect(pont, 4, "gauche"));
  assert.ok(L.isCorrect(pont, 1, "droite") && L.isCorrect(pont, 4, "droite"));
  assert.ok(!L.isCorrect(pont, 5, "droite"));
  assert.ok(L.isCorrect(pont, 1, "tout") && L.isCorrect(pont, 5));
  // une réponse hors zone est ignorée et ne consomme pas la question
  const g = L.newGame(streets, { difficulty: "difficile", length: 10, zone: "gauche" });
  g.questions[0] = pont;
  assert.strictEqual(L.answer(g, 1), null);
  assert.strictEqual(L.answer(g, 12), null);
  assert.strictEqual(g.answered, false);
  assert.strictEqual(g.score, 0);
  const res = L.answer(g, 6);
  assert.strictEqual(res.correct, true);
  assert.deepStrictEqual(res.arrs, [5, 6]);
  assert.deepStrictEqual(res.others, [1, 4]);
});

for (const zone of ["gauche", "droite"]) {
  for (const difficulty of ["facile", "difficile"]) {
    for (const length of [10, 20]) {
      test(`partie ${zone} / ${difficulty} / ${length} questions`, () => {
        const Z = L.zoneArrs(zone);
        for (let trial = 0; trial < 30; trial++) {
          const g = L.newGame(streets, { difficulty, length, zone });
          assert.strictEqual(g.zone, zone);
          assert.strictEqual(g.questions.length, length);
          assert.strictEqual(new Set(g.questions.map((s) => s.n)).size, length);
          let expected = 0;
          for (let i = 0; i < length; i++) {
            const s = L.currentStreet(g);
            assert.ok(s.a.some((a) => Z.includes(a)));
            if (difficulty === "facile") assert.strictEqual(s.k, 1);
            for (let c = 1; c <= 20; c++) if (!Z.includes(c)) assert.strictEqual(L.answer(g, c), null);
            assert.strictEqual(g.answered, false);
            const accepted = s.a.filter((a) => Z.includes(a));
            let choice, ok;
            if (Math.random() < 0.5) { choice = accepted[Math.floor(Math.random() * accepted.length)]; ok = true; }
            else { const wrong = Z.filter((a) => !accepted.includes(a)); choice = wrong[Math.floor(Math.random() * wrong.length)]; ok = false; }
            const res = L.answer(g, choice);
            assert.strictEqual(res.correct, ok);
            assert.deepStrictEqual(res.arrs, accepted);
            assert.deepStrictEqual([...res.arrs, ...res.others].sort((a, b) => a - b), s.a);
            if (ok) expected++;
            assert.strictEqual(g.score, expected);
            assert.strictEqual(L.next(g), i === length - 1);
          }
        }
      });
    }
  }
}

console.log(`\n${n} tests réussis – ${streets.length} voies, dont ${data.known_count} connues.`);
console.log("Voies par zone × difficulté :", counts);
