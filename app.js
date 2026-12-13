(function () {
  "use strict";
  var L = QuizLogic;
  var $ = function (id) { return document.getElementById(id); };

  // Positions [colonne, ligne, largeur, hauteur] sur une grille 20 × 18,
  // inspirées de la disposition géographique des arrondissements.
  var LAYOUT = {
    1:  [7, 7, 3, 3],
    2:  [8, 4, 3, 3],
    3:  [11, 5, 2, 2],
    4:  [10, 7, 3, 3],
    5:  [9, 10, 3, 3],
    6:  [6, 10, 3, 3],
    7:  [3, 7, 3, 3],
    8:  [4, 4, 4, 3],
    9:  [8, 2, 4, 2],
    10: [12, 2, 3, 3],
    11: [13, 5, 3, 5],
    12: [12, 10, 4, 3],
    13: [9, 13, 4, 4],
    14: [5, 13, 4, 4],
    15: [1, 10, 4, 5],
    16: [0, 4, 3, 6],
    17: [3, 1, 5, 3],
    18: [8, 0, 4, 2],
    19: [12, 0, 4, 2],
    20: [16, 5, 4, 5]
  };

  var data = null;
  var game = null;
  var buttons = {};
  var keyBuffer = "";
  var keyTimer = null;

  function show(id) {
    ["screen-start", "screen-game", "screen-end"].forEach(function (s) {
      $(s).classList.toggle("hidden", s !== id);
    });
    window.scrollTo(0, 0);
  }

  function store(key, value) {
    try {
      if (value === undefined) { var v = localStorage.getItem(key); return v === null ? null : Number(v); }
      localStorage.setItem(key, String(value));
    } catch (e) { return null; }
  }
  function bestKey(difficulty, length) { return "parisRuesQuiz.best." + difficulty + "." + length; }

  function selected(name) {
    var el = document.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : null;
  }

  function buildGrid() {
    var grid = $("grid");
    grid.innerHTML = "";
    for (var n = 1; n <= 20; n++) {
      var p = LAYOUT[n];
      var b = document.createElement("button");
      b.type = "button";
      b.className = "arr";
      b.textContent = L.arrLabel(n);
      b.dataset.arr = String(n);
      b.setAttribute("aria-label", (n === 1 ? "1er" : n + "e") + " arrondissement");
      b.style.gridColumn = (p[0] + 1) + " / span " + p[2];
      b.style.gridRow = (p[1] + 1) + " / span " + p[3];
      (function (num) { b.addEventListener("click", function () { onAnswer(num); }); })(n);
      grid.appendChild(b);
      buttons[n] = b;
    }
  }

  function resetButtons() {
    for (var n = 1; n <= 20; n++) {
      buttons[n].disabled = false;
      buttons[n].classList.remove("ok", "ko", "dim");
    }
  }

  function updateHud() {
    var total = game.questions.length;
    $("hud-q").textContent = Math.min(game.index + 1, total) + " / " + total;
    $("hud-score").textContent = String(game.score);
    $("hud-streak").textContent = game.streak + (game.streak >= 3 ? " 🔥" : "");
    $("progress-bar").style.width = ((game.index + (game.answered ? 1 : 0)) / total * 100) + "%";
  }

  function showQuestion() {
    resetButtons();
    $("street-name").textContent = L.currentStreet(game).n;
    $("feedback").textContent = "";
    $("feedback").className = "feedback";
    $("btn-next").classList.add("hidden");
    updateHud();
  }

  function startGame() {
    if (!data) return;
    var difficulty = selected("difficulty") || "facile";
    var length = Number(selected("length")) === 20 ? 20 : 10;
    try { localStorage.setItem("parisRuesQuiz.prefs", JSON.stringify({ difficulty: difficulty, length: length })); } catch (e) {}
    game = L.newGame(data.streets, { difficulty: difficulty, length: length });
    show("screen-game");
    showQuestion();
  }

  function onAnswer(choice) {
    if (!game || game.answered) return;
    var res = L.answer(game, choice);
    if (!res) return;
    var arrs = res.arrs;
    for (var n = 1; n <= 20; n++) {
      buttons[n].disabled = true;
      if (arrs.indexOf(n) !== -1) buttons[n].classList.add("ok");
      else if (n === res.choice) buttons[n].classList.add("ko");
      else buttons[n].classList.add("dim");
    }
    var fb = $("feedback");
    var where = L.formatArrs(arrs);
    var multi = arrs.length > 1 ? "<small>Cette voie s'étend sur " + arrs.length + " arrondissements&nbsp;: tous comptent comme justes.</small>" : "";
    if (res.correct) {
      fb.className = "feedback ok";
      fb.innerHTML = "✅ Bravo&nbsp;! <strong>" + escapeHtml(res.street.n) + "</strong> se trouve dans " + where + "." + multi;
    } else {
      fb.className = "feedback ko";
      fb.innerHTML = "❌ Raté… <strong>" + escapeHtml(res.street.n) + "</strong> se trouve dans " + where + "." + multi;
    }
    updateHud();
    var btn = $("btn-next");
    btn.textContent = game.index + 1 >= game.questions.length ? "Voir mon score" : "Question suivante";
    btn.classList.remove("hidden");
    btn.focus({ preventScroll: true });
  }

  function onNext() {
    if (!game || !game.answered) return;
    var finished = L.next(game);
    if (finished) endGame();
    else showQuestion();
  }

  function endGame() {
    var total = game.questions.length;
    var key = bestKey(game.difficulty, game.length);
    var prev = store(key);
    var record = prev === null || game.score > prev;
    if (record) store(key, game.score);
    var best = record ? game.score : prev;

    $("end-score").textContent = String(game.score);
    $("end-total").textContent = String(total);
    var ratio = game.score / total;
    var msg = ratio === 1 ? "Sans faute, un vrai Parisien&nbsp;! 🗼"
      : ratio >= 0.8 ? "Excellent&nbsp;! Vous connaissez Paris comme votre poche."
      : ratio >= 0.5 ? "Pas mal&nbsp;! Encore un peu d'entraînement et vous serez incollable."
      : "Paris a encore des secrets pour vous… Rejouez pour progresser&nbsp;!";
    $("end-msg").innerHTML = msg;
    $("end-best").textContent = "Meilleur score (" + labelMode(game.difficulty, game.length) + ") : " + best + " / " + total
      + " · Meilleure série : " + game.bestStreak;
    $("end-record").classList.toggle("hidden", !(record && game.score > 0 && prev !== null));
    if (record && prev === null && game.score > 0) $("end-record").classList.remove("hidden");

    var ol = $("review-list");
    ol.innerHTML = "";
    game.history.forEach(function (h) {
      var li = document.createElement("li");
      li.className = h.correct ? "ok" : "ko";
      li.innerHTML = (h.correct ? "✅ " : "❌ ") + "<strong>" + escapeHtml(h.street.n) + "</strong> — " + L.formatArrs(h.street.a)
        + (h.correct ? "" : " (votre réponse : " + L.arrLabel(h.choice) + ")");
      ol.appendChild(li);
    });
    $("review").open = false;
    show("screen-end");
    updateStartBest();
  }

  function labelMode(difficulty, length) {
    return (difficulty === "facile" ? "facile" : "difficile") + ", " + length + " questions";
  }

  function updateStartBest() {
    var difficulty = selected("difficulty") || "facile";
    var length = Number(selected("length")) === 20 ? 20 : 10;
    var best = store(bestKey(difficulty, length));
    $("start-best").textContent = best === null
      ? "Pas encore de meilleur score pour ce mode (" + labelMode(difficulty, length) + ")."
      : "🏆 Meilleur score (" + labelMode(difficulty, length) + ") : " + best + " / " + length;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // Clavier : chiffres 1–20 puis Entrée (ou automatiquement si aucun autre nombre ne commence pareil), Entrée = suivant.
  function onKey(e) {
    if ($("screen-game").classList.contains("hidden")) return;
    if (e.key === "Enter") {
      if (game && game.answered) { e.preventDefault(); onNext(); }
      else if (keyBuffer) { e.preventDefault(); submitBuffer(); }
      return;
    }
    if (game && game.answered) return;
    if (/^[0-9]$/.test(e.key)) {
      keyBuffer += e.key;
      clearTimeout(keyTimer);
      var v = Number(keyBuffer);
      if (keyBuffer.length >= 2 || v >= 3 || v === 0) submitBuffer();
      else keyTimer = setTimeout(submitBuffer, 700);
    } else if (e.key === "Backspace") {
      keyBuffer = "";
    }
  }
  function submitBuffer() {
    clearTimeout(keyTimer);
    var v = Number(keyBuffer);
    keyBuffer = "";
    if (v >= 1 && v <= 20) onAnswer(v);
  }

  function restorePrefs() {
    try {
      var p = JSON.parse(localStorage.getItem("parisRuesQuiz.prefs") || "null");
      if (!p) return;
      var d = document.querySelector('input[name="difficulty"][value="' + p.difficulty + '"]');
      var l = document.querySelector('input[name="length"][value="' + p.length + '"]');
      if (d) d.checked = true;
      if (l) l.checked = true;
    } catch (e) {}
  }

  function init() {
    buildGrid();
    restorePrefs();
    $("btn-start").disabled = true;
    $("btn-start").addEventListener("click", startGame);
    $("btn-next").addEventListener("click", onNext);
    $("btn-replay").addEventListener("click", startGame);
    $("btn-menu").addEventListener("click", function () { updateStartBest(); show("screen-start"); });
    document.querySelectorAll('input[name="difficulty"], input[name="length"]').forEach(function (el) {
      el.addEventListener("change", updateStartBest);
    });
    document.addEventListener("keydown", onKey);
    updateStartBest();

    fetch("data/rues.json")
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (json) {
        data = json;
        var known = json.streets.filter(function (s) { return s.k === 1; }).length;
        $("count-known").textContent = known.toLocaleString("fr-FR") + " voies";
        $("count-all").textContent = json.streets.length.toLocaleString("fr-FR") + " voies";
        $("btn-start").disabled = false;
      })
      .catch(function () {
        $("load-error").classList.remove("hidden");
      });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
