import { AUDIO, OPTIONS } from './config.js';

/** Plays sound effects associated with the player. */
export class SoundEffects {
  /** Create the player's audio effects. */
  constructor() {
    this.jumpSound = new Audio('assets/audio/jump.mp3');
    this.baseVolume = AUDIO.jumpBaseVolume;
    this.volume = OPTIONS.defaultVolume;
    this.setVolume(this.volume);
    this.jumpSound.preload = 'auto';
  }

  /**
   * Set player sound effect volume from 0 to 100.
   * @param {number} volume
   */
  setVolume(volume) {
    this.volume = volume;
    this.jumpSound.volume = this.baseVolume * volume / OPTIONS.maxVolume;
  }

  /** Play the hop sound. */
  playJump() {
    this.jumpSound.currentTime = 0;

    this.jumpSound.play().catch((error) => {
      console.warn('Jump sound could not play:', error);
    });
  }
}
