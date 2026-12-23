// components/marketing/motion/cinemaCss.ts
//
// The styles of the 3D film (CinematicTour.tsx), scoped to .cinema-*. They
// come with the film itself: a page whose film is still closed carries none of
// them. They never use overflow hidden on an ancestor of the sticky stage.

/** Matches PORTRAIT_QUERY's complement; keep the two in step. The layout, in the CSS and in the scroll driver. */
export const DESKTOP_MEDIA = "(min-width: 900px) and (min-aspect-ratio: 401/500)";

export const CINEMA_CSS = `
.cinema-track{position:relative}
.cinema-film{outline:none}
/* Opened, it comes out of the dark in the place of its poster. */
.cinema-stage,.cinema-hud{animation:cinema-in 600ms var(--ease-enter)}
@keyframes cinema-in{from{opacity:0}}
@media (prefers-reduced-motion: reduce){.cinema-track .cinema-film{display:none!important}}
@media print{.cinema-track .cinema-film{display:none!important}}

/* Film track: 500svh desktop / 400svh portrait (the travel is that minus the 100svh stage). */
.cinema-film{
  --cin-vh:1vh;
  position:relative;isolation:isolate;
  --cin-screen:calc(var(--cin-vh) * 100);
  --cin-travel:calc(var(--cin-vh) * 300);
  /* Where the window stands at the start. Fixed: the scroll moves the parts themselves (openTo). */
  --cin-ix:5vw;--cin-it:calc(var(--cin-vh) * 5);--cin-ib:calc(var(--cin-vh) * 5);
  --cin-s:0.9;--cin-r:6px;
  height:calc(var(--cin-screen) + var(--cin-travel));
}
@supports (height:1svh){.cinema-film{--cin-vh:1svh}}
@media ${DESKTOP_MEDIA}{
  .cinema-film{
    --cin-travel:calc(var(--cin-vh) * 400);
    --cin-fw:min(100vw - 2 * var(--gutter), 1296px, (var(--cin-screen) - 128px) * 16 / 9);
    --cin-ix:calc((100vw - var(--cin-fw)) / 2);
    --cin-it:88px;
    --cin-ib:calc(var(--cin-screen) - 88px - var(--cin-fw) * 9 / 16);
    --cin-s:1;
  }
}

.cinema-stage{position:sticky;top:0;z-index:1;height:var(--cin-screen);overflow:hidden}
.cinema-backdrop{position:absolute;inset:0;background:var(--ground);opacity:0}
.cinema-frame{position:absolute;inset:0;transform-origin:50% 50%}
/* Covers the half pixel of bright film that shines past the dimmed picture's edge while it recedes. */
.cinema-frame::after{content:"";position:absolute;inset:-2px;border:2.5px solid var(--ground)}
.cinema-window{position:absolute;inset:0;overflow:hidden;background:var(--ground);border-radius:var(--cin-r);transform:scale(var(--cin-s))}
@media ${DESKTOP_MEDIA}{
  .cinema-window{border-radius:0;transform:none;clip-path:inset(var(--cin-it) var(--cin-ix) var(--cin-ib) var(--cin-ix) round var(--cin-r))}
}
.cinema-poster{position:absolute;inset:0}
.cinema-poster--landscape{display:none}
@media ${DESKTOP_MEDIA}{
  .cinema-poster--landscape{display:block}
  .cinema-poster--portrait{display:none}
}
.cinema-video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity 400ms linear}
.cinema-video[data-ready="true"]{opacity:1}
.cinema-still{position:absolute;inset:0;opacity:0;transition:opacity 800ms var(--ease-inout);transform-origin:50% 50%}
/* Only the still that shows is pushed in, a little with every frame: without a layer the photo would be drawn anew each time. */
.cinema-still[data-active="true"]{opacity:1;will-change:transform}
.cinema-still__img{object-position:var(--still-focus, 50% 50%)}
@media ${DESKTOP_MEDIA}{.cinema-still__img{object-position:50% 50%}}
.cinema-scrim{position:absolute;inset:0;opacity:0;background:linear-gradient(180deg, rgb(18 11 14 / .3) 0%, rgb(18 11 14 / 0) 20%, rgb(18 11 14 / 0) 66%, rgb(18 11 14 / .5) 100%)}
.cinema-dim{position:absolute;inset:0;opacity:0;background:rgb(18 11 14 / .76)}

/* Everything one reads on the film. The sheet keeps its width and stands inside the window from the
   start; only its transform follows the window's lower edge. Contained (its size is given), so that the running
   figure in it does not have the whole page laid out again. */
.cinema-hud{contain:size layout;position:sticky;top:0;z-index:3;height:var(--cin-screen);margin-top:calc(var(--cin-screen) * -1);pointer-events:none;color:var(--light);font-family:var(--font-montserrat)}
.cinema-hud p{margin:0}
.cinema-sheet{position:absolute;left:5vw;right:5vw;bottom:14px;transform:translate3d(0,calc(var(--cin-ib) * -1),0);display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:16px;padding:14px 18px 16px;border:1px solid rgb(255 255 255 / .14);border-radius:18px;background:rgb(20 12 16 / .84)}
/* The way past the film, in reach for as long as the sheet is there. */
.cinema-skip{position:absolute;right:-1px;bottom:calc(100% + 10px);display:inline-flex;align-items:center;min-height:44px;padding:0 20px;border:1px solid rgb(255 255 255 / .22);border-radius:999px;background:rgb(20 12 16 / .84);color:var(--light);font-size:15px;font-weight:600;line-height:1.3;white-space:nowrap;pointer-events:auto;transition:background-color 200ms ease-out}
.cinema-skip:hover{background:rgb(20 12 16)}
.cinema-sheet[data-on="false"]:not(:focus-within) .cinema-skip{pointer-events:none}
.cinema-sheet[data-on="false"]:focus-within{opacity:1}
.cinema-name{font-family:var(--letters);font-size:28px;font-weight:500;line-height:1.1;white-space:nowrap}
.cinema-name__text{display:inline-block}
.cinema-small{font-size:14px;font-weight:500;line-height:1.35;color:var(--soft)}
.cinema-name + .cinema-small{margin-top:3px}
.cinema-sum{display:flex;flex-direction:column-reverse;justify-content:flex-end;align-items:flex-end;gap:3px;text-align:right;white-space:nowrap}
.cinema-sum__value{font-family:var(--letters);font-size:28px;font-weight:500;line-height:1.1;font-variant-numeric:lining-nums tabular-nums;color:var(--gold-text)}
.cinema-line{grid-column:1 / -1;order:1;height:1px;margin-block:12px 11px;background:var(--line)}
.cinema-line span{display:block;height:2px;margin-top:-.5px;background:var(--gold);transform:scaleX(0);transform-origin:0 50%}
@media (max-width:359px){.cinema-sum .cinema-small{white-space:normal;max-width:7.6em}}
@media (max-width:339px){.cinema-name,.cinema-sum__value{font-size:24px}}
/* Captions: one at a time in one place on the sheet, clear of the price tags in the film. Opacity only: they
   stay in the accessibility tree (they are the film's text alternative). The outgoing one is gone before the
   next one starts (0.2 s out, 0.2 s delay in). */
.cinema-beats{grid-column:1 / -1;order:2;display:grid;align-items:center;min-height:4.35em;font-size:16px;font-weight:500;line-height:1.45}
@media (min-width:700px){.cinema-beats{min-height:1.45em}}
.cinema-beat{grid-area:1 / 1;text-wrap:pretty;opacity:0;transform:translateY(8px);transition:opacity 200ms ease-out,transform 0s linear 200ms}
.cinema-beat[data-on="true"]{opacity:1;transform:none;transition:opacity 500ms var(--ease-enter) 200ms,transform 700ms var(--ease-enter) 200ms}
/* Under the window, until the scroll starts. */
.cinema-cue{position:absolute;left:0;right:0;bottom:calc(var(--cin-vh) * 2.5 - 10px);text-align:center;font-size:14px;font-weight:500;line-height:20px;color:var(--soft)}
@media ${DESKTOP_MEDIA}{
  .cinema-sheet{left:0;right:0;margin-inline:auto;bottom:24px;width:max(calc(var(--cin-fw) - 48px),min(760px,90vw));grid-template-columns:minmax(190px,auto) minmax(0,1fr) minmax(168px,auto);align-items:center;column-gap:0;padding:20px 28px 22px}
  .cinema-name{font-size:30px;line-height:1.05}
  .cinema-sum{gap:4px}
  .cinema-sum__value{font-size:36px;line-height:1}
  .cinema-beats{grid-column:auto;order:0;min-height:3em;padding-inline:clamp(20px, 2.4vw, 36px);margin-inline:clamp(20px, 2.4vw, 36px);border-inline:1px solid var(--line);font-size:17px;line-height:1.5}
  .cinema-beat{max-width:34em}
  .cinema-line{margin-block:18px 0}
  .cinema-cue{bottom:auto;top:calc(var(--cin-screen) - var(--cin-ib) + 20px)}
}
.cinema-fade{transition:opacity 600ms var(--ease-enter),visibility 0s linear 0s}
.cinema-fade[data-on="false"]{opacity:0;visibility:hidden;transition:opacity 300ms ease-out,visibility 0s linear 300ms}
/* The captions on the sheet stay readable for screen readers. */
.cinema-sheet[data-on="false"]{visibility:visible}
/* The total, large, on the dimmed last frame. */
.cinema-stage-end{position:absolute;inset:0;display:grid;place-items:center;padding:24px;text-align:center}
.cinema-stage-end > div{transition:transform 900ms var(--ease-enter)}
.cinema-stage-end[data-on="false"] > div{transform:translateY(16px);transition-duration:300ms}
.cinema-stage-end__pieces{font-size:clamp(1rem, .9rem + .4vw, 1.25rem);font-weight:500;line-height:1.5}
.cinema-stage-end .cinema-stage-end__total{margin-block:.06em .1em;font-family:var(--letters);font-size:clamp(5rem, 3.2rem + 8.6vw, 12rem);font-weight:500;line-height:1;letter-spacing:-.02em;font-variant-numeric:lining-nums;color:var(--gold-text)}
.cinema-stage-end__note{font-size:16px;font-weight:500;line-height:1.5;color:var(--soft)}
`;
