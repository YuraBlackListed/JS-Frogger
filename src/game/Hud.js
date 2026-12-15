import { CANVAS_HEIGHT, CANVAS_WIDTH, HUD_CONFIG, MENU_LAYOUT, TILE_SIZE } from './config.js';

/**
 * Hud (heads-up display)
 * ---------------------------------------------------------------------------
 * Draws score, level, remaining lives and overlay messages. It only DISPLAYS
 * values handed to it and owns no game state.
 */
export class Hud {
  /** @param {HTMLImageElement} frogImage Used to draw one frog icon per life. */
  constructor(frogImage) {
    this.frogImage = frogImage;
    this.frameSize = frogImage.height; // frames are square; frame 0 = idle
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} info
   * @param {number} info.score
   * @param {number} info.lives
   * @param {number} info.level
   * @param {string|null} info.banner   Short message in the middle (e.g. "LEVEL 2").
   * @param {{title:string, subtitle:string}|null} info.overlay  Full-screen message.
   * @param {number|null} info.fps      Shown only when not null (debug mode).
   */
  render(ctx, { score, lives, level, banner, overlay, fps }) {
    const barY = TILE_SIZE / 2; // the top bar sits on the hedge row

    // Dark see-through strip behind the top bar, so the text stays readable on any background.
    ctx.fillStyle = HUD_CONFIG.colors.topBar;
    ctx.fillRect(0, 0, CANVAS_WIDTH, TILE_SIZE);
    this._text(ctx, `SCORE ${String(score).padStart(5, '0')}`, HUD_CONFIG.leftPadding, barY);
    this._text(ctx, `LEVEL ${level}`, CANVAS_WIDTH / 2, barY, { align: 'center' });

    const icon = HUD_CONFIG.lifeIconSize;
    for (let i = 0; i < lives; i++) {
      const x = CANVAS_WIDTH - HUD_CONFIG.leftPadding -
        (i + 1) * (icon + HUD_CONFIG.lifeIconGap) + HUD_CONFIG.lifeIconGap;
      ctx.drawImage(this.frogImage, 0, 0, this.frameSize, this.frameSize, x, barY - icon / 2, icon, icon);
    }

    if (fps !== null) {
      this._text(ctx, `${Math.round(fps)} FPS  (H: hitboxes)`, HUD_CONFIG.debugLeft,
        CANVAS_HEIGHT - HUD_CONFIG.debugBottom, { size: HUD_CONFIG.debugTextSize });
    }

    if (banner) {
      this._text(ctx, banner, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2,
        { size: HUD_CONFIG.bannerTextSize, align: 'center' });
    }

    if (overlay) {
      ctx.fillStyle = HUD_CONFIG.colors.overlay;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      if (overlay.type === 'menu') {
        this._renderMenu(ctx, overlay);
        return;
      }
      this._text(ctx, overlay.title, CANVAS_WIDTH / 2,
        CANVAS_HEIGHT / 2 + HUD_CONFIG.overlayTitleOffset,
        { size: HUD_CONFIG.overlayTitleSize, align: 'center' });
      this._text(ctx, overlay.subtitle, CANVAS_WIDTH / 2,
        CANVAS_HEIGHT / 2 + HUD_CONFIG.overlaySubtitleOffset,
        { size: HUD_CONFIG.overlaySubtitleSize, align: 'center' });
      if (overlay.hint) {
        this._text(ctx, overlay.hint, CANVAS_WIDTH / 2,
          CANVAS_HEIGHT / 2 + HUD_CONFIG.overlayHintOffset,
          { size: HUD_CONFIG.overlayHintSize, align: 'center', color: HUD_CONFIG.colors.muted });
      }
      if (overlay.option) {
        this._text(ctx, overlay.option, CANVAS_WIDTH / 2,
          CANVAS_HEIGHT / 2 + HUD_CONFIG.overlayOptionOffset,
          { size: HUD_CONFIG.overlayOptionSize, align: 'center', color: HUD_CONFIG.colors.selected });
      }
    }
  }

  _renderMenu(ctx, overlay) {
    this._text(ctx, overlay.title, CANVAS_WIDTH / 2, MENU_LAYOUT.titleY,
      { size: HUD_CONFIG.menuTitleSize, align: 'center' });

    if (overlay.caption) {
      this._text(ctx, overlay.caption, CANVAS_WIDTH / 2, MENU_LAYOUT.captionY,
        { size: HUD_CONFIG.menuCaptionSize, align: 'center' });
    }

    const firstItemY = overlay.caption ? MENU_LAYOUT.captionFirstItemY : MENU_LAYOUT.firstItemY;
    const itemSpacing = overlay.caption ? MENU_LAYOUT.captionItemSpacing : MENU_LAYOUT.itemSpacing;
    overlay.items.forEach((item, index) => {
      const selected = index === overlay.selected;
      this._text(ctx, `${selected ? '▶ ' : ''}${item}${selected ? ' ◀' : ''}`,
        CANVAS_WIDTH / 2, firstItemY + index * itemSpacing, {
          size: overlay.caption ? HUD_CONFIG.menuCaptionItemSize : HUD_CONFIG.menuItemSize,
          align: 'center',
          color: selected ? HUD_CONFIG.colors.selected : HUD_CONFIG.colors.text,
        });
    });

    if (overlay.footer) {
      this._text(ctx, overlay.footer, CANVAS_WIDTH / 2, MENU_LAYOUT.footerY,
        { size: HUD_CONFIG.menuFooterSize, align: 'center', color: HUD_CONFIG.colors.muted });
    }
    if (overlay.hint) {
      this._text(ctx, overlay.hint, CANVAS_WIDTH / 2, MENU_LAYOUT.hintY,
        { size: HUD_CONFIG.menuHintSize, align: 'center', color: HUD_CONFIG.colors.muted });
    }
  }

  /** Draw styled text with a drop shadow for readability. */
  _text(ctx, text, x, y, {
    size = HUD_CONFIG.topBarTextSize,
    align = 'left',
    color = HUD_CONFIG.colors.text,
  } = {}) {
    ctx.font = `bold ${size}px ${HUD_CONFIG.font}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = HUD_CONFIG.colors.shadow;
    ctx.fillText(text, x + HUD_CONFIG.textShadowOffset, y + HUD_CONFIG.textShadowOffset);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }
}
