import { publicAsset } from '../public-asset.js';

export const ducklingArt = publicAsset('/farm/duckling.webp');
export const mallardArt = publicAsset('/farm/mallard-gait.webp');

export function ducklingPose(source = ducklingArt) {
  return `<svg class="farm-sprite" viewBox="0 0 396 402" aria-hidden="true">
    <ellipse class="farm-float-ripple" cx="190" cy="304" rx="91" ry="11"/>
    <svg class="farm-float-body" x="10" y="10" width="376" height="380" viewBox="0 0 376 380">
      <image${source ? ` href="${source}"` : ''} width="958" height="380"/>
    </svg>
    <ellipse class="farm-float-ripple" cx="190" cy="309" rx="100" ry="12"/>
  </svg>`;
}

export function mallardPose(source = mallardArt) {
  const image = `<image${source ? ` href="${source}"` : ''} width="624" height="272"/>`;
  return `<svg class="farm-sprite farm-mallard" viewBox="0 0 320 296" aria-hidden="true">
    <ellipse class="farm-mallard-shadow" cx="169" cy="273" rx="53" ry="6"/>
    <g class="farm-step-foot" data-step-side="far" style="--farm-step-origin: 166px 219px">
      <svg x="155" y="212" width="56" height="54" viewBox="320 0 112 108">${image}</svg>
    </g>
    <g class="farm-step-foot" data-step-side="near" style="--farm-step-origin: 145px 222px">
      <svg x="133" y="214" width="60" height="58" viewBox="320 0 112 108">${image}</svg>
    </g>
    <g class="farm-step-body" style="--farm-step-origin: 155px 220px">
      <svg x="6" y="7" width="308" height="226.19" viewBox="0 0 320 235">${image}</svg>
    </g>
  </svg>`;
}
