import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { Game } from './game/Game.js';

function createGame(themeNames = ['Classic']) {
  const audioElements = new Map();
  class MockAudio {
    constructor(src) {
      this.src = src;
      this.volume = 1;
      this.currentTime = 0;
      this.playCount = 0;
      audioElements.set(src, this);
    }

    play() {
      this.playCount++;
      return Promise.resolve();
    }

    pause() {}
  }

  const listeners = new Map();
  globalThis.Audio = MockAudio;
  globalThis.window = {
    addEventListener(type, listener, { once = false } = {}) {
      const handlers = listeners.get(type) ?? [];
      handlers.push({ listener, once });
      listeners.set(type, handlers);
    },
    removeEventListener(type, listener) {
      listeners.set(type, (listeners.get(type) ?? []).filter((handler) => handler.listener !== listener));
    },
    dispatch(type, event) {
      for (const handler of [...(listeners.get(type) ?? [])]) {
        handler.listener(event);
        if (handler.once) this.removeEventListener(type, handler.listener);
      }
    },
  };

  const context = { drawImage() {} };
  const controlLabel = { textContent: 'ARROWKEYS' };
  const gameHelp = { hidden: true };
  globalThis.document = {
    createElement: () => ({ getContext: () => context }),
    getElementById: (id) => id === 'control-scheme' ? controlLabel : id === 'game-help' ? gameHelp : null,
  };

  const canvasListeners = new Map();
  const canvas = {
    getContext: () => context,
    addEventListener: (type, listener) => canvasListeners.set(type, listener),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 624, height: 528 }),
  };
  const themes = themeNames.map((name) => {
    const image = { height: 16, width: 48, theme: name };
    return { name, assets: { getImage: () => image } };
  });
  const game = new Game(canvas, themes);

  return {
    game,
    press(code) {
      const event = { code, repeat: false, preventDefault() {} };
      window.dispatch('keydown', event);
      game.update(0);
      window.dispatch('keyup', event);
    },
    click(y) {
      canvasListeners.get('click')?.({ clientX: 312, clientY: y });
    },
    audioElements,
    controlLabel,
    gameHelp,
    themes,
  };
}

test('engine modules do not import Frogger-specific game modules', async () => {
  const engineDirectory = fileURLToPath(new URL('./engine/', import.meta.url));
  const entries = await readdir(engineDirectory, { withFileTypes: true });
  const gameImport = /\b(?:from\s*|import\s*\()\s*['"][^'"]*game\//;

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.js')) continue;
    const source = await readFile(join(engineDirectory, entry.name), 'utf8');
    assert.doesNotMatch(source, gameImport, `${entry.name} must not import from game/`);
  }
});

test('main menu PLAY starts a fresh game', (t) => {
  const { game, press, gameHelp } = createGame();
  t.after(() => game.input.destroy());

  assert.equal(game.state, 'title');
  assert.deepEqual(game._overlay().items, ['PLAY CLASSIC', 'OPTIONS', 'CREDITS']);
  assert.equal(gameHelp.hidden, true);
  press('Enter');
  assert.equal(game.state, 'playing');
  assert.equal(game.score, 0);
  assert.equal(gameHelp.hidden, false);
});

test('main and pause menus navigate only with arrows and play the selection sound', (t) => {
  const { game, press, audioElements } = createGame(['Classic', 'Christmas']);
  t.after(() => game.input.destroy());

  for (const code of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) {
    press(code);
    assert.equal(game.menuSelection, 0);
    assert.equal(game.themeIndex, 0);
  }

  const menuSelection = audioElements.get('assets/audio/menu-selection.mp3');
  assert.ok(menuSelection);
  press('ArrowDown');
  assert.equal(game.menuSelection, 1);
  assert.equal(menuSelection.playCount, 1);
  press('ArrowUp');
  assert.equal(game.menuSelection, 0);
  assert.equal(menuSelection.playCount, 2);
  press('ArrowLeft');
  assert.equal(game.themeIndex, 1);
  assert.equal(menuSelection.playCount, 3);
  press('ArrowRight');
  assert.equal(game.themeIndex, 0);
  assert.equal(menuSelection.playCount, 4);

  press('Enter');
  press('KeyP');
  assert.equal(game.state, 'paused');
  for (const code of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) {
    press(code);
    assert.equal(game.pauseSelection, 0);
  }

  press('ArrowDown');
  assert.equal(game.pauseSelection, 1);
  assert.equal(menuSelection.playCount, 5);
  press('ArrowUp');
  assert.equal(game.pauseSelection, 0);
  assert.equal(menuSelection.playCount, 6);
  press('ArrowLeft');
  assert.equal(game.pauseSelection, 0);
  assert.equal(menuSelection.playCount, 7);
  press('ArrowRight');
  assert.equal(game.pauseSelection, 0);
  assert.equal(menuSelection.playCount, 8);
});

test('menu and pause clicks play the matching sound effect', (t) => {
  const { game, click, press, audioElements } = createGame(['Classic', 'Christmas']);
  t.after(() => game.input.destroy());

  const digitalClick = audioElements.get('assets/audio/digital-click.mp3');
  const gameStart = audioElements.get('assets/audio/game-start.mp3');

  click(268);
  assert.equal(game.state, 'options');
  assert.equal(digitalClick.playCount, 1);

  press('KeyP');
  click(318);
  assert.equal(game.state, 'credits');
  assert.equal(digitalClick.playCount, 3);

  press('KeyP');
  click(218);
  assert.equal(game.state, 'playing');
  assert.equal(gameStart.playCount, 1);
  assert.equal(digitalClick.playCount, 4);

  press('KeyP');
  click(218);
  assert.equal(game.state, 'playing');
  assert.equal(digitalClick.playCount, 5);

  press('KeyP');
  click(268);
  assert.equal(game.state, 'title');
  assert.equal(digitalClick.playCount, 6);

  press('ArrowRight');
  click(218);
  assert.equal(game.state, 'playing');
  assert.equal(game.themeIndex, 1);
  assert.equal(gameStart.playCount, 2);
  assert.equal(digitalClick.playCount, 6);
});

test('returning from options and credits plays the digital click sound', (t) => {
  const { game, press, audioElements } = createGame();
  t.after(() => game.input.destroy());

  const digitalClick = audioElements.get('assets/audio/digital-click.mp3');

  press('ArrowDown');
  press('Enter');
  assert.equal(digitalClick.playCount, 1);
  press('ArrowDown');
  press('ArrowDown');
  press('ArrowDown');
  press('Enter');
  assert.equal(game.state, 'title');
  assert.equal(digitalClick.playCount, 2);

  press('Enter');
  press('Escape');
  assert.equal(game.state, 'title');
  assert.equal(digitalClick.playCount, 4);

  press('ArrowDown');
  press('Enter');
  assert.equal(game.state, 'credits');
  assert.equal(digitalClick.playCount, 5);
  press('Escape');
  assert.equal(game.state, 'title');
  assert.equal(digitalClick.playCount, 6);

  press('Enter');
  press('Enter');
  assert.equal(game.state, 'title');
  assert.equal(digitalClick.playCount, 8);
});

test('options adjust audio, select controls, and apply the selected movement keys', (t) => {
  const { game, press, controlLabel, gameHelp } = createGame();
  t.after(() => game.input.destroy());

  assert.equal(controlLabel.textContent, 'ARROWKEYS');
  press('ArrowDown');
  press('Enter');
  assert.equal(game.state, 'options');
  assert.equal(gameHelp.hidden, true);

  press('ArrowLeft');
  assert.equal(game.soundEffectsVolume, 90);
  assert.equal(game.player.soundEffects.jumpSound.volume, 0.45);
  assert.equal(game.music.splat.volume, 0.54);
  assert.equal(game.music.digitalClick.volume, 0.45);
  assert.equal(game.music.gameStart.volume, 0.54);
  assert.equal(game.music.menuSelection.volume, 0.45);

  press('ArrowDown');
  press('ArrowLeft');
  assert.equal(game.musicVolume, 90);
  assert.equal(game.music.tracks.Classic.volume, 0.27);

  press('ArrowDown');
  press('Enter');
  assert.equal(game.controlScheme, 'WASD');
  assert.equal(controlLabel.textContent, 'WASD');
  press('ArrowDown');
  press('Enter');
  press('ArrowUp');
  press('Enter');
  assert.equal(game.state, 'playing');

  press('ArrowUp');
  assert.equal(game.player.row, 10);
  press('KeyW');
  assert.equal(game.player.isHopping, true);
});

test('options arrow navigation and adjustments play the selection sound', (t) => {
  const { game, press, audioElements } = createGame();
  t.after(() => game.input.destroy());

  press('ArrowDown');
  press('Enter');
  const menuSelection = audioElements.get('assets/audio/menu-selection.mp3');
  assert.equal(game.state, 'options');

  press('ArrowRight');
  assert.equal(menuSelection.playCount, 2);
  press('ArrowDown');
  assert.equal(menuSelection.playCount, 3);
  press('ArrowLeft');
  assert.equal(menuSelection.playCount, 4);
  press('ArrowDown');
  assert.equal(menuSelection.playCount, 5);
  press('ArrowLeft');
  assert.equal(menuSelection.playCount, 6);
  press('ArrowRight');
  assert.equal(menuSelection.playCount, 7);
  press('ArrowUp');
  assert.equal(menuSelection.playCount, 8);
});

test('play mode switches between Classic and Christmas with the matching assets', (t) => {
  const { game, press, themes, gameHelp } = createGame(['Classic', 'Christmas']);
  t.after(() => game.input.destroy());

  assert.deepEqual(game._overlay().items, ['PLAY CLASSIC', 'OPTIONS', 'CREDITS']);
  press('ArrowRight');
  assert.deepEqual(game._overlay().items, ['PLAY CHRISTMAS', 'OPTIONS', 'CREDITS']);
  assert.equal(game._overlay().footer, undefined);
  assert.equal(game.player.sprite.image, themes[1].assets.getImage('frog'));
  assert.equal(gameHelp.hidden, true);

  press('Enter');
  assert.equal(game.state, 'playing');
  assert.equal(game.themeIndex, 1);
  assert.equal(game.player.sprite.image, themes[1].assets.getImage('frog'));
  assert.equal(gameHelp.hidden, false);
});

test('pause menu resumes play or returns to the main menu', (t) => {
  const { game, press, gameHelp } = createGame();
  t.after(() => game.input.destroy());

  press('Enter');
  press('KeyP');
  assert.equal(game.state, 'paused');
  assert.deepEqual(game._overlay().items, ['CONTINUE HOPPING', 'BACK TO MENU']);

  press('Enter');
  assert.equal(game.state, 'playing');

  press('KeyP');
  press('ArrowDown');
  assert.equal(game._overlay().selected, 1);
  press('Enter');
  assert.equal(game.state, 'title');
  assert.deepEqual(game._overlay().items, ['PLAY CLASSIC', 'OPTIONS', 'CREDITS']);
  assert.equal(gameHelp.hidden, true);
});

test('credits display the requested caption and developer names', (t) => {
  const { game, press } = createGame();
  t.after(() => game.input.destroy());

  press('ArrowDown');
  press('ArrowDown');
  press('Enter');
  assert.equal(game.state, 'credits');

  const overlay = game._overlay();
  assert.equal(overlay.caption, 'Game was made by the following developers:');
  assert.deepEqual(overlay.items, ['Yurii Salabai', 'Alina Martyrosian', 'Ammar Bayoun', 'Yusuf Can Erciyas']);

  const text = [];
  game.hud.render({ fillRect() {}, drawImage() {}, fillText(value) { text.push(value); } }, {
    score: 0,
    lives: 3,
    level: 1,
    banner: null,
    overlay,
    fps: null,
  });
  assert.ok(text.includes(overlay.caption));
  for (const name of overlay.items) assert.ok(text.includes(name));
});