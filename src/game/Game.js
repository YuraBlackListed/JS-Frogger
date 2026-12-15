import { findCollision } from '../engine/Collision.js';
import { GameLoop } from '../engine/GameLoop.js';
import { InputHandler } from '../engine/InputHandler.js';
import { Background } from './Background.js';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  GOAL_ROW,
  KEYS,
  LANES,
  MENU_LAYOUT,
  OPTIONS,
  RULES,
} from './config.js';
import { Hud } from './Hud.js';
import { Lane } from './Lane.js';
import { Player } from './Player.js';
import { Music } from './Music.js';

/** The game is always in exactly one of these states. */
const State = Object.freeze({
  TITLE: 'title',
  OPTIONS: 'options',
  CREDITS: 'credits',
  PLAYING: 'playing',
  DYING: 'dying',       // splat is showing, traffic keeps moving
  PAUSED: 'paused',
  GAME_OVER: 'gameOver',
});

/**
 * Game
 * ---------------------------------------------------------------------------
 * The "conductor". It owns the engine pieces (loop, input) and the game
 * objects (player, lanes), and applies the RULES of Frogger:
 *
 *   each frame:  read input -> update objects -> check collisions -> check goal
 *
 * Rule of thumb for the team:
 *   - how something MOVES or LOOKS  -> its own class (Player, Vehicle)
 *   - how objects INTERACT / scoring -> here
 */
export class Game {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {Array<{name: string, assets: import('../engine/AssetLoader.js').AssetLoader}>} themes
   *        Loaded graphics assets, grouped by selectable theme.
   */
  constructor(canvas, themes) {
    this.canvas = canvas;
    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false; // crisp pixel art
    this.canvas.addEventListener?.('click', (event) => this._handleMenuClick(event));

    // Engine systems
    this.input = new InputHandler();
    this.loop = new GameLoop({
      update: (dt) => this.update(dt),
      render: () => this.render(),
    });

    // Graphic themes: [{ name, assets }], chosen on the start screen
    this.themes = themes;
    this.themeIndex = 0;
    this.menuSelection = 0;
    this.pauseSelection = 0;
    this.optionsSelection = 0;
    this.soundEffectsVolume = OPTIONS.defaultVolume;
    this.musicVolume = OPTIONS.defaultVolume;
    this.controlScheme = OPTIONS.defaultControlScheme;
    this.music = new Music();
    this.music.setMusicVolume(this.musicVolume);
    this.music.setSoundEffectsVolume(this.soundEffectsVolume);

    window.addEventListener('keydown', () => {
      this.music.play(this.themes[this.themeIndex].name);
    }, { once: true });
    this._buildWorld();

    this.showDebug = false;
    this.newGame();
    this.state = State.TITLE;
  }
  /** Create the game objects using the images of the current theme. */
  _buildWorld() {
    const assets = this.themes[this.themeIndex].assets;
    this.background = new Background(assets);
    this.hud = new Hud(assets.getImage('frog'));
    this.player = new Player({ image: assets.getImage('frog'), input: this.input });
    this.player.controlScheme = this.controlScheme;
    this.player.soundEffects.setVolume(this.soundEffectsVolume);
    this.lanes = LANES.map((definition) => new Lane(definition, assets));
    this.vehicles = this.lanes.flatMap((lane) => lane.vehicles); // flat list for collision checks
  }

  /** Switch to the previous (-1) or next (+1) theme and rebuild the world. */
  _changeTheme(step) {
    const count = this.themes.length;
    this.themeIndex = (this.themeIndex + step + count) % count; // wraps around: last -> first
    this._buildWorld();
    this.newGame();
    this.state = State.TITLE;
    this.music.play(this.themes[this.themeIndex].name);
  }
  /** Start the animation loop. */
  start() {
    this.loop.start();
  }

  // ---- state management ------------------------------------------------------

  /** Reset score, lives, difficulty, and the current round. */
  newGame() {
    this.score = 0;
    this.lives = RULES.lives;
    this.level = 1;
    this.state = State.PLAYING;
    this.banner = null; // { text, timer }
    this._applyDifficulty();
    this._resetRound();
  }

  /** Put the frog back at the start (after a death or a completed level). */
  _resetRound() {
    this.player.reset();
    this.bestRow = this.player.row; // furthest-up row reached this round, for scoring
  }

  _applyDifficulty() {
    const multiplier = 1 + (this.level - 1) * RULES.speedIncreasePerLevel;
    for (const lane of this.lanes) lane.setSpeedMultiplier(multiplier);
  }

  // ---- update ----------------------------------------------------------------

  /**
   * Advance the state machine by `dt` seconds.
   * @param {number} dt Time since the previous frame, in seconds.
   */
  update(dt) {
    this._step(dt);
    this.input.endFrame(); // always last: forget this frame's "just pressed" keys
  }

  _step(dt) {
    if (this.input.wasPressed(...KEYS.debug)) this.showDebug = !this.showDebug;

    if (this.banner) {
      this.banner.timer -= dt;
      if (this.banner.timer <= 0) this.banner = null;
    }

    switch (this.state) {
      case State.TITLE:
        for (const lane of this.lanes) lane.update(dt); // cars drive behind the title
        this._playMenuSelectionForArrowKey();
        const titleItemCount = this._overlay().items.length;
        if (this.menuSelection === 0 && this.input.wasPressed('ArrowLeft')) this._changeTheme(-1);
        if (this.menuSelection === 0 && this.input.wasPressed('ArrowRight')) this._changeTheme(1);
        if (this.input.wasPressed('ArrowUp')) {
          this.menuSelection = (this.menuSelection + titleItemCount - 1) % titleItemCount;
        } else if (this.input.wasPressed('ArrowDown')) {
          this.menuSelection = (this.menuSelection + 1) % titleItemCount;
        }
        if (this.input.wasPressed(...KEYS.start)) {
          this._activateMenuSelection();
        }
        return;
      case State.OPTIONS:
        for (const lane of this.lanes) lane.update(dt);
        this._updateOptions();
        return;
      case State.CREDITS:
        for (const lane of this.lanes) lane.update(dt);
        if (this.input.wasPressed(...KEYS.pause) || this.input.wasPressed(...KEYS.start)) {
          this.music.playDigitalClick();
          this.state = State.TITLE;
        }
        return;
      case State.PLAYING:
        return this._updatePlaying(dt);
      case State.DYING:
        return this._updateDying(dt);
      case State.PAUSED:
        this._playMenuSelectionForArrowKey();
        const pauseItemCount = this._overlay().items.length;
        if (this.input.wasPressed('ArrowUp')) {
          this.pauseSelection = (this.pauseSelection + pauseItemCount - 1) % pauseItemCount;
        } else if (this.input.wasPressed('ArrowDown')) {
          this.pauseSelection = (this.pauseSelection + 1) % pauseItemCount;
        }
        if (this.input.wasPressed(...KEYS.start)) {
          this._activatePauseSelection();
        }
        return;
      case State.GAME_OVER:
        if (this.input.wasPressed(...KEYS.restart)) {
          this.music.stopGameOver();
          this.music.play(this.themes[this.themeIndex].name);
        }
        if (this.input.wasPressed(...KEYS.restart)) this.newGame();
        return;
    }
  }

  _updateOptions() {
    if (this.input.wasPressed(...KEYS.pause)) {
      this.music.playDigitalClick();
      this.state = State.TITLE;
      return;
    }

    this._playMenuSelectionForArrowKey();

    const optionCount = this._overlay().items.length;
    if (this.input.wasPressed(...KEYS.up)) {
      this.optionsSelection = (this.optionsSelection + optionCount - 1) % optionCount;
    } else if (this.input.wasPressed(...KEYS.down)) {
      this.optionsSelection = (this.optionsSelection + 1) % optionCount;
    }

    if (this.optionsSelection === 0 || this.optionsSelection === 1) {
      const step = this.input.wasPressed(...KEYS.left) ? -OPTIONS.volumeStep :
        this.input.wasPressed(...KEYS.right) ? OPTIONS.volumeStep : 0;
      if (step) {
        if (this.optionsSelection === 0) {
          this.soundEffectsVolume = Math.max(OPTIONS.minVolume,
            Math.min(OPTIONS.maxVolume, this.soundEffectsVolume + step));
          this.music.setSoundEffectsVolume(this.soundEffectsVolume);
          this.player.soundEffects.setVolume(this.soundEffectsVolume);
        } else {
          this.musicVolume = Math.max(OPTIONS.minVolume,
            Math.min(OPTIONS.maxVolume, this.musicVolume + step));
          this.music.setMusicVolume(this.musicVolume);
        }
      }
    } else if (this.optionsSelection === 2) {
      if (this.input.wasPressed(...KEYS.left) || this.input.wasPressed(...KEYS.right) ||
          this.input.wasPressed(...KEYS.start)) {
        this.controlScheme = this.controlScheme === 'ARROWKEYS' ? 'WASD' : 'ARROWKEYS';
        this.player.controlScheme = this.controlScheme;
        const controlLabel = document.getElementById?.('control-scheme');
        if (controlLabel) controlLabel.textContent = this.controlScheme;
      }
    } else if (this.optionsSelection === 3 && this.input.wasPressed(...KEYS.start)) {
      this.music.playDigitalClick();
      this.state = State.TITLE;
    }
  }

  _setGameHelpVisible(visible) {
    const gameHelp = document.getElementById?.('game-help');
    if (gameHelp) gameHelp.hidden = !visible;
  }

  _playMenuSelectionForArrowKey() {
    if (this.input.wasPressed('ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight')) {
      this.music.playMenuSelection();
    }
  }

  _handleMenuClick(event) {
    if (this.state !== State.TITLE && this.state !== State.PAUSED) return;

    const bounds = this.canvas.getBoundingClientRect?.();
    if (!bounds?.width || !bounds?.height) return;

    const x = (event.clientX - bounds.left) * CANVAS_WIDTH / bounds.width;
    const y = (event.clientY - bounds.top) * CANVAS_HEIGHT / bounds.height;
    const selection = Math.round((y - MENU_LAYOUT.firstItemY) / MENU_LAYOUT.itemSpacing);
    const itemCount = this._overlay().items.length;
    const itemY = MENU_LAYOUT.firstItemY + selection * MENU_LAYOUT.itemSpacing;
    if (selection < 0 || selection >= itemCount ||
        Math.abs(y - itemY) > MENU_LAYOUT.clickVerticalTolerance ||
        Math.abs(x - CANVAS_WIDTH / 2) > MENU_LAYOUT.clickHalfWidth) return;

    if (this.state === State.TITLE) {
      this.menuSelection = selection;
      this._activateMenuSelection();
    } else {
      this.pauseSelection = selection;
      this._activatePauseSelection();
    }
  }

  _activateMenuSelection() {
    if (this.menuSelection === 0) {
      this.music.playGameStart();
      this.newGame();
      this._setGameHelpVisible(true);
    } else {
      this.music.playDigitalClick();
      this.state = this.menuSelection === 1 ? State.OPTIONS : State.CREDITS;
    }
  }

  _activatePauseSelection() {
    this.music.playDigitalClick();
    if (this.pauseSelection === 0) {
      this.state = State.PLAYING;
    } else {
      this.newGame();
      this.menuSelection = 0;
      this.state = State.TITLE;
      this._setGameHelpVisible(false);
    }
  }

  _updatePlaying(dt) {
    if (this.input.wasPressed(...KEYS.pause)) {
      this.pauseSelection = 0;
      this.state = State.PAUSED;
      return;
    }

    this.player.update(dt);
    for (const lane of this.lanes) lane.update(dt);

    // 1. Score for reaching a new row (row numbers shrink as the frog goes up).
    if (this.player.row < this.bestRow) {
      this.score += (this.bestRow - this.player.row) * RULES.stepScore;
      this.bestRow = this.player.row;
    }

    // 2. Did a vehicle hit the frog?
    if (findCollision(this.player, this.vehicles)) {
      this._killPlayer();
      return;
    }

    // 3. Did the frog finish its hop onto the goal row?
    if (this.player.row === GOAL_ROW && !this.player.isHopping) {
      this._completeLevel();
    }
  }

  _updateDying(dt) {
    for (const lane of this.lanes) lane.update(dt); // the road does not stop for a dead frog

    this.deathTimer -= dt;
    if (this.deathTimer > 0) return;

    if (this.lives > 0) {
      this._resetRound();
      this.state = State.PLAYING;
    } else {
      this.state = State.GAME_OVER;
      this.music.playGameOver();
    }
  }

  _killPlayer() {
    this.player.die();
    this.music.playSplat();
    this.lives -= 1;
    this.deathTimer = RULES.deathPauseSeconds;
    this.state = State.DYING;
  }

  _completeLevel() {
    this.score += RULES.goalScore;
    this.level += 1;
    this.banner = { text: `LEVEL ${this.level}`, timer: 1.2 };
    this._applyDifficulty();
    this._resetRound();
  }

  // ---- render ----------------------------------------------------------------

  /** Draw the current world and its HUD. */
  render() {
    const ctx = this.ctx;

    this.background.render(ctx);
    for (const lane of this.lanes) lane.render(ctx);
    this.player.render(ctx); // drawn after traffic so the splat is visible on top

    if (this.showDebug) {
      for (const vehicle of this.vehicles) vehicle.renderDebug(ctx);
      this.player.renderDebug(ctx);
    }

    this.hud.render(ctx, {
      score: this.score,
      lives: this.lives,
      level: this.level,
      banner: this.banner ? this.banner.text : null,
      overlay: this._overlay(),
      fps: this.showDebug ? this.loop.fps : null,
    });
  }

  _overlay() {
    if (this.state === State.TITLE) {
      return {
        type: 'menu',
        title: 'FROGGER',
        items: [`PLAY ${this.themes[this.themeIndex].name.toUpperCase()}`, 'OPTIONS', 'CREDITS'],
        selected: this.menuSelection,
        hint: 'UP / DOWN: SELECT     LEFT / RIGHT: CHANGE MODE     ENTER: CONFIRM',
      };
    }
    if (this.state === State.OPTIONS) {
      return {
        type: 'menu',
        title: 'OPTIONS',
        items: [
          `SOUND EFFECTS: ${this.soundEffectsVolume}%`,
          `MUSIC: ${this.musicVolume}%`,
          `CONTROLS: ${this.controlScheme}`,
          'BACK',
        ],
        selected: this.optionsSelection,
        hint: 'LEFT / RIGHT: ADJUST     ENTER: TOGGLE / SELECT',
      };
    }
    if (this.state === State.CREDITS) {
      return {
        type: 'menu',
        title: 'CREDITS',
        caption: 'Game was made by the following developers:',
        items: ['Yurii Salabai', 'Alina Martyrosian', 'Ammar Bayoun', 'Yusuf Can Erciyas'],
        hint: 'ENTER OR ESC: BACK',
      };
    }
    if (this.state === State.PAUSED) {
      return {
        type: 'menu',
        title: 'PAUSED',
        items: ['CONTINUE HOPPING', 'BACK TO MENU'],
        selected: this.pauseSelection,
        hint: 'UP / DOWN: SELECT     ENTER: CONFIRM',
      };
    }
    if (this.state === State.GAME_OVER) {
      return { title: 'GAME OVER', subtitle: `Score ${this.score}. Press Enter to play again` };
    }
    return null;
  }
}
