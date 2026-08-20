'use strict';
(function () {
    const Render = window.Render;
    const Game = window.Game;

    Render.resize(Game.COLS, Game.ROWS);
    window.addEventListener('resize', function () {
        Render.resize(Game.COLS, Game.ROWS);
    });

    Game.boot();
})();
