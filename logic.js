/* Logique pure du jeu (utilisable dans le navigateur et sous Node pour les tests). */
(function (root) {
  "use strict";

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

  function isCorrect(street, choice) {
    return Array.isArray(street.a) && street.a.indexOf(Number(choice)) !== -1;
  }

  function filterStreets(streets, difficulty) {
    if (difficulty === "facile") return streets.filter(function (s) { return s.k === 1; });
    return streets.slice();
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
    return {
      difficulty: difficulty,
      length: length,
      questions: pickQuestions(filterStreets(streets, difficulty), length, opts.rng),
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

  function answer(game, choice) {
    if (game.answered || game.index >= game.questions.length) return null;
    choice = Number(choice);
    if (!(choice >= 1 && choice <= 20)) return null;
    var street = currentStreet(game);
    var ok = isCorrect(street, choice);
    game.answered = true;
    if (ok) {
      game.score += 1;
      game.streak += 1;
      if (game.streak > game.bestStreak) game.bestStreak = game.streak;
    } else {
      game.streak = 0;
    }
    game.history.push({ street: street, choice: choice, correct: ok });
    return { correct: ok, choice: choice, street: street, arrs: street.a };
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

  var api = { arrLabel: arrLabel, formatArrs: formatArrs, isCorrect: isCorrect, filterStreets: filterStreets,
    pickQuestions: pickQuestions, newGame: newGame, currentStreet: currentStreet, answer: answer, next: next, isFinished: isFinished };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.QuizLogic = api;
})(typeof self !== "undefined" ? self : this);
