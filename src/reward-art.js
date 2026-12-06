import { iconPaths } from './icons.js';
import { worldRewardArt } from './reward-series-art.js';
import { rewardSticker } from './reward-sticker.js';

export function rewardStamp() {
  return '<span class="reward-obtained-stamp" role="img" aria-label="已获得"><svg viewBox="0 0 150 110" aria-hidden="true"><g transform="rotate(30 104 44)" fill="none" stroke="currentColor"><circle cx="104" cy="44" r="43" stroke-width="2.5"/><circle cx="104" cy="44" r="37" stroke-width="1.2"/><path d="m104 24 2.5 5 5.5.8-4 4 .9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-4 5.5-.8Z" fill="currentColor" stroke="none"/><text x="100" y="62" text-anchor="middle" fill="currentColor" stroke="none" font-size="13" font-weight="700" letter-spacing="1">已获得</text></g></svg></span>';
}

export function rewardArt(art, className = '', topicIcon = '') {
  if (art.startsWith('world-')) return worldRewardArt(art, className);
  const tier = art.startsWith('medal-') ? art.slice(6) : null;
  const metals = { bronze: ['#b8794f', '#f3d0a9'], silver: ['#9aa8bc', '#edf5fc'], gold: ['#d6a43b', '#fff0a0'] };
  const metal = metals[tier];
  const mapRoute = 'M28 77q15-28 29-15t31-18';
  const drawings = {
    footprints: '<ellipse cx="43" cy="64" rx="13" ry="23" fill="#edc3c6" transform="rotate(-25 43 64)"/><ellipse cx="78" cy="48" rx="13" ry="23" fill="#b7d2b1" transform="rotate(25 78 48)"/><path d="m40 94 8 8m27-27 9 8" stroke="#d8b56d"/>',
    backpack: '<path d="M30 52q0-26 30-26t30 26v45H30Z" fill="#bfd2b0"/><path d="M47 28v-9h26v9M30 63h60M43 73h34v22H43Z" fill="#edd49a"/><path d="M54 44h12m-6-6v12"/>',
    map: `<path d="m18 32 28-10 28 11 28-10v71L74 104 46 93l-28 10Z" fill="#d2dfbc"/><path d="M46 22v71m28-60v71" stroke="#a6b89a"/><path class="reward-map-route" d="${mapRoute}" stroke="#bc8c9f" stroke-dasharray="3 6"/><g class="reward-map-arrow" transform="translate(88 44)" style="--reward-map-route:path('${mapRoute}')"><path d="m-4-7 7 7-7 7m7-7H-10"/></g>`,
    bookmark: '<path d="M24 40q19-12 36 0 19-12 36 0v59q-19-10-36 0-17-10-36 0Z" fill="#bfd2dd"/><path d="M60 40v59"/><g class="reward-bookmark"><path d="M72 30h13v39l-7-6-6 6Z" fill="#e6b2c6"/></g><path d="M34 55h15m-15 12h15"/>',
    rocket: '<g class="reward-rocket"><path d="M48 80 37 102l23-12 23 12-11-22" fill="#c3b5db"/><path d="M40 74c0-35 20-57 20-57s20 22 20 57l-20 18Z" fill="#bed9de"/><circle cx="60" cy="51" r="11" fill="#fff6d7"/><g class="reward-rocket-flame"><path d="m53 96 7 15 7-15" fill="#eac777"/></g></g><path d="M26 30h10m-5-5v10m62 39h8m-4-4v8" stroke="#d9b85e"/>',
    fairy: '<ellipse cx="38" cy="58" rx="18" ry="28" fill="#cedfc6" transform="rotate(-30 38 58)"/><ellipse cx="82" cy="58" rx="18" ry="28" fill="#dfc8e5" transform="rotate(30 82 58)"/><circle cx="60" cy="41" r="15" fill="#ffe9d0"/><path d="m60 56-17 40h34Z" fill="#eab8c9"/><g class="reward-fairy-wand" stroke="#d1aa55"><path d="M87 83V49"/><path class="reward-wand-tip" d="M81 49h12m-6-6v12"/></g>',
    thinking: '<path d="M43 72c-27-20-10-53 17-53s44 33 17 53l-6 10H49Z" fill="#f3d88f"/><path d="M50 84h20m-19 8h18m-16 8h14M60 82V54m-9-3 9 7 9-7"/><path d="M14 44h8m76 0h8M26 19l6 6m56-6-6 6" stroke="#cfac5b"/>',
    'topic-badge': '<path d="m36 72-6 32 21-9 9 12 10-34m3-3 18 31 1-20 15-2-20-23" fill="#c7b5d9"/><circle cx="60" cy="48" r="33" fill="#bcd5c3"/><path d="M39 36q11-6 21 0 11-6 21 0v28q-11-6-21 0-10-6-21 0Zm21 0v28" fill="#fff8e4"/>',
    bookshelf: '<path d="M24 22v79h74V22M24 60h74M19 102h84" fill="#e2c4a2"/><path d="M34 28h12v28H34Zm16 3h13v25H50Zm20-5 11-3 8 29-12 3Z" fill="#b9cbd9"/><path d="M34 71h15v25H34Zm20-4h11v29H54Zm17 4h14v25H71Z" fill="#c9d4b2"/>',
    blocks: '<path d="M22 75h27v27H22Zm29 0h27v27H51Zm29 0h22v27H80ZM38 46h27v27H38Zm29 0h24v27H67ZM54 17h27v27H54Z" fill="#e7c1c9"/><path d="M22 75h27v27H22Zm45-29h24v27H67Z" fill="#b9cdd9"/><path d="M51 75h27v27H51ZM54 17h27v27H54Z" fill="#d0dbac"/><path d="M61 30h13m-6-6v12M30 87h12"/>',
    signpost: '<path d="M59 20v86" stroke="#ba9674" stroke-width="9"/><path d="M24 26h63l15 14-15 14H24Z" fill="#c6d8b1"/><path d="M96 61H32L17 74l15 14h64Z" fill="#d7c0df"/><path d="m40 46 6-13 6 13m-9-4h6m17-9v13h7q9-6 0-7h-7" stroke="#7a6874"/>',
    sunflower: '<path d="M60 70v35m0-11C39 96 31 82 34 74c16-2 26 10 26 20" fill="#aec593"/><path d="m60 14 8 15 16-6-1 18 17 5-13 13 8 15-19 1-5 18-13-13-16 8-1-19-18-5 14-13-8-16 18 1Z" fill="#e8c15c"/><circle cx="59" cy="53" r="19" fill="#b89463"/><path d="M53 50v2m13-2v2m-14 9q7 6 14 0" stroke="#fff0c1"/>',
    flowerbed: '<path d="M19 80h82l-8 25H27Z" fill="#d4b098"/><path d="M36 81V53m25 28V40m24 41V55" stroke="#8ca378"/><path d="M25 41q11-18 22 0 16 14-1 22-12 14-21-1-15-11 0-21Z" fill="#e5b5ca"/><path d="M50 27q11-18 22 0 16 14-1 22-12 14-21-1-15-11 0-21Z" fill="#ead28c"/><path d="M74 42q11-18 22 0 16 14-1 22-12 14-21-1-15-11 0-21Z" fill="#b7c8e3"/><circle cx="36" cy="50" r="6"/><circle cx="61" cy="36" r="6"/><circle cx="85" cy="51" r="6"/>',
    bunny: '<ellipse cx="43" cy="35" rx="9" ry="22" fill="#fffdf7" transform="rotate(-13 43 35)"/><ellipse cx="76" cy="35" rx="9" ry="22" fill="#fffdf7" transform="rotate(13 76 35)"/><ellipse cx="60" cy="69" rx="32" ry="26" fill="#fffdf7"/><path d="M43 23v17m33-17v17" stroke="#e9abbc" stroke-width="5"/><circle cx="49" cy="65" r="2" fill="#695565"/><circle cx="71" cy="65" r="2" fill="#695565"/><path d="m55 74 5 3 5-3m-5 3v5"/><path d="M35 77h8m34 0h8" stroke="#e9abbc" stroke-width="5"/>',
    seed: `
      <path d="M59 66c7-10 10-21 8-30" stroke="#91aa85"/>
      <path d="M66 46c-12-1-20-9-20-20 13 0 22 8 20 20Z" fill="#b7d0a3"/>
      <path d="M66 38c2-12 11-19 23-19-2 11-11 19-23 19Z" fill="#cbdcb2"/>
      <path d="M63 58c14 2 19 15 11 27-7 11-23 18-35 13-12-4-16-15-10-26 6-11 20-17 34-14Z" fill="#dfb899"/>
      <path d="M63 59c-6 2-10 7-12 13m12-13c-1 6-4 10-8 13" stroke="#9e7c79" stroke-width="2"/>
      <path d="M34 84c2-5 5-8 9-10" stroke="#f4dbc1" stroke-width="2.5"/>`,
    glass: '<path d="m74 75 23 24" stroke="#b891b6" stroke-width="16"/><circle cx="52" cy="51" r="31" fill="#d4e6e7"/><circle cx="52" cy="51" r="22" fill="#f3fcf7"/><g class="reward-glass-content"><path d="m51 37 4 10 10 4-10 4-4 10-4-10-10-4 10-4Z" fill="#eed189" stroke="#d0b66f"/></g>',
    plane: '<g class="reward-plane"><g class="reward-plane-body"><path d="m18 54 88-32-28 80-20-30-22 9 5-27Z" fill="#e8e3f5"/><path d="m18 54 40 18 48-50-65 32m17 18-22 9"/><path d="m21 86-8 8m22 1-6 10" stroke="#d3b26c"/></g></g>',
    mushroom: '<path d="m47 65-5 34c1 11 36 11 37 0l-7-34" fill="#fff2d4"/><path d="M19 63c3-25 19-45 41-45s38 20 41 45c-7 15-76 15-82 0Z" fill="#d99aaf"/><circle cx="43" cy="45" r="7" fill="#fff9ee" stroke="none"/><circle cx="69" cy="33" r="6" fill="#fff9ee" stroke="none"/><circle cx="81" cy="54" r="5" fill="#fff9ee" stroke="none"/><path d="M53 85v2m14-2v2m-13 7q6 6 12 0"/>',
    'rainbow-flower': `
      <path d="M59 68v34m0-8c-9 2-15-2-17-8 8-3 15 1 17 8Z" fill="#a9c39a" stroke="#799675"/>
      <g class="reward-flower-petals">
        <ellipse cx="60" cy="35" rx="11" ry="18" fill="#e8b4bf"/>
        <ellipse cx="60" cy="35" rx="11" ry="18" fill="#edc6ac" transform="rotate(60 60 52)"/>
        <ellipse cx="60" cy="35" rx="11" ry="18" fill="#efda9d" transform="rotate(120 60 52)"/>
        <ellipse cx="60" cy="35" rx="11" ry="18" fill="#c2d3aa" transform="rotate(180 60 52)"/>
        <ellipse cx="60" cy="35" rx="11" ry="18" fill="#b8d1da" transform="rotate(240 60 52)"/>
        <ellipse cx="60" cy="35" rx="11" ry="18" fill="#d1c0df" transform="rotate(300 60 52)"/>
      </g>
      <circle cx="60" cy="52" r="13" fill="#f1db9f"/>
      <path d="M55 50v1m10-1v1m-9 5q4 4 8 0" stroke-width="2"/>`,
    'potted-sapling': `
      <path d="M34 77h52l-6 24H40Z" fill="#a9c5cb"/>
      <path d="M60 76V39m0 20L43 47m17 4 16-13" stroke="#967a62" stroke-width="7"/>
      <path d="M35 53c-11-1-16-11-11-19 2-5 7-7 12-7 1-9 10-14 18-11 5-9 19-10 25-1 8-1 15 5 15 13 9 4 12 14 6 21-6 8-19 8-27 1-9 9-24 9-31 2Z" fill="#b7d29e"/>
      <path d="M38 36q5-5 11-3m23-8q7-2 12 4" stroke="#f1f5d5" stroke-width="4"/>
      <rect x="31" y="72" width="58" height="10" rx="4" fill="#c4dbe0"/>
      <path d="M48 89h24" stroke="#e1eef0" stroke-width="4"/>`,
    'sunny-pot': `
      <path d="M59 68V41m0 17q11-13 23-10c-2 12-11 17-23 17M58 57C47 57 39 50 40 41c11-1 19 6 18 16Z" fill="#abc798" stroke="#789675"/>
      <path d="M54 25c-3-14 15-17 16-4 13-2 17 14 4 17 5 12-11 19-17 7-10 7-22-6-12-13-4-6 2-11 9-7Z" fill="#f1cf7c"/>
      <circle cx="61" cy="34" r="7" fill="#e5a477"/>
      <path d="M29 76h62l-8 26H37Z" fill="#dc9a80"/>
      <rect x="24" y="67" width="72" height="12" rx="5" fill="#edb39a"/>
      <path d="M44 86h32m-29 8h26" stroke="#f8d0b4" stroke-width="3"/>`,
    book: '<path d="M20 39q22-12 40 0 20-12 40 0v59q-20-12-40 0-18-12-40 0Z" fill="#b4cdd2"/><path d="M60 39v59m-29-45 17 0m25 0h15m-57 12h17m25 0h15"/><g class="reward-book-moon"><path d="M85 15c-11 1-18 12-12 22 6 9 19 9 25 1-16 4-25-14-13-23Z" fill="#f0d387" stroke="#c4aa6d"/></g>',
    tent: '<path d="m57 33 47 64H17Z" fill="#ead0a2"/><path d="m57 33 22 64H35Z" fill="#b3ccd1"/><path d="m57 52 10 45H46Z" fill="#fff5e6"/><g class="reward-tent-star"><path d="m89 15 3 7 8 2-7 4 1 8-6-5-7 3 3-8-5-5 8 0Z" fill="#edd68b"/></g><path d="M20 109h88" stroke="#a7bd90"/>',
    medal: '<path d="m40 70-9 34 21-8 9 13 9-38m-8 2 17 35 7-16 19-2-22-30" fill="#d3b7d7"/><circle cx="60" cy="48" r="34" fill="#f0d694"/><circle cx="60" cy="48" r="25" stroke="#c2a466"/><path d="m60 28 6 13 15 2-11 11 3 15-13-7-13 7 3-15-11-11 15-2Z" fill="#fff5d6"/>',
    compass: '<circle cx="60" cy="62" r="36" fill="#c7ddd4"/><circle cx="60" cy="62" r="27" fill="#fffaf0"/><g class="reward-compass-needle"><path d="m75 41-9 29-21 13 9-29Z" fill="#d4b0ca"/><path d="m75 41-21 13 12 16Z" fill="#e9b8b5"/></g><path d="M60 17v8m-7-9h14"/>',
    pinwheel: '<path d="M60 56v48" stroke="#b69d75" stroke-width="6"/><g class="reward-pinwheel-blades"><path d="M60 56 29 20h31Z" fill="#d9bfdf"/><path d="m60 56 36-31v31Z" fill="#edc4cf"/><path d="m60 56 31 36H60Z" fill="#f0d594"/><path d="M60 56 24 87V56Z" fill="#b9d2b0"/></g><circle cx="60" cy="56" r="6" fill="#fffaf0"/>',
    house: `
      ${[0, .9, 1.8].map(delay => `<path class="reward-chimney-smoke" style="--smoke-delay:${delay}s" d="M83 24c-3-2-1-6 2-6 0-4 7-4 8 0 4-1 6 4 3 6-2 2-11 2-13 0Z" fill="#fff" stroke="#c9bdc9" stroke-width="1.3"/>`).join('')}
      <path d="M84 46V26h10v20" fill="#cfa295"/><path d="M82 24h14v5H82Z" fill="#e4baab"/>
      <path d="M28 54h65v50H28Z" fill="#e8d4b5"/><path d="M17 57 60 20l44 37Z" fill="#b6cbb1"/>
      <path d="M50 103V78q0-15 19-10 8 1 8 10v25" fill="#c9b0cc"/><path d="M38 66h12v14H38Z" fill="#f4efd6"/><path d="M42 67v12m-4-6h12"/>`,
  };
  const milestone = art.match(/^thinking-(\d+)$/)?.[1];
  const subject = art.startsWith('topic-') ? art.slice(6) : null;
  const subjectSymbols = {
    chinese: drawings['topic-badge'],
    math: '<path d="m36 72-6 32 21-9 9 12 10-34m3-3 18 31 1-20 15-2-20-23" fill="#aec9d9"/><circle cx="60" cy="48" r="33" fill="#d7e6f0"/><rect x="42" y="24" width="36" height="49" rx="7" fill="#fff8dc"/><path d="M49 34h22m-23 13h9m-4-4v8m11-4h7M48 61h9m7-3 7 7m0-7-7 7"/>',
    english: '<path d="m36 72-6 32 21-9 9 12 10-34m3-3 18 31 1-20 15-2-20-23" fill="#d6bdcc"/><circle cx="60" cy="48" r="33" fill="#ead9ed"/><path d="m40 60 9-25 9 25m-15-9h12m9-16v25h9q12-6 0-13 12-6 0-12Z" fill="#fff6d5"/>',
  };
  const topicColors = { chinese: ['#c7b5d9', '#bcd5c3'], math: ['#aec9d9', '#d7e6f0'], english: ['#d6bdcc', '#ead9ed'] };
  const topicDrawing = topicIcon && topicColors[subject] ? `<path d="m36 72-6 32 21-9 9 12 10-34m3-3 18 31 1-20 15-2-20-23" fill="${topicColors[subject][0]}"/><circle cx="60" cy="48" r="33" fill="${topicColors[subject][1]}"/><g class="reward-topic-icon" data-icon="${topicIcon}" transform="translate(39 27) scale(1.75)" fill="none" stroke-width="1.8">${iconPaths(topicIcon)}</g>` : '';
  const milestoneDrawing = milestone ? `${drawings.thinking}<rect x="33" y="86" width="54" height="22" rx="10" fill="#d8c4df"/><text x="60" y="101" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="#745c7c" stroke="none">${milestone}</text>` : '';
  const medalDrawing = metal ? `<path d="m35 20 13 41h24l13-41H68l-8 24-8-24Z" fill="${tier === 'gold' ? '#c394b2' : '#adc5d0'}"/><circle cx="60" cy="74" r="32" fill="${metal[0]}"/><circle cx="60" cy="74" r="24" fill="${metal[1]}"/><path d="m60 57 5 11 12 2-9 9 2 12-10-6-10 6 2-12-9-9 12-2Z" fill="${metal[0]}"/><path d="M23 67q-9 16 9 29m65-29q9 16-9 29" stroke="${metal[0]}" stroke-width="4"/>` : '';
  return rewardSticker(medalDrawing || milestoneDrawing || topicDrawing || subjectSymbols[subject] || drawings[art] || drawings.medal,
    `${className} ${metal ? `medal-art ${tier}` : ''}`, metal?.[1]);
}
