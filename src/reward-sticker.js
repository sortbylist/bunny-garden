export function rewardSticker(drawing, className, background = '#fffaf0') {
  return `<svg class="reward-art ${className}" viewBox="0 0 120 120" aria-hidden="true"><rect x="7" y="7" width="106" height="106" rx="30" fill="${background}" stroke="#fff" stroke-width="7"/><g fill="none" stroke="#786272" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">${drawing}</g></svg>`;
}
