import { AUDIO, OPTIONS } from './config.js';

/** Plays themed background tracks and Frogger's sound effects. */
export class Music {
  /** Create audio elements for the available themes and effects. */
  constructor() {
    this.tracks = {
      Classic: new Audio('assets/audio/classic.mp3'),
      Christmas: new Audio('assets/audio/christmas.mp3'),
    };

    this.currentTrack = null;
    this.splat = new Audio('assets/audio/splat.mp3');
    this.splatBaseVolume = AUDIO.splatBaseVolume;
    this.digitalClick = new Audio('assets/audio/digital-click.mp3');
    this.digitalClickBaseVolume = AUDIO.digitalClickBaseVolume;
    this.gameStart = new Audio('assets/audio/game-start.mp3');
    this.gameStartBaseVolume = AUDIO.gameStartBaseVolume;
    this.menuSelection = new Audio('assets/audio/menu-selection.mp3');
    this.menuSelectionBaseVolume = AUDIO.menuSelectionBaseVolume;
    this.gameOver = new Audio('assets/audio/gameover.mp3');
    this.gameOverBaseVolume = AUDIO.gameOverBaseVolume;
    this.gameOver.loop = false;

    for (const audio of Object.values(this.tracks)) {
      audio.loop = true;
      audio.volume = AUDIO.musicBaseVolume * OPTIONS.defaultVolume / OPTIONS.maxVolume;
    }
    this.musicVolume = OPTIONS.defaultVolume;
    this.soundEffectsVolume = OPTIONS.defaultVolume;
  }

  /**
   * Set background music volume from 0 to 100.
   * @param {number} volume
   */
  setMusicVolume(volume) {
    this.musicVolume = volume;
    for (const audio of Object.values(this.tracks)) {
      audio.volume = AUDIO.musicBaseVolume * volume / OPTIONS.maxVolume;
    }
  }

  /**
   * Set sound effect volume from 0 to 100.
   * @param {number} volume
   */
  setSoundEffectsVolume(volume) {
    this.soundEffectsVolume = volume;
    this.splat.volume = this.splatBaseVolume * volume / 100;
    this.gameOver.volume = this.gameOverBaseVolume * volume / 100;
    this.digitalClick.volume = this.digitalClickBaseVolume * volume / 100;
    this.gameStart.volume = this.gameStartBaseVolume * volume / 100;
    this.menuSelection.volume = this.menuSelectionBaseVolume * volume / 100;
  }

  /**
   * Play the named theme's looping track.
   * @param {string} theme
   */
  play(theme) {
    const nextTrack = this.tracks[theme];

    if (!nextTrack) return;

    if (this.currentTrack !== nextTrack) {
      this.stop();
      this.currentTrack = nextTrack;
    }

    this.currentTrack.play().catch((error) => {
      console.warn('Music could not play:', error);
    });
  }

  /** Play the player-death sound. */
  playSplat() {
    this.splat.currentTime = 0;
    this.splat.play().catch((error) => {
      console.warn('Splat could not play:', error);
    });
  }

  /** Play the menu confirmation sound. */
  playDigitalClick() {
    this._playEffect(this.digitalClick, 'Digital click');
  }

  /** Play the game-start sound. */
  playGameStart() {
    this._playEffect(this.gameStart, 'Game start');
  }

  /** Play the menu navigation sound. */
  playMenuSelection() {
    this._playEffect(this.menuSelection, 'Menu selection');
  }

  _playEffect(audio, name) {
    audio.currentTime = 0;
    audio.play().catch((error) => {
      console.warn(`${name} sound could not play:`, error);
    });
  }

  /** Stop background music and play the game-over sound. */
  playGameOver() {
    this.stop();
    this.gameOver.currentTime = 0;
    this.gameOver.play().catch((error) => {
      console.warn('Game Over sound could not play:', error);
    });
  }

  /** Stop and rewind the game-over sound. */
  stopGameOver() {
    this.gameOver.pause();
    this.gameOver.currentTime = 0;
  }

  /** Stop and rewind the active background track. */
  stop() {
    if (this.currentTrack) {
      this.currentTrack.pause();
      this.currentTrack.currentTime = 0;
      this.currentTrack = null;
    }
  }
}
