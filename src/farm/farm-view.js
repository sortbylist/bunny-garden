import './farm.css';
import './farm-motion.css';
import './farm-tadpole.js';
import { publicAsset } from '../public-asset.js';
import { icon } from '../icons.js';
import { farmHabitats, farmHabitatById, farmSpecies, farmSpeciesById, farmCareLabel, farmCareCost, farmCareAnimationLead, farmGrowth, farmGrowthDuration, farmTotalCare } from './farm.js';
import { frogPoses, frogPoseArt } from './frog-poses.js';
import { ducklingArt, ducklingPose, mallardArt, mallardPose } from './duck-motion.js';
import { createFarmImageLoader } from './farm-image-loader.js';

export const farmDebugEnabled = import.meta.env.DEV;

const art = id => publicAsset(`/farm/${id}.webp`);
const portrait = image => `<img${image ? ` src="${art(image)}"` : ''} alt="" draggable="false">`;
const progressBar = (label, value, max) => `<progress aria-label="${label}" value="${value}" max="${max}"></progress>`;
const noticeDuration = 3000;
const guideStatuses = { all: '全部', available: '可领养', adopted: '已领养' };
const poseSheets = {
  'young-frog': { source: frogPoseArt, render: frogPoses },
  duckling: { source: ducklingArt, render: ducklingPose },
  mallard: { source: mallardArt, render: mallardPose },
};
const stageArt = stage => poseSheets[stage.id]?.source ?? art(stage.sceneArt ?? stage.id);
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
  let observation;
  let automaticTimeout;
  let hoveredResident;
  let hoverTimeout;
  let careTimeout;
  let careMotionTimeout;
  let actionHintTimeout;
  let noticeTimeout;
  let stopPanorama;
  let carePosition = 0;
  let mapPosition = 0;
  const habitatPositions = new Map();
  const panoramas = createFarmImageLoader();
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
  const sceneCreature = id => root?.querySelector(`.farm-creature[data-id="${id}"]`);
  const careControls = () => sceneCreature(selectedId)?.querySelector('.farm-care');
  const careHasKeyboardFocus = () => document.activeElement?.matches(':focus-visible') && careControls()?.contains(document.activeElement);
  const resize = new ResizeObserver(() => { if (selectedId) placeCare(); });

  function figure(stage, { image = stage.id, deferArt = false } = {}) {
    const cutaway = stage.soil !== undefined;
    const sizing = stage.size || cutaway ? ` style="--form-size:${stage.size ?? 1};${cutaway ? `--soil-line:${stage.soil}%` : ''}"` : '';
    const attributes = `class="farm-figure${cutaway ? ' farm-cutaway' : ''}" data-form="${stage.id}"${stage.idle ? ` data-idle="${stage.idle}"` : ''}${stage.grounded ? ' data-grounded' : ''}${sizing}`;
    if (stage.idle === 'tail' && !deferArt) {
      return `<farm-tadpole ${attributes}>${portrait(stage.id)}<canvas aria-hidden="true"></canvas></farm-tadpole>`;
    }
    const sheet = deferArt && stage.detailArt ? undefined : poseSheets[stage.id];
    const picture = sheet ? sheet.render(deferArt ? null : undefined) : portrait(deferArt ? null : image);
    return `<span ${attributes}>${cutaway ? '<span class="farm-soil" aria-hidden="true"></span>' : ''}${picture}</span>`;
  }

  function dispose() {
    observation?.close();
    cancelGrowth?.();
    stopPanorama?.();
    stopPanorama = undefined;
    panoramas.clear();
    clearTimeout(automaticTimeout);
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
      scheduleAutomaticGrowth();
      return;
    }
    root = document.createElement('div');
    root.className = 'farm-page farm-view';
    main.append(root);
    resize.observe(root);
    habitatId = farmHabitats[0].id;
    selectedId = null;
    showMap();
    scheduleAutomaticGrowth();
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
    stopPanorama?.();
    stopPanorama = undefined;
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
    const cover = entry => `<img src="${art(entry.cover)}" alt="" draggable="false"><span>${entry.name}</span>`;
    show(`<div class="farm-map farm-strip" tabindex="0" aria-label="农场地图，可左右浏览">
      ${farmHabitats.map(entry => go('enter', entry.id, cover(entry), '', 'farm-map-stop')).join('')}
    </div>`);
    strip().scrollLeft = mapPosition;
    if (focusId) strip().querySelector(`[data-id="${focusId}"]`)?.focus({ preventScroll: true });
  }

  function habitatScene(entry, replay) {
    return `<div class="farm-scene farm-strip" data-habitat="${entry.id}" tabindex="0" aria-label="${entry.name}，可左右浏览">
        <div class="farm-world" style="--scene-ratio:${entry.areas.length}">
          <div class="farm-panorama">${residents(entry, replay)}</div>
        </div>
      </div>`;
  }

  function showHabitat({ hint = false } = {}) {
    page = 'habitat';
    resetResidentHover();
    clearCare();
    show(habitatScene(habitat()));
    const viewport = strip();
    stopPanorama = panoramas.showPanorama(viewport, art(habitat().scene));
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

  function observeButton(species, stage, placement) {
    const text = stage.soil === undefined ? '放大观察' : '看看地下';
    const label = `${text}：${creatureName(species, stage)}`;
    return action('observe', `<span class="farm-observe-tip" aria-hidden="true">${text}</span>`, 'zoomIn', `farm-observe farm-observe-${placement}`,
      `data-id="${species.id}" data-stage="${stage.id}" aria-label="${escape(label)}" aria-haspopup="dialog"`);
  }

  function creature(species, stage, entry, unadopted = false, replay = false) {
    const next = species.stages[species.stages.indexOf(stage) + 1];
    const mature = !unadopted && !next;
    const waiting = !unadopted && next?.automaticAfter;
    const name = mature ? species.name : creatureName(species, stage);
    const guideMark = icon('book', 'farm-guide-mark');
    const guideLabel = mature ? `aria-label="${name}，已完全长大，打开图鉴"` : '';
    const canCare = !unadopted && next?.care && !replay;
    const bodyLabel = unadopted ? `查看${name}的领养提示` : canCare ? `照料${name}` : `查看${name}的成长状态`;
    const body = action('select-body', figure(stage, { image: stage.sceneArt }), '', 'farm-resident-body',
      `data-id="${species.id}" aria-label="${bodyLabel}" ${canCare ? 'aria-expanded="false"' : ''} ${replay ? 'tabindex="-1"' : ''}`);
    return `<div class="farm-creature" data-id="${species.id}" data-stage="${stage.id}" ${unadopted ? 'data-unadopted' : ''} ${mature ? 'data-mature' : ''} ${waiting ? 'data-waiting' : ''} style="${creaturePosition(stage, entry)}">
      <div class="farm-actor">
        ${body}
        ${replay ? '' : `${action('guide-species', `${name}${guideMark}`, '', 'farm-resident-name farm-scene-label', `data-id="${species.id}" aria-haspopup="dialog" ${guideLabel}`)}
          <div class="farm-resident-actions">
            ${unadopted ? go('adopt', species.id, `领养（${species.price} 星）`, 'sprout', 'farm-scene-label farm-adopt') : ''}
            <div class="farm-care"></div>
          </div>
          ${observeButton(species, stage, 'scene')}`}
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

  function refreshGuideGrowth(species) {
    if (!guideIsOpen()) return;
    const book = dialog.querySelector('.farm-book');
    const detail = book.querySelector('.farm-species-detail');
    if (detail.hidden) {
      const focusedId = document.activeElement.closest('.farm-species-card')?.dataset.id;
      const scroll = book.scrollTop;
      updateGuide();
      book.scrollTop = scroll;
      if (focusedId) book.querySelector(`.farm-species-card[data-id="${focusedId}"]`)?.focus({ preventScroll: true });
    } else if (detail.dataset.species === species.id) {
      const scroll = book.scrollTop;
      const focused = detail.contains(document.activeElement) ? document.activeElement : null;
      const focusTarget = focused?.id ? `#${focused.id}` : focused?.dataset.action
        ? `[data-action="${focused.dataset.action}"]${focused.dataset.stage ? `[data-stage="${focused.dataset.stage}"]` : ''}` : '';
      detail.innerHTML = guideDetails(species);
      book.scrollTop = scroll;
      if (focusTarget) detail.querySelector(focusTarget)?.focus({ preventScroll: true });
    }
  }

  function scheduleAutomaticGrowth(retryDelay = 0) {
    clearTimeout(automaticTimeout);
    if (!root || cancelGrowth) return;
    const { farm } = account();
    const pending = Object.entries(farm?.adopted ?? {})
      .filter(([, adoption]) => adoption.readyAt !== undefined)
      .sort(([, first], [, second]) => first.readyAt - second.readyAt)[0];
    if (!pending) return;
    const [id, { readyAt }] = pending;
    const delay = Math.min(2_147_483_647, Math.max(retryDelay, readyAt - Date.now()));
    automaticTimeout = setTimeout(() => {
      if (Date.now() >= readyAt) advanceAutomaticGrowth(id, readyAt);
      else scheduleAutomaticGrowth();
    }, delay);
  }

  function advanceAutomaticGrowth(id, readyAt) {
    if (cancelGrowth) return;
    const species = farmSpeciesById.get(id);
    const displayed = page === 'habitat' && species.habitat === habitatId ? sceneCreature(id) : null;
    const result = commit({ type: 'advance', id, readyAt });
    const { adoption, stage } = farmGrowth(result.error ? account().farm : result.farm, species);
    if (result.error && adoption?.readyAt === readyAt) {
      scheduleAutomaticGrowth(1500);
      return;
    }
    const finish = () => {
      if (displayed && !dialog.open && result.transition) notice(`${stage.name} · 已获取`);
      refreshGuideGrowth(species);
      scheduleAutomaticGrowth();
    };
    const viewport = strip();
    const inView = displayed && displayed.offsetLeft >= viewport.scrollLeft && displayed.offsetLeft <= viewport.scrollLeft + viewport.clientWidth;
    if (result.transition && inView && displayed.dataset.stage === result.transition.from.id && !dialog.open && !observation?.open && !document.hidden && canAnimate()) {
      const focused = document.activeElement;
      resetResidentHover();
      clearCare();
      play(viewport, result.transition, () => {
        const returnTarget = focused.isConnected ? focused : sceneCreature(id).querySelector('.farm-resident-name');
        returnTarget.focus({ preventScroll: true });
        finish();
      });
      return;
    }
    if (displayed && (displayed.dataset.stage !== stage.id || displayed.hasAttribute('data-unadopted') === Boolean(adoption))) {
      const focused = displayed.contains(document.activeElement);
      if (hoveredResident === displayed) resetResidentHover();
      if (selectedId === id) clearCare();
      displayed.outerHTML = creature(species, stage, habitat(), !adoption);
      if (focused && !dialog.open) sceneCreature(id).querySelector('.farm-resident-name').focus({ preventScroll: true });
    }
    finish();
  }

  function resetResidentHover() {
    clearTimeout(hoverTimeout);
    hoveredResident?.removeAttribute('data-hovered');
    hoveredResident = null;
  }

  function scheduleHoverCare() {
    clearTimeout(hoverTimeout);
    const resident = hoveredResident;
    const mature = resident?.hasAttribute('data-mature');
    if (!mature && !resident?.querySelector('.farm-resident-body[aria-expanded]')) return;
    if (resident.dataset.id === selectedId) {
      if (!mature) keepCareOpen();
      return;
    }
    hoverTimeout = setTimeout(() => {
      if (resident.dataset.id === selectedId || dialog.open || observation?.open || cancelGrowth || !resident.isConnected || careHasKeyboardFocus()) return;
      const species = farmSpeciesById.get(resident.dataset.id);
      if (mature) showBodyFeedback(species, { hover: true });
      else showCare(species, '', { focus: false });
    }, 200);
  }

  function bindResidentHover(viewport) {
    const onHover = event => {
      if (event.pointerType !== 'mouse' || event.buttons || dialog.open || observation?.open || cancelGrowth || viewport.hasAttribute('data-dragging')) return;
      const target = event.type === 'pointerover' ? event.target : event.relatedTarget;
      const resident = target instanceof Element && viewport.contains(target) ? target.closest('.farm-creature') : null;
      if (resident === hoveredResident) return;
      const previous = hoveredResident;
      resetResidentHover();
      if (previous?.dataset.id === selectedId) {
        if (careControls()?.querySelector('.farm-mature-hover')) clearCare();
        else if (careControls()?.querySelector('.farm-care-row')) keepCareOpen(450);
      }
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
    const canCare = adoption && next?.care;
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
    if (event.key !== 'Escape' || dialog.open || observation?.open || cancelGrowth) return;
    resetResidentHover();
    clearCare();
  }

  function showBodyFeedback(species, { hover = false } = {}) {
    const { adoption, stage, next } = farmGrowth(account().farm, species);
    const hintDuration = 800;
    if (adoption && next?.care) {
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
    const status = next?.automaticAfter ? '蛹正在变化，稍后会自动羽化。' : `已完全长大：${creatureName(species, stage)}`;
    controls.innerHTML = `<p class="farm-care-status${hover ? ' farm-mature-hover' : ''}"${hover ? '' : ' role="status"'}>${escape(status)}</p>`;
    placeCare();
    if (hover) return;
    if (canAnimate()) {
      controls.firstElementChild.animate([{ opacity: 1 }, { opacity: 1, offset: .8 }, { opacity: 0 }], displayTime);
    }
    keepCareOpen(displayTime);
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
    if (adoption && next?.care) showCare(species);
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

  function showObservation(species, stage, trigger) {
    const fromScene = root.contains(trigger);
    if (fromScene) {
      resetResidentHover();
      clearCare();
    }
    const viewer = document.createElement('dialog');
    observation = viewer;
    viewer.className = 'farm-observation';
    viewer.setAttribute('aria-labelledby', 'farm-observation-title');
    viewer.innerHTML = `<div class="dialog-heading">
        <h2 id="farm-observation-title">${escape(species.name)} · ${escape(stage.name)}</h2>
        <form method="dialog"><button type="submit" class="icon-button" aria-label="关闭观察" autofocus>${icon('close')}</button></form>
      </div>
      <div class="collection-body">
        <figure class="farm-observation-figure">
          <div class="farm-observation-frame">
            <div class="farm-observation-image">
              <div class="farm-observation-viewport" role="region" aria-label="观察图片，超出窗口时可拖动或用方向键查看" tabindex="0">
                <div class="farm-observation-art farm-form-picture">${figure(stage, { deferArt: true })}</div>
              </div>
            </div>
            <div class="farm-observation-controls" role="group" aria-label="图片缩放">
              <button type="button" class="icon-button" aria-label="缩小图片" data-zoom="-25" aria-disabled="true">−</button>
              <output aria-label="相对于原图的缩放比例"></output>
              <button type="button" class="icon-button" aria-label="放大图片" data-zoom="25" aria-disabled="true">+</button>
              <button type="button" class="outline-button" data-observation-size="fit" aria-disabled="true">查看全图</button>
              <button type="button" class="outline-button" data-observation-size="original" hidden>查看原图 100%</button>
            </div>
          </div>
          <figcaption>${stage.soil === undefined ? '放大示意' : '地下侧视 · 放大示意'}</figcaption>
        </figure>
        <p class="farm-observation-description">${escape(stage.description)}</p>
      </div>`;
    const viewport = viewer.querySelector('.farm-observation-viewport');
    const artwork = viewport.querySelector('.farm-observation-art');
    const artworkFigure = artwork.firstElementChild;
    const image = artworkFigure.querySelector('img');
    const sprite = artworkFigure.querySelector('svg');
    const observationImages = createFarmImageLoader();
    const controls = viewer.querySelector('.farm-observation-controls');
    const shrink = controls.querySelector('[data-zoom="-25"]');
    const enlarge = controls.querySelector('[data-zoom="25"]');
    const output = controls.querySelector('output');
    const fit = controls.querySelector('[data-observation-size="fit"]');
    const original = controls.querySelector('[data-observation-size="original"]');
    const maxZoom = 250;
    let zoom;
    let fitZoom;
    let followsFit = true;
    let imageSize;
    let drag;
    let wheelDelta = 0;
    let lastWheelAt = 0;
    const minZoom = () => Math.min(25, fitZoom);

    function updatePanning() {
      viewport.toggleAttribute('data-pannable',
        viewport.scrollWidth > viewport.clientWidth || viewport.scrollHeight > viewport.clientHeight);
    }

    function resizeArtwork(next) {
      zoom = next;
      artwork.style.width = `${imageSize.width * zoom / 100}px`;
      artwork.style.height = `${imageSize.height * zoom / 100}px`;
      output.value = `${Math.round(zoom)}%`;
      shrink.setAttribute('aria-disabled', zoom === minZoom());
      enlarge.setAttribute('aria-disabled', zoom === maxZoom);
      fit.setAttribute('aria-disabled', zoom === fitZoom);
      original.hidden = fitZoom === 100;
      original.setAttribute('aria-disabled', zoom === 100);
      updatePanning();
    }

    function updateFit() {
      if (!imageSize) return;
      const artworkPadding = parseFloat(getComputedStyle(artwork).paddingLeft);
      const width = viewport.clientWidth - artworkPadding * 2;
      const height = viewport.clientHeight - artworkPadding * 2;
      if (width <= 0 || height <= 0) return;
      fitZoom = Math.min(1, width / imageSize.width, height / imageSize.height) * 100;
      resizeArtwork(followsFit ? fitZoom : Math.max(minZoom(), zoom));
    }

    function startObservation() {
      if (!viewer.open) return;
      const width = image?.naturalWidth ?? sprite?.viewBox.baseVal.width;
      const height = image?.naturalHeight ?? sprite?.viewBox.baseVal.height;
      if (!width || !height) return;
      imageSize = { width, height };
      updateFit();
    }

    function zoomAt(next, anchorX, anchorY) {
      const frame = viewport.getBoundingClientRect();
      const before = artworkFigure.getBoundingClientRect();
      const x = anchorX ?? frame.left + frame.width / 2;
      const y = anchorY ?? frame.top + frame.height / 2;
      const pointX = (x - before.left) / before.width;
      const pointY = (y - before.top) / before.height;
      resizeArtwork(next);
      const after = artworkFigure.getBoundingClientRect();
      viewport.scrollBy(after.left + pointX * after.width - x, after.top + pointY * after.height - y);
    }

    function changeZoom(delta, anchorX, anchorY) {
      if (!imageSize) return;
      const next = Math.max(minZoom(), Math.min(maxZoom, zoom + delta));
      if (next === zoom) return;
      followsFit = next === fitZoom;
      zoomAt(next, anchorX, anchorY);
    }

    controls.addEventListener('click', event => {
      const control = event.target.closest('[data-zoom]');
      if (control) changeZoom(Number(control.dataset.zoom));
      else if (imageSize && event.target === fit) {
        followsFit = true;
        resizeArtwork(fitZoom);
      } else if (imageSize && event.target === original) {
        followsFit = false;
        zoomAt(100);
      }
    });
    viewport.addEventListener('wheel', event => {
      if (event.ctrlKey || !event.deltaY) return;
      event.preventDefault();
      if (drag) return;
      if (event.timeStamp - lastWheelAt > 180 || Math.sign(wheelDelta) !== Math.sign(event.deltaY)) wheelDelta = 0;
      lastWheelAt = event.timeStamp;
      wheelDelta += event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1);
      if (Math.abs(wheelDelta) < 40) return;
      changeZoom(-Math.sign(wheelDelta) * Number(enlarge.dataset.zoom), event.clientX, event.clientY);
      wheelDelta = 0;
    }, { passive: false });
    viewport.addEventListener('pointerdown', event => {
      if (!viewport.hasAttribute('data-pannable') || !event.isPrimary || event.button !== 0) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop };
      viewport.setPointerCapture(event.pointerId);
      viewport.dataset.dragging = '';
    });
    viewport.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      viewport.scrollLeft = drag.left + drag.x - event.clientX;
      viewport.scrollTop = drag.top + drag.y - event.clientY;
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      viewport.addEventListener(name, event => {
        if (drag?.id !== event.pointerId) return;
        drag = null;
        delete viewport.dataset.dragging;
      });
    }
    viewport.addEventListener('keydown', event => {
      if (!viewport.hasAttribute('data-pannable')) return;
      const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      const direction = directions[event.key];
      if (!direction) return;
      event.preventDefault();
      const [horizontal, vertical] = direction;
      viewport.scrollBy(horizontal * 40, vertical * 40);
    });
    viewer.addEventListener('click', event => {
      if (event.target === viewer) {
        const { left, right, top, bottom } = viewer.getBoundingClientRect();
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) viewer.close();
      }
    });
    const observeViewport = new ResizeObserver(updateFit);
    viewer.addEventListener('close', () => {
      stopLoading();
      observationImages.clear();
      observeViewport.disconnect();
      viewer.remove();
      observation = null;
      const replacement = fromScene ? sceneCreature(species.id)?.querySelector('.farm-observe') :
        dialog.querySelector(`.farm-observe[data-id="${species.id}"][data-stage="${stage.id}"]`);
      const returnTarget = trigger.isConnected ? trigger : replacement;
      returnTarget?.focus({ preventScroll: true });
    }, { once: true });
    document.body.append(viewer);
    viewer.showModal();
    observeViewport.observe(viewport);
    const source = stage.detailArt ? art(stage.detailArt) : stageArt(stage);
    const stopLoading = observationImages.show(viewport, source, {
      label: '观察图片',
      className: 'farm-observation-status',
      display: url => {
        if (image) {
          image.addEventListener('load', startObservation, { once: true });
          image.src = url;
        } else {
          for (const part of sprite.querySelectorAll('image')) part.setAttribute('href', url);
          startObservation();
        }
      },
    });
  }

  function guideStage(species, stage, stageIndex, { adoption, index, progress }) {
    const acquired = adoption && stageIndex <= index;
    const upcoming = adoption && stageIndex === index + 1;
    const label = stage.automaticAfter ? '自动羽化 · 花费 0 星' :
      upcoming ? progressLabel(species, stage, progress) : `${farmCareLabel(species)} ${stage.care} 次`;
    return `<li class="farm-stage" data-stage="${stage.id}">
      <div class="farm-form-picture">
        ${stageIndex > 0 ? `<span class="farm-stage-arrival">${icon('down')}</span>` : ''}
        ${figure(stage)}
        ${observeButton(species, stage, 'guide')}
      </div>
      <div class="farm-stage-content">
        <div class="farm-stage-heading"><h5>${escape(stage.name)}</h5>${acquired ? '<span class="farm-acquired">已获取</span>' : ''}</div>
        <p>${escape(stage.description)}</p>
        ${stageIndex > 0 ? `<div class="farm-stage-progress"><p>${label}</p>${upcoming && stage.care ? progressBar(label, progress, stage.care) : ''}</div>` : ''}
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
    effect.className = `farm-growth-effect${to.id === 'lotus-pod' ? ' farm-growth-petals' : to.growth ? ' farm-growth-land' : ''}`;
    effect.setAttribute('aria-hidden', 'true');
    effect.innerHTML = '<i></i><i></i><i></i>';
    panorama.append(effect);
    const fromX = stageX(from, entry);
    const toX = stageX(to, entry);
    const initialScroll = viewport.scrollLeft;
    const originInView = origin.offsetLeft >= initialScroll && origin.offsetLeft <= initialScroll + viewport.clientWidth;
    const leadIn = originInView ? 0 : 1100;
    const growthDuration = farmGrowthDuration(to);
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
      arrival.style.removeProperty('--farm-growth-transform');
      arrival.style.removeProperty('--farm-root-reveal');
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
      const lift = to.growth === 'emerge' ? Math.sin(travel * Math.PI) * 9 : 0;
      const y = interpolate(from.y, to.y, travel) - lift;
      for (const element of [origin, arrival, effect]) {
        element.style.left = `${x}%`;
        element.style.top = `${y}%`;
      }
      origin.style.opacity = 1 - easeProgress(progress, .35, .56);
      arrival.style.opacity = easeProgress(progress, .46, .65);
      if (to.id === 'lotus-flower') arrival.style.clipPath = `inset(${100 * (1 - easeProgress(progress, .43, .72))}% 0 0)`;
      if (to.growth) animateLandGrowth(origin, arrival, to, progress);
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

  function animateLandGrowth(origin, arrival, { growth, soil }, progress) {
    const reveal = easeProgress(progress, .39, .79);
    if (growth === 'sprout' || growth === 'bloom') {
      arrival.style.setProperty('--farm-growth-transform', `scale(${interpolate(.72, 1, reveal)}, ${interpolate(.58, 1, reveal)})`);
    } else if (growth === 'ripen') {
      arrival.style.setProperty('--farm-growth-transform', `rotate(${interpolate(-13, 0, reveal)}deg)`);
    } else if (growth === 'peg' || growth === 'pods') {
      arrival.style.setProperty('--farm-root-reveal', `${interpolate(100 - soil, 0, reveal)}%`);
    } else if (growth === 'pupate') {
      origin.style.setProperty('--farm-growth-transform', `rotate(${interpolate(0, -22, easeProgress(progress, .08, .46))}deg)`);
    } else if (growth === 'emerge') {
      arrival.style.setProperty('--farm-growth-transform', `scaleX(${interpolate(.14, 1, reveal)})`);
    } else if (growth === 'climb') {
      origin.style.setProperty('--farm-growth-transform', `rotate(${interpolate(0, -48, easeProgress(progress, .07, .5))}deg)`);
      arrival.style.setProperty('--farm-growth-transform', `scale(${interpolate(.73, 1, reveal)})`);
    }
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
      stopBackground();
      resize.disconnect();
      overlay.remove();
      delete dialog.dataset.farmReplay;
      dialog.setAttribute('aria-labelledby', 'dialog-title');
      book.scrollTop = bookScroll;
      cancelGrowth = null;
      if (focus) target.focus({ preventScroll: true });
      scheduleAutomaticGrowth();
    };
    const stopBackground = panoramas.showPanorama(viewport, art(entry.scene), () => {
      if (!canAnimate()) {
        restore();
        return;
      }
      play(viewport, transition, () => {
        stop = null;
        restore();
      });
      stop = cancelGrowth;
      cancelGrowth = restore;
      dialog.setAttribute('aria-labelledby', 'farm-growth-title');
    });
    cancelGrowth = restore;
    overlay.querySelector('.farm-replay-close').focus({ preventScroll: true });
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
      scheduleAutomaticGrowth();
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
    if (name === 'farm-observe') {
      const form = species.stages.find(form => form.id === stage);
      if (form) showObservation(species, form, target);
      return;
    }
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
    const animate = canAnimate();
    const result = commit({ type: adopting ? 'adopt' : 'care', id, stage, animate });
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
        if (!farmGrowth(result.farm, species).next?.care) {
          sceneCreature(id).querySelector('.farm-resident-name').focus({ preventScroll: true });
        } else {
          showCare(species);
        }
        notice(text);
        scheduleAutomaticGrowth();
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
      if (!animate) { start(); return; }
      const meter = careControls().querySelector('progress');
      meter.value = meter.max;
      careControls().querySelector('[data-care-count]').textContent = `${meter.max}/${meter.max}`;
      target.setAttribute('aria-disabled', 'true');
      careGlow(sceneCreature(id));
      const delay = setTimeout(start, farmCareAnimationLead);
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
