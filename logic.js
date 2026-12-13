/* Logique pure du jeu (utilisable dans le navigateur et sous Node pour les tests). */
(function (root) {
  "use strict";

  // Zones de jeu. Les îles (1er / 4e) sont comptées avec la rive droite.
  var ZONES = {
    tout:   [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
    gauche: [5, 6, 7, 13, 14, 15],
    droite: [1, 2, 3, 4, 8, 9, 10, 11, 12, 16, 17, 18, 19, 20]
  };
  var ZONE_LABELS = { tout: "Tout Paris", gauche: "Rive gauche", droite: "Rive droite" };

  function normalizeZone(zone) {
    return zone === "gauche" || zone === "droite" ? zone : "tout";
  }

  function zoneArrs(zone) {
    return ZONES[normalizeZone(zone)].slice();
  }

  function inZone(arr, zone) {
    return ZONES[normalizeZone(zone)].indexOf(Number(arr)) !== -1;
  }

  function arrLabel(n) {
    return n === 1 ? "1er" : n + "e";
  }

  // « le 5e », « les 1er et 4e », « les 1er, 2e, 3e et 4e »
  function formatArrs(arrs) {
    var labels = arrs.slice().sort(function (a, b) { return a - b; }).map(arrLabel);
    if (labels.length === 0) return "";
    if (labels.length === 1) return "le " + labels[0];
    return "les " + labels.slice(0, -1).join(", ") + " et " + labels[labels.length - 1];
  }

  // Arrondissements de la voie situés dans la zone (= réponses acceptées).
  function acceptedArrs(street, zone) {
    return (street.a || []).filter(function (a) { return inZone(a, zone); });
  }

  // Arrondissements de la voie situés hors de la zone (l'autre rive).
  function otherArrs(street, zone) {
    return (street.a || []).filter(function (a) { return !inZone(a, zone); });
  }

  function isCorrect(street, choice, zone) {
    return acceptedArrs(street, zone).indexOf(Number(choice)) !== -1;
  }

  function filterStreets(streets, difficulty, zone) {
    return streets.filter(function (s) {
      if (difficulty === "facile" && s.k !== 1) return false;
      return acceptedArrs(s, zone).length > 0;
    });
  }

  // Tire n rues distinctes (Fisher-Yates partiel).
  function pickQuestions(pool, n, rng) {
    rng = rng || Math.random;
    var a = pool.slice();
    var count = Math.min(n, a.length);
    for (var i = 0; i < count; i++) {
      var j = i + Math.floor(rng() * (a.length - i));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a.slice(0, count);
  }

  function newGame(streets, opts) {
    opts = opts || {};
    var difficulty = opts.difficulty === "facile" ? "facile" : "difficile";
    var length = opts.length === 20 ? 20 : 10;
    var zone = normalizeZone(opts.zone);
    return {
      difficulty: difficulty,
      length: length,
      zone: zone,
      questions: pickQuestions(filterStreets(streets, difficulty, zone), length, opts.rng),
      index: 0,
      score: 0,
      streak: 0,
      bestStreak: 0,
      answered: false,
      history: []
    };
  }

  function currentStreet(game) {
    return game.questions[game.index];
  }

  // Répond. Une réponse hors de la zone du jeu est ignorée (renvoie null).
  function answer(game, choice) {
    if (game.answered || game.index >= game.questions.length) return null;
    choice = Number(choice);
    if (!(choice >= 1 && choice <= 20)) return null;
    if (!inZone(choice, game.zone)) return null;
    var street = currentStreet(game);
    var ok = isCorrect(street, choice, game.zone);
    game.answered = true;
    if (ok) {
      game.score += 1;
      game.streak += 1;
      if (game.streak > game.bestStreak) game.bestStreak = game.streak;
    } else {
      game.streak = 0;
    }
    game.history.push({ street: street, choice: choice, correct: ok });
    return { correct: ok, choice: choice, street: street,
      arrs: acceptedArrs(street, game.zone), others: otherArrs(street, game.zone) };
  }

  // Passe à la question suivante. Renvoie true si la partie est terminée.
  function next(game) {
    if (!game.answered) return false;
    game.index += 1;
    game.answered = false;
    return game.index >= game.questions.length;
  }

  function isFinished(game) {
    return game.index >= game.questions.length;
  }

  var api = { ZONES: ZONES, ZONE_LABELS: ZONE_LABELS, normalizeZone: normalizeZone, zoneArrs: zoneArrs, inZone: inZone,
    arrLabel: arrLabel, formatArrs: formatArrs, acceptedArrs: acceptedArrs, otherArrs: otherArrs,
    isCorrect: isCorrect, filterStreets: filterStreets,
    pickQuestions: pickQuestions, newGame: newGame, currentStreet: currentStreet, answer: answer, next: next, isFinished: isFinished };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.QuizLogic = api;
})(typeof self !== "undefined" ? self : this);
