import './farm.css';
import './farm-motion.css';
import './farm-tadpole.js';
import { publicAsset } from '../public-asset.js';
import { icon } from '../icons.js';
import { farmHabitats, farmHabitatById, farmSpecies, farmSpeciesById, farmCareLabel, farmCareCost, farmGrowth, farmTotalCare } from './farm.js';
import { frogPoses, frogPoseArt } from './frog-poses.js';
import { ducklingArt, ducklingPose, mallardArt, mallardPose } from './duck-motion.js';

export const farmDebugEnabled = import.meta.env.DEV;

const art = id => publicAsset(`/farm/${id}.webp`);
const portrait = stage => `<img src="${art(stage.id)}" alt="" draggable="false">`;
const progressBar = (label, value, max) => `<progress aria-label="${label}" value="${value}" max="${max}"></progress>`;
const duration = 4400;
const noticeDuration = 3000;
const mapPreviews = [
  { name: '花田与菜地', art: 'flower-field' },
  { name: '林地', art: 'woodland' },
];
const guideStatuses = { all: '全部', available: '可领养', adopted: '已领养' };
const poseSheets = {
  'young-frog': { source: frogPoseArt, render: frogPoses },
  duckling: { source: ducklingArt, render: ducklingPose },
  mallard: { source: mallardArt, render: mallardPose },
};
const stageArt = stage => poseSheets[stage.id]?.source ?? art(stage.id);
const stageX = (stage, entry) => (stage.area * 100 + stage.x) / entry.areas.length;
const interpolate = (from, to, progress) => from + (to - from) * progress;
function easeProgress(progress, start, end) {
  const fraction = Math.max(0, Math.min(1, (progress - start) / (end - start)));
  return fraction * fraction * (3 - 2 * fraction);
}

function bindPan(strip) {
  let drag;
  let suppressClick = false;
  strip.addEventListener('pointerdown', event => {
    suppressClick = false;
    if (event.pointerType === 'mouse' && event.button === 0) {
      drag = { id: event.pointerId, x: event.clientX, left: strip.scrollLeft };
    }
  });
  strip.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId || !event.buttons) return;
    const delta = drag.x - event.clientX;
    if (!suppressClick && Math.abs(delta) < 5) return;
    if (!suppressClick) {
      suppressClick = true;
      strip.setPointerCapture(event.pointerId);
      strip.dataset.dragging = '';
    }
    strip.scrollLeft = drag.left + delta;
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave']) {
    strip.addEventListener(name, () => {
      if (name === 'pointerleave' && drag && strip.hasPointerCapture(drag.id)) return;
      drag = null;
      delete strip.dataset.dragging;
    });
  }
  strip.addEventListener('click', event => {
    if (suppressClick && event.detail) event.stopImmediatePropagation();
    suppressClick = false;
  }, true);
  strip.addEventListener('wheel', event => {
    if (event.ctrlKey || event.deltaX || !event.deltaY || strip.scrollWidth <= strip.clientWidth) return;
    event.preventDefault();
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? strip.clientWidth : 1;
    strip.scrollLeft += event.deltaY * scale;
  }, { passive: false });
}

function progressLabel(species, next, progress) {
  return species.kind === 'animal'
    ? `已喂 ${progress} / ${next.care} 份，还差 ${next.care - progress} 份`
    : `已浇水 ${progress} / ${next.care} 次，还差 ${next.care - progress} 次`;
}

export function createFarmView({ button, escape, account, commit, motionEnabled, dialog, openDialog, closeDialog }) {
  let root;
  let page = 'map';
  let habitatId;
  let selectedId;
  let guideScope;
  let guideFilter;
  let guideScroll;
  let cancelGrowth;
  let hoveredResident;
  let hoverTimeout;
  let careTimeout;
  let careMotionTimeout;
  let actionHintTimeout;
  let noticeTimeout;
  let carePosition = 0;
  let mapPosition = 0;
  const habitatPositions = new Map();
  const action = (name, label, symbol = '', className = 'farm-button', attributes = '') =>
    button(`farm-${name}`, label, symbol, className, attributes);
  const go = (name, id, label, symbol, className) =>
    action(name, label, symbol, className, `data-id="${id}"`);
  const speciesHere = () => farmSpecies.filter(species => species.habitat === habitatId);
  const habitat = () => farmHabitatById.get(habitatId);
  const canAnimate = () => motionEnabled() && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const strip = () => root?.querySelector('.farm-strip');
  const position = () => strip()?.scrollLeft ?? 0;
  const guideIsOpen = () => dialog.open && dialog.classList.contains('farm-book-dialog');
  const sceneCreature = id => root.querySelector(`.farm-creature[data-id="${id}"]`);
  const careControls = () => sceneCreature(selectedId)?.querySelector('.farm-care');
  const careHasKeyboardFocus = () => document.activeElement?.matches(':focus-visible') && careControls()?.contains(document.activeElement);
  const resize = new ResizeObserver(() => { if (selectedId) placeCare(); });

  function figure(stage) {
    const attributes = `class="farm-figure" data-form="${stage.id}"${stage.idle ? ` data-idle="${stage.idle}"` : ''}`;
    if (stage.idle === 'tail') {
      return `<farm-tadpole ${attributes}>${portrait(stage)}<canvas aria-hidden="true"></canvas></farm-tadpole>`;
    }
    const sheet = poseSheets[stage.id];
    return `<span ${attributes}>${sheet ? sheet.render() : portrait(stage)}</span>`;
  }

  function dispose() {
    cancelGrowth?.();
    resetResidentHover();
    clearTimeout(careTimeout);
    clearTimeout(careMotionTimeout);
    clearTimeout(actionHintTimeout);
    clearTimeout(noticeTimeout);
    selectedId = null;
    resize.disconnect();
    habitatPositions.clear();
    mapPosition = 0;
    root = null;
  }

  function mount(main, left) {
    if (root) {
      main.append(root);
      root.dataset.motion = motionEnabled() ? 'on' : 'off';
      strip().scrollLeft = left;
      return;
    }
    root = document.createElement('div');
    root.className = 'farm-page farm-view';
    main.append(root);
    resize.observe(root);
    habitatId = farmHabitats[0].id;
    selectedId = null;
    showMap();
  }

  function notice(text) {
    const status = root.querySelector('.farm-status');
    clearTimeout(noticeTimeout);
    for (const animation of status.getAnimations()) animation.cancel();
    status.textContent = text;
    const fade = canAnimate() ? status.animate([
      { opacity: 1 },
      { opacity: 1, offset: .9 },
      { opacity: 0 },
    ], { duration: noticeDuration, fill: 'forwards' }) : null;
    noticeTimeout = setTimeout(() => {
      status.textContent = '';
      fade?.cancel();
    }, noticeDuration);
  }

  function show(content) {
    clearTimeout(noticeTimeout);
    root.dataset.motion = motionEnabled() ? 'on' : 'off';
    root.innerHTML = `<div class="farm-content">${content}
      ${page === 'habitat' ? action('map', '返回', 'chevron', 'farm-button farm-scene-back', 'aria-label="返回农场地图"') : ''}
      <div class="farm-scene-actions">
        ${farmDebugEnabled && page === 'habitat' ? action('reset', '重置', '', 'farm-button', 'aria-label="重置栖息地"') : ''}
        ${action('guide', '图鉴', 'book', 'farm-guide-button')}
      </div>
      <p class="farm-status" role="status"></p></div>`;
    bindPan(strip());
  }

  function showMap(focusId) {
    page = 'map';
    resetResidentHover();
    clearCare();
    const cover = entry => `<img src="${art(entry.art)}" alt="" draggable="false"><span>${entry.name}</span>`;
    show(`<div class="farm-map farm-strip" tabindex="0" aria-label="农场地图，可左右浏览">
      ${farmHabitats.map(entry => go('enter', entry.id, cover(entry), '', 'farm-map-stop')).join('')}
      ${mapPreviews.map(entry => `<button type="button" class="farm-map-stop" disabled>${cover(entry)}</button>`).join('')}
    </div>`);
    strip().scrollLeft = mapPosition;
    if (focusId) strip().querySelector(`[data-id="${focusId}"]`)?.focus({ preventScroll: true });
  }

  function habitatScene(entry, replay) {
    return `<div class="farm-scene farm-strip" data-habitat="${entry.id}" tabindex="0" aria-label="${entry.name}，可左右浏览">
        <div class="farm-world" style="--scene-ratio:${entry.areas.length}">
          <div class="farm-panorama" style="--habitat-image:url('${art(entry.art)}')">${residents(entry, replay)}</div>
        </div>
      </div>`;
  }

  function showHabitat({ hint = false } = {}) {
    page = 'habitat';
    resetResidentHover();
    clearCare();
    show(habitatScene(habitat()));
    const viewport = strip();
    viewport.scrollLeft = habitatPositions.get(habitatId) ?? 0;
    bindResidentHover(viewport);
    let lastPosition = viewport.scrollLeft;
    viewport.addEventListener('scroll', () => {
      if (lastPosition === viewport.scrollLeft) return;
      lastPosition = viewport.scrollLeft;
      resetResidentHover();
      if (selectedId && !cancelGrowth && viewport.scrollLeft !== carePosition) clearCare();
    });
    viewport.addEventListener('click', event => {
      if (cancelGrowth || event.target.closest('button')) return;
      resetResidentHover();
      clearCare();
    });
    if (hint && viewport.scrollWidth > viewport.clientWidth) showPanHint(viewport);
  }

  function showPanHint(viewport) {
    const hint = document.createElement('p');
    hint.className = 'farm-pan-hint';
    hint.innerHTML = `${icon('arrow-left-right')}左右滑动`;
    hint.setAttribute('aria-hidden', 'true');
    viewport.after(hint);
    const start = viewport.scrollLeft;
    const onScroll = () => {
      if (viewport.scrollLeft !== start) dismiss(false);
    };
    const timeout = setTimeout(() => dismiss(true), 3300);
    const dismiss = fade => {
      clearTimeout(timeout);
      viewport.removeEventListener('scroll', onScroll);
      if (fade && hint.isConnected && canAnimate()) {
        hint.animate({ opacity: [1, 0] }, 200).onfinish = () => hint.remove();
      } else {
        hint.remove();
      }
    };
    viewport.addEventListener('scroll', onScroll);
  }

  const creaturePosition = (stage, entry) => `--x:${stageX(stage, entry)}%;--y:${stage.y}%`;
  const creatureName = (species, stage) => `${species.name}（${stage.name}）`;
  const careIcon = species => species.kind === 'plant' ? 'wateringCan' : 'paw';

  function creature(species, stage, entry, unadopted = false, replay = false) {
    const mature = !unadopted && stage === species.stages.at(-1);
    const name = mature ? species.name : creatureName(species, stage);
    const guideMark = icon('book', 'farm-guide-mark');
    const guideLabel = mature ? `aria-label="${name}，已完全长大，打开图鉴"` : '';
    const canCare = !unadopted && !mature && !replay;
    const bodyLabel = unadopted ? `查看${name}的领养提示` : mature ? `查看${name}的成长状态` : `照料${name}`;
    const body = action('select-body', figure(stage), '', 'farm-resident-body',
      `data-id="${species.id}" aria-label="${bodyLabel}" ${canCare ? 'aria-expanded="false"' : ''} ${replay ? 'tabindex="-1"' : ''}`);
    return `<div class="farm-creature" data-id="${species.id}" data-stage="${stage.id}" ${unadopted ? 'data-unadopted' : ''} ${mature ? 'data-mature' : ''} style="${creaturePosition(stage, entry)}">
      <div class="farm-actor">
        ${body}
        ${replay ? '' : `${action('guide-species', `${name}${guideMark}`, '', 'farm-resident-name farm-scene-label', `data-id="${species.id}" aria-haspopup="dialog" ${guideLabel}`)}
          <div class="farm-resident-actions">
            ${unadopted ? go('adopt', species.id, `领养（${species.price} 星）`, 'sprout', 'farm-scene-label farm-adopt') : ''}
            <div class="farm-care"></div>
          </div>`}
      </div>
    </div>`;
  }

  function residents(entry, replay) {
    const { farm } = account();
    return farmSpecies.filter(species => species.habitat === entry.id).map(species => {
      const { adoption, stage } = farmGrowth(farm, species);
      const displayed = species === replay?.species ? replay.from : stage;
      return creature(species, displayed, entry, !adoption, Boolean(replay));
    }).join('');
  }

  function updateResidents() {
    resetResidentHover();
    root.querySelector('.farm-panorama').innerHTML = residents(habitat());
  }

  function resetResidentHover() {
    clearTimeout(hoverTimeout);
    hoveredResident?.removeAttribute('data-hovered');
    hoveredResident = null;
  }

  function scheduleHoverCare() {
    clearTimeout(hoverTimeout);
    const resident = hoveredResident;
    if (!resident?.querySelector('.farm-resident-body[aria-expanded]')) return;
    if (resident.dataset.id === selectedId) {
      keepCareOpen();
      return;
    }
    hoverTimeout = setTimeout(() => {
      if (resident.dataset.id === selectedId || dialog.open || cancelGrowth || !resident.isConnected || careHasKeyboardFocus()) return;
      showCare(farmSpeciesById.get(resident.dataset.id), '', { focus: false });
    }, 200);
  }

  function bindResidentHover(viewport) {
    const onHover = event => {
      if (event.pointerType !== 'mouse' || event.buttons || dialog.open || cancelGrowth || viewport.hasAttribute('data-dragging')) return;
      const target = event.type === 'pointerover' ? event.target : event.relatedTarget;
      const resident = target instanceof Element && viewport.contains(target) ? target.closest('.farm-creature') : null;
      if (resident === hoveredResident) return;
      const previous = hoveredResident;
      resetResidentHover();
      if (previous?.dataset.id === selectedId && careControls()?.querySelector('.farm-care-row')) keepCareOpen(450);
      if (!resident) return;
      hoveredResident = resident;
      resident.dataset.hovered = '';
      scheduleHoverCare();
    };
    viewport.addEventListener('pointerover', onHover);
    viewport.addEventListener('pointerout', onHover);
    viewport.addEventListener('pointerdown', () => clearTimeout(hoverTimeout));
    viewport.addEventListener('focusout', event => {
      const controls = careControls();
      if (cancelGrowth || !controls?.querySelector('.farm-care-row') || !controls.contains(event.target) || controls.contains(event.relatedTarget)) return;
      if (hoveredResident?.dataset.id !== selectedId) keepCareOpen(450);
      scheduleHoverCare();
    });
  }

  function selectCreature(id) {
    if (selectedId !== id) clearCare();
    selectedId = id;
    const selected = sceneCreature(id);
    selected.dataset.selected = '';
    return selected;
  }

  function setResidentPlaybackRate(resident, rate) {
    const figure = resident.querySelector('.farm-figure');
    for (const animation of figure.getAnimations({ subtree: true })) {
      if (animation.effect?.getTiming().iterations === Infinity) animation.updatePlaybackRate(rate);
    }
  }

  function clearCare() {
    clearTimeout(careTimeout);
    clearTimeout(careMotionTimeout);
    clearTimeout(actionHintTimeout);
    if (!selectedId) return;
    const selected = sceneCreature(selectedId);
    const controls = careControls();
    selectedId = null;
    if (!selected || !controls) return;
    setResidentPlaybackRate(selected, 1);
    const body = selected.querySelector('.farm-resident-body');
    selected.removeAttribute('data-selected');
    selected.removeAttribute('data-action-hint');
    if (body.hasAttribute('aria-expanded')) body.setAttribute('aria-expanded', 'false');
    if (controls.contains(document.activeElement)) body.focus({ preventScroll: true });
    controls.replaceChildren();
    controls.style.removeProperty('--care-shift');
  }

  function placeCare() {
    const controls = careControls();
    if (!controls?.firstElementChild) return;
    controls.style.removeProperty('--care-shift');
    const { left, right } = controls.getBoundingClientRect();
    const scene = strip().getBoundingClientRect();
    const shift = Math.max(0, scene.left + 14 - left) + Math.min(0, scene.right - 14 - right);
    controls.style.setProperty('--care-shift', `${shift}px`);
  }

  function keepCareOpen(milliseconds = 6000) {
    clearTimeout(careTimeout);
    carePosition = position();
    careTimeout = setTimeout(() => {
      if (careControls()?.querySelector('.farm-care-row') && (hoveredResident?.dataset.id === selectedId || careHasKeyboardFocus())) return;
      clearCare();
    }, milliseconds);
  }

  function showCare(species, message = '', { focus = true } = {}) {
    const selected = selectCreature(species.id);
    selected.removeAttribute('data-action-hint');
    const { adoption, stage, next, progress } = farmGrowth(account().farm, species);
    const panel = careControls();
    const body = selected.querySelector('.farm-resident-body');
    const canCare = adoption && next;
    if (canCare) body.setAttribute('aria-expanded', 'true');
    if (adoption && next && panel.dataset.next !== next.id) {
      const image = new Image();
      image.src = stageArt(next);
    }
    panel.dataset.next = adoption ? next?.id ?? '' : '';
    const care = farmCareLabel(species);
    panel.innerHTML = `${canCare ? `<div class="farm-care-row">
        <div class="farm-care-meter">
          ${progressBar(`${care}进度`, progress, next.care)}<span data-care-count aria-hidden="true">${progress}/${next.care}</span>
        </div>
        ${action('care', care, careIcon(species), 'farm-scene-label', `data-id="${species.id}" data-stage="${stage.id}"`)}
      </div>` : ''}
      ${canCare || message ? `<p class="farm-care-status" role="status">${escape(message)}</p>` : ''}`;
    keepCareOpen();
    placeCare();
    if (!focus) return;
    const focusTarget = canCare ? body : selected.querySelector(adoption ? '.farm-resident-name' : '.farm-adopt');
    focusTarget?.focus({ preventScroll: true });
  }

  function keydown(event) {
    if (event.key !== 'Escape' || dialog.open || cancelGrowth) return;
    resetResidentHover();
    clearCare();
  }

  function showBodyFeedback(species) {
    const { adoption, stage, next } = farmGrowth(account().farm, species);
    const hintDuration = 800;
    if (adoption && next) {
      const selected = sceneCreature(species.id);
      if (selectedId === species.id && careControls()?.querySelector('[data-action="farm-care"]')) {
        selected.dataset.actionHint = '';
        clearTimeout(actionHintTimeout);
        actionHintTimeout = setTimeout(() => selected.removeAttribute('data-action-hint'), hintDuration);
        keepCareOpen();
      } else {
        showCare(species);
      }
      if (canAnimate()) {
        clearTimeout(careMotionTimeout);
        setResidentPlaybackRate(selected, .35);
        careMotionTimeout = setTimeout(() => setResidentPlaybackRate(selected, 1), 4000);
      }
      return;
    }
    const selected = selectCreature(species.id);
    const controls = careControls();
    if (!adoption) {
      controls.replaceChildren();
      selected.dataset.actionHint = '';
      keepCareOpen(hintDuration);
      return;
    }
    const displayTime = 2000;
    controls.innerHTML = `<p class="farm-care-status" role="status">已完全长大：${escape(creatureName(species, stage))}</p>`;
    if (canAnimate()) {
      controls.firstElementChild.animate([{ opacity: 1 }, { opacity: 1, offset: .8 }, { opacity: 0 }], displayTime);
    }
    keepCareOpen(displayTime);
    placeCare();
  }

  function centerCreature(species) {
    const viewport = strip();
    const creature = sceneCreature(species.id);
    viewport.scrollLeft = creature.offsetLeft - viewport.clientWidth / 2;
  }

  function locate(species) {
    if (page === 'map') mapPosition = position();
    else habitatPositions.set(habitatId, position());
    closeDialog();
    habitatId = species.habitat;
    showHabitat();
    centerCreature(species);
    const { adoption, next } = farmGrowth(account().farm, species);
    const resident = sceneCreature(species.id);
    if (adoption && next) showCare(species);
    else resident.querySelector(adoption ? '.farm-resident-name' : '.farm-adopt').focus({ preventScroll: true });
  }

  function guideCard(species, farm) {
    const { adoption, next } = farmGrowth(farm, species);
    const status = adoption ? (next ? '已领养' : '已完全长大') : '可领养';
    return action('species-info', `<span class="farm-form-picture">${figure(species.stages.at(-1))}</span>
      <strong>${escape(species.name)}</strong><span class="farm-card-status">${status}</span>`, '', 'farm-species-card',
    `data-id="${species.id}" aria-label="${escape(species.name)}，${status}"`);
  }

  function guideDetails(species) {
    const growth = farmGrowth(account().farm, species);
    const entry = farmHabitatById.get(species.habitat);
    const care = farmCareLabel(species);
    const totalCare = farmTotalCare(species);
    return `${action('guide-back', '返回图鉴列表', 'chevron', 'outline-button previous farm-guide-back')}
      <header class="farm-guide-intro">
        <div>
          <p class="farm-guide-meta">${escape(entry.name)} · ${growth.adoption ? '已领养' : '可领养'}</p>
          <h3 id="farm-species-title" tabindex="-1">${escape(species.name)}</h3>
        </div>
        ${go('locate', species.id, '去看看', 'chevron', 'outline-button next')}
        <p class="farm-guide-description">${escape(species.description)}</p>
        ${growth.adoption ? '' : `<p class="farm-guide-cost">领养 ${species.price} 星 · 养到最后需${care} ${totalCare} 次，花费 ${totalCare * farmCareCost} 星</p>`}
      </header>
      <h4 id="farm-route-title">成长过程</h4>
      <ol class="farm-route" aria-labelledby="farm-route-title" role="list">
        ${species.stages.map((stage, stageIndex) => guideStage(species, stage, stageIndex, growth)).join('')}
      </ol>`;
  }

  function guideStage(species, stage, stageIndex, { adoption, index, progress }) {
    const acquired = adoption && stageIndex <= index;
    const upcoming = adoption && stageIndex === index + 1;
    const label = upcoming ? progressLabel(species, stage, progress) : `${farmCareLabel(species)} ${stage.care} 次`;
    return `<li class="farm-stage" data-stage="${stage.id}">
      <div class="farm-form-picture">
        ${stageIndex > 0 ? `<span class="farm-stage-arrival">${icon('down')}</span>` : ''}
        ${figure(stage)}
      </div>
      <div class="farm-stage-content">
        <div class="farm-stage-heading"><h5>${escape(stage.name)}</h5>${acquired ? '<span class="farm-acquired">已获取</span>' : ''}</div>
        <p>${escape(stage.description)}</p>
        ${stageIndex > 0 ? `<div class="farm-stage-progress"><p>${label}</p>${upcoming ? progressBar(label, progress, stage.care) : ''}</div>` : ''}
        ${acquired && stageIndex > 0 ? action('replay', '重看成长动画', '', 'outline-button farm-replay', `data-id="${species.id}" data-stage="${stage.id}" aria-label="重看成长动画：${escape(stage.name)}"`) : ''}
      </div>
    </li>`;
  }

  function guideButtons(name, label, options, selected) {
    return `<div class="farm-filter-row" role="group" aria-label="${label}">
      <span class="farm-filter-label" aria-hidden="true">${label}</span>
      <div class="collection-filters">${options.map(([id, title]) =>
        action(name, escape(title), '', `collection-filter${id === selected ? ' active' : ''}`, `data-id="${id}" aria-pressed="${id === selected}"`)
      ).join('')}</div>
    </div>`;
  }

  function updateGuide() {
    const { farm } = account();
    const query = dialog.querySelector('[data-farm-search]').value.trim();
    const entries = farmSpecies.filter(species => {
      const adoption = farmGrowth(farm, species).adoption;
      return (!guideScope || species.habitat === guideScope) && (!query || species.name.includes(query)) &&
        (guideFilter === 'all' || (guideFilter === 'adopted' ? adoption : !adoption));
    });
    const list = dialog.querySelector('.farm-guide-list');
    list.innerHTML = farmHabitats.map(entry => {
      const group = entries.filter(species => species.habitat === entry.id);
      return group.length ? `<section class="farm-guide-group"><h3>${escape(entry.name)}</h3>
        <div class="collection-grid">${group.map(species => guideCard(species, farm)).join('')}</div></section>` : '';
    }).join('') || '<p class="farm-empty">没有找到符合条件的生物。</p>';
  }

  function showGuide(species) {
    guideScope = page === 'habitat' ? habitatId : '';
    guideFilter = !species && guideScope && !speciesHere().some(entry => farmGrowth(account().farm, entry).adoption) ? 'available' : 'all';
    openDialog('成长图鉴', `<div class="farm-book collection-body">
      <div class="farm-catalog">
        <div class="farm-filters">
          <label class="nav-search">${icon('search')}<input type="search" data-farm-search placeholder="搜索动植物名称" aria-label="搜索动植物名称" autocomplete="off"></label>
          ${guideButtons('guide-scope', '栖息地', [['', '全部'], ...farmHabitats.map(entry => [entry.id, entry.name])], guideScope)}
          ${guideButtons('guide-filter', '领养状态', Object.entries(guideStatuses), guideFilter)}
        </div>
        <div class="farm-guide-list"></div>
      </div>
      <section class="farm-species-detail" aria-labelledby="farm-species-title" hidden></section>
    </div>`, 'farm-book-dialog');
    dialog.dataset.motion = motionEnabled() ? 'on' : 'off';
    dialog.querySelector('[data-farm-search]').addEventListener('input', updateGuide);
    updateGuide();
    if (species) showGuideSpecies(species);
  }

  function showGuideSpecies(species, card) {
    const book = dialog.querySelector('.farm-book');
    const detail = book.querySelector('.farm-species-detail');
    guideScroll = card ? book.scrollTop : undefined;
    detail.dataset.species = species.id;
    detail.innerHTML = guideDetails(species);
    book.querySelector('.farm-catalog').hidden = true;
    detail.hidden = false;
    book.scrollTop = 0;
    detail.querySelector('#farm-species-title').focus({ preventScroll: true });
  }

  function returnToGuide() {
    const book = dialog.querySelector('.farm-book');
    const detail = book.querySelector('.farm-species-detail');
    const speciesId = detail.dataset.species;
    detail.hidden = true;
    detail.replaceChildren();
    book.querySelector('.farm-catalog').hidden = false;
    book.scrollTop = guideScroll ?? 0;
    book.querySelector(`.farm-species-card[data-id="${speciesId}"]`)?.focus({ preventScroll: guideScroll !== undefined });
  }

  function closeGuide() {
    if (dialog.hasAttribute('data-farm-replay')) cancelGrowth?.(false);
    delete dialog.dataset.motion;
    dialog.querySelector('.farm-book')?.remove();
  }

  function careGlow(creature) {
    if (!canAnimate()) return;
    const figure = creature.querySelector('.farm-figure');
    figure.querySelector('.farm-care-glow')?.remove();
    const glow = document.createElement('span');
    glow.className = 'farm-care-glow';
    glow.setAttribute('aria-hidden', 'true');
    glow.innerHTML = '<i></i><i></i><i></i>';
    figure.append(glow);
    setTimeout(() => glow.remove(), 520);
  }

  function play(viewport, transition, done) {
    const { species, from, to } = transition;
    const entry = farmHabitatById.get(species.habitat);
    const panorama = viewport.querySelector('.farm-panorama');
    const origin = panorama.querySelector(`[data-id="${species.id}"]`);
    origin.insertAdjacentHTML('afterend', creature(species, to, entry, false, dialog.hasAttribute('data-farm-replay')));
    const arrival = origin.nextElementSibling;
    origin.classList.add('farm-growth-from');
    arrival.classList.add('farm-growth-to');
    viewport.inert = true;
    viewport.dataset.growing = '';

    const sequence = document.createElement('section');
    sequence.className = 'farm-animation';
    sequence.dataset.transition = `${from.id}-${to.id}`;
    sequence.innerHTML = `<h2 id="farm-growth-title" tabindex="-1">${species.name} · ${from.name} → ${to.name}</h2>`;
    viewport.after(sequence);
    sequence.querySelector('h2').focus({ preventScroll: true });

    const effect = document.createElement('span');
    effect.className = to.id === 'lotus-pod' ? 'farm-growth-effect farm-growth-petals' : 'farm-growth-effect';
    effect.setAttribute('aria-hidden', 'true');
    effect.innerHTML = '<i></i><i></i><i></i>';
    panorama.append(effect);
    const fromX = stageX(from, entry);
    const toX = stageX(to, entry);
    const initialScroll = viewport.scrollLeft;
    const originInView = origin.offsetLeft >= initialScroll && origin.offsetLeft <= initialScroll + viewport.clientWidth;
    const leadIn = originInView ? 0 : 1100;
    const growthDuration = to.growthDuration ?? duration;
    if (to.idle === 'hop') arrival.style.setProperty('--farm-hop-delay', `${leadIn + 2000}ms`);
    let frame;
    let started;

    function finish() {
      cancelAnimationFrame(frame);
      origin.remove();
      arrival.classList.remove('farm-growth-to');
      arrival.style.removeProperty('left');
      arrival.style.removeProperty('top');
      arrival.style.removeProperty('opacity');
      arrival.style.removeProperty('clip-path');
      effect.remove();
      sequence.remove();
      viewport.inert = false;
      delete viewport.dataset.growing;
      cancelGrowth = null;
    }

    function advance(time) {
      started ??= time;
      const elapsed = time - started;
      const progress = Math.min(1, Math.max(0, (elapsed - leadIn) / growthDuration));
      const travel = easeProgress(progress, .11, .82);
      const x = interpolate(fromX, toX, travel);
      const y = interpolate(from.y, to.y, travel);
      for (const element of [origin, arrival, effect]) {
        element.style.left = `${x}%`;
        element.style.top = `${y}%`;
      }
      origin.style.opacity = 1 - easeProgress(progress, .35, .56);
      arrival.style.opacity = easeProgress(progress, .46, .65);
      if (to.id === 'lotus-flower') arrival.style.clipPath = `inset(${100 * (1 - easeProgress(progress, .43, .72))}% 0 0)`;
      if (progress >= .36 && !effect.hasAttribute('data-active')) effect.dataset.active = '';

      const width = panorama.clientWidth;
      const start = originInView ? initialScroll : fromX / 100 * width - viewport.clientWidth / 2;
      viewport.scrollLeft = elapsed < leadIn
        ? interpolate(initialScroll, Math.max(0, Math.min(start, viewport.scrollWidth - viewport.clientWidth)), easeProgress(elapsed, 0, leadIn))
        : start + (x - fromX) / 100 * width;
      if (progress < 1 && canAnimate()) {
        frame = requestAnimationFrame(advance);
        return;
      }
      finish();
      done();
    }

    cancelGrowth = finish;
    advance(performance.now());
  }

  function replayGrowth(transition, target) {
    if (!canAnimate()) return;
    const entry = farmHabitatById.get(transition.species.habitat);
    const overlay = document.createElement('div');
    overlay.className = 'farm-replay-scene';
    overlay.innerHTML = `${habitatScene(entry, transition)}${action('stop-replay', '', 'close', 'farm-button farm-replay-close', 'aria-label="返回成长图鉴"')}`;
    const book = dialog.querySelector('.farm-book');
    const bookScroll = book.scrollTop;
    const fitScene = () => {
      const { x, y, width, height } = root.getBoundingClientRect();
      overlay.style.setProperty('--replay-x', `${x}px`);
      overlay.style.setProperty('--replay-y', `${y}px`);
      overlay.style.setProperty('--replay-width', `${width}px`);
      overlay.style.setProperty('--replay-height', `${height}px`);
    };
    fitScene();
    dialog.dataset.farmReplay = '';
    dialog.append(overlay);
    const viewport = overlay.querySelector('.farm-scene');
    viewport.scrollLeft = viewport.querySelector(`[data-id="${transition.species.id}"]`).offsetLeft - viewport.clientWidth / 2;
    const resize = new ResizeObserver(fitScene);
    resize.observe(root);
    let stop;
    const restore = (focus = true) => {
      stop?.();
      resize.disconnect();
      overlay.remove();
      delete dialog.dataset.farmReplay;
      dialog.setAttribute('aria-labelledby', 'dialog-title');
      book.scrollTop = bookScroll;
      cancelGrowth = null;
      if (focus) target.focus({ preventScroll: true });
    };
    play(viewport, transition, () => {
      stop = null;
      restore();
    });
    stop = cancelGrowth;
    cancelGrowth = restore;
    dialog.setAttribute('aria-labelledby', 'farm-growth-title');
  }

  function handle(target) {
    if (!root) return;
    const { action: name, id, stage } = target.dataset;
    if (cancelGrowth) {
      if (name === 'farm-stop-replay' && dialog.contains(target)) cancelGrowth();
      return;
    }
    const fromGuide = guideIsOpen() && dialog.contains(target);
    if (farmDebugEnabled && name === 'farm-reset-confirm' && dialog.open && dialog.classList.contains('farm-reset-dialog') && dialog.contains(target)) {
      const result = commit({ type: 'reset', id: habitatId });
      if (result.error) {
        dialog.querySelector('[data-farm-reset-status]').textContent = result.error;
        return;
      }
      closeDialog();
      updateResidents();
      clearCare();
      notice('已重置，可以重新领养。');
      return;
    }
    if (name === 'farm-map') {
      if (page === 'habitat') {
        habitatPositions.set(habitatId, position());
        showMap(habitatId);
      }
      return;
    }
    if (!root.contains(target) && !fromGuide) return;
    const species = farmSpeciesById.get(id);
    if (name === 'farm-enter') {
      mapPosition = position();
      habitatId = id;
      selectedId = null;
      showHabitat({ hint: true });
      strip().focus({ preventScroll: true });
      return;
    }
    if (name === 'farm-guide') { resetResidentHover(); clearCare(); showGuide(); return; }
    if (fromGuide && name === 'farm-guide-back') { returnToGuide(); return; }
    if (fromGuide && (name === 'farm-guide-scope' || name === 'farm-guide-filter')) {
      if (name === 'farm-guide-scope') guideScope = id;
      else guideFilter = id;
      for (const option of target.parentElement.children) {
        const selected = option === target;
        option.classList.toggle('active', selected);
        option.setAttribute('aria-pressed', selected);
      }
      updateGuide();
      return;
    }
    if (farmDebugEnabled && name === 'farm-reset' && page === 'habitat') {
      const { farm } = account();
      if (!speciesHere().some(species => farm?.adopted[species.id])) {
        notice('这里还没有领养的动植物。');
        return;
      }
      resetResidentHover();
      clearCare();
      openDialog('重置栖息地', `<p class="dialog-intro">清除「${habitat().name}」的领养和照料进度。已花费的成长星不会退回。</p>
        <div class="dialog-actions">${button('close-dialog', '取消', '', 'outline-button', 'autofocus')}${action('reset-confirm', '确认重置', '', 'solid-button')}</div>
        <p role="status" data-farm-reset-status></p>`, 'farm-reset-dialog');
      return;
    }
    if (!species) return;
    if (name === 'farm-locate' && fromGuide) { locate(species); return; }
    if (name === 'farm-guide-species') { resetResidentHover(); clearCare(); showGuide(species); return; }
    if (name === 'farm-select-body') {
      showBodyFeedback(species);
      return;
    }
    if (name === 'farm-species-info' && fromGuide) { showGuideSpecies(species, target); return; }
    if (name === 'farm-replay' && fromGuide) {
      const growth = farmGrowth(account().farm, species);
      const index = species.stages.findIndex(form => form.id === stage);
      if (growth.adoption && index > 0 && index <= growth.index) {
        replayGrowth({ species, from: species.stages[index - 1], to: species.stages[index] }, target);
      }
      return;
    }
    if (fromGuide || (name !== 'farm-adopt' && name !== 'farm-care')) return;
    const adopting = name === 'farm-adopt';
    const result = commit({ type: adopting ? 'adopt' : 'care', id, stage });
    if (result.error) {
      const current = farmGrowth(account().farm, species);
      const displayed = sceneCreature(id);
      if (displayed.dataset.stage !== current.stage.id || displayed.hasAttribute('data-unadopted') === Boolean(current.adoption)) {
        updateResidents();
      }
      showCare(species, result.error);
      return;
    }
    const feedback = `${adopting ? '领养成功' : '成长+1'}，成长星${result.starChange}`;
    notice(feedback);
    if (adopting) {
      resetResidentHover();
      clearCare();
      sceneCreature(id).outerHTML = creature(species, species.stages[0], habitat());
      const resident = sceneCreature(id);
      resident.querySelector('.farm-resident-name').focus({ preventScroll: true });
      careGlow(resident);
    } else if (result.transition) {
      resetResidentHover();
      clearTimeout(careTimeout);
      const acquired = `${result.transition.to.name} · 已获取`;
      const finish = (text = acquired) => {
        if (result.transition.to === species.stages.at(-1)) {
          sceneCreature(id).querySelector('.farm-resident-name').focus({ preventScroll: true });
        } else {
          showCare(species);
        }
        notice(text);
      };
      const start = () => {
        cancelGrowth = null;
        clearCare();
        if (canAnimate()) {
          play(strip(), result.transition, finish);
        } else {
          updateResidents();
          if (stageX(result.transition.from, habitat()) !== stageX(result.transition.to, habitat())) centerCreature(species);
          finish(`${acquired} · ${feedback}`);
        }
      };
      if (!canAnimate()) { start(); return; }
      const meter = careControls().querySelector('progress');
      meter.value = meter.max;
      careControls().querySelector('[data-care-count]').textContent = `${meter.max}/${meter.max}`;
      target.setAttribute('aria-disabled', 'true');
      careGlow(sceneCreature(id));
      const delay = setTimeout(start, 500);
      cancelGrowth = () => { clearTimeout(delay); cancelGrowth = null; };
    } else {
      const { next, progress } = farmGrowth(result.farm, species);
      const panel = careControls();
      panel.querySelector('progress').value = progress;
      panel.querySelector('[data-care-count]').textContent = `${progress}/${next.care}`;
      panel.querySelector('.farm-care-status').textContent = '';
      keepCareOpen();
      placeCare();
      careGlow(sceneCreature(id));
    }
  }

  return { mount, dispose, handle, keydown, position, closeGuide };
}
