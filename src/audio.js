import { publicAsset } from './public-asset.js';
import { pinyinAudioPaths } from './pinyin-audio-data.js';

const audioTimeout = 15000;
const recentAudioLimit = 8;
const recentAudio = new Map();
let files;
let manifestRequest;
let preloadRequest;
let playback;
let statusHandler = () => {};

export function onAudioStatus(handler) { statusHandler = handler; }

function loadManifest() {
  manifestRequest ??= fetch(publicAsset('/audio/manifest.json'), { signal: AbortSignal.timeout(audioTimeout) })
    .then(response => response.ok ? response.json() : null)
    .then(data => {
      if (data?.files && typeof data.files === 'object') files = data.files;
    }).catch(() => {}).finally(() => { manifestRequest = null; });
  return manifestRequest;
}

function discardAudio(path, audio) {
  recentAudio.delete(path);
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
}

function audioFor(path) {
  let audio = recentAudio.get(path);
  if (audio?.error) {
    discardAudio(path, audio);
    audio = null;
  }
  if (!audio) {
    audio = new Audio(publicAsset(path));
    audio.preload = 'auto';
  }
  recentAudio.delete(path);
  recentAudio.set(path, audio);
  if (recentAudio.size > recentAudioLimit) {
    const [oldPath, oldAudio] = [...recentAudio].find(([, entry]) => entry !== playback?.audio);
    discardAudio(oldPath, oldAudio);
  }
  return audio;
}

export async function preloadAudio(request) {
  preloadRequest = request;
  if (!request) return;
  if (!files) await loadManifest();
  if (!files || request !== preloadRequest) return;
  const [path] = pinyinAudioPaths(files, request);
  if (path) audioFor(path);
}

export function stopAudio() {
  const previous = playback;
  playback = null;
  previous?.cancelClip?.();
  statusHandler('idle');
}

export function playAudio(request, slow = false) {
  const key = JSON.stringify([request.recording || '', request.word || '', request.sounds || [request.sound]]);
  const paths = files && pinyinAudioPaths(files, request);
  if (playback?.loading && playback.slow === slow
      && (playback.key === key || paths?.length && paths.every(Boolean) && playback.paths?.join('\n') === paths.join('\n'))) {
    return playback.result;
  }
  stopAudio();
  const current = { key, slow, paths, loading: true };
  playback = current;
  statusHandler('loading');
  current.result = playRequest(current, request);
  return current.result;
}

async function playRequest(current, request) {
  if (!files) await loadManifest();
  if (playback !== current) return false;
  const paths = current.paths ?? (files ? pinyinAudioPaths(files, request) : []);
  current.paths = paths;
  if (!paths.length || paths.some(path => !path)) {
    playback = null;
    statusHandler('error', files ? '这段读音暂时不可用，请换一个试试。' : '读音暂时加载失败，点一下喇叭重试吧。');
    return false;
  }
  for (const path of paths) {
    if (!current.loading) {
      current.loading = true;
      statusHandler('loading');
    }
    const success = await playClip(path, current);
    if (playback !== current) return false;
    if (!success) {
      playback = null;
      statusHandler('error', '读音没有播放成功，点一下喇叭重试吧。');
      return false;
    }
  }
  playback = null;
  statusHandler('idle');
  return true;
}

function playClip(path, current) {
  const audio = audioFor(path);
  current.audio = audio;
  audio.playbackRate = current.slow ? 0.8 : 1;
  audio.preservesPitch = true;
  if (audio.currentTime) audio.currentTime = 0;
  return new Promise(resolve => {
    let settled = false;
    const settle = (success, discard) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      audio.onended = audio.onerror = audio.onplaying = audio.onwaiting = null;
      current.cancelClip = null;
      current.audio = null;
      if (discard) discardAudio(path, audio);
      else if (!success) audio.pause();
      resolve(success);
    };
    const timer = setTimeout(() => settle(false, true), audioTimeout);
    current.cancelClip = () => settle(false, audio.readyState < audio.HAVE_ENOUGH_DATA);
    audio.onended = () => settle(true);
    audio.onerror = () => settle(false, true);
    audio.onplaying = () => {
      current.loading = false;
      statusHandler('playing');
    };
    audio.onwaiting = () => {
      if (current.loading) return;
      current.loading = true;
      statusHandler('loading');
    };
    audio.play().catch(error => settle(false, error.name !== 'NotAllowedError'));
  });
}

export function hasAudio(request) {
  return Boolean(request.word && files?.[`word:${request.word}`]) || Boolean(request.sound && files?.[`syllable:${request.sound}`]);
}

void loadManifest();

export function chime(enabled) {
  if (!enabled) return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    const context = new AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.frequency.setValueAtTime(660, context.currentTime);
    oscillator.frequency.setValueAtTime(880, context.currentTime + 0.09);
    gain.gain.setValueAtTime(0.035, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.23);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.25);
    oscillator.onended = () => context.close();
  } catch {}
}
