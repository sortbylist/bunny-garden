const feedbackDelay = 1000;
const stallTimeout = 60000;

export function createFarmImageLoader() {
  const loaded = new Map();
  const pending = new Map();

  function subscribe(source, update) {
    let request = pending.get(source);
    if (!request) {
      const xhr = new XMLHttpRequest();
      request = { xhr, listeners: new Set() };
      pending.set(source, request);
      let stallTimer;
      const notify = state => {
        request.state = state;
        for (const listener of request.listeners) listener(state);
      };
      const finish = url => {
        clearTimeout(stallTimer);
        if (pending.get(source) !== request) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        pending.delete(source);
        if (url) loaded.set(source, url);
        notify({ url, failed: !url });
      };
      const watchForStall = () => {
        clearTimeout(stallTimer);
        stallTimer = setTimeout(() => xhr.abort(), stallTimeout);
      };
      xhr.open('GET', source);
      xhr.responseType = 'blob';
      xhr.onprogress = ({ lengthComputable, loaded: bytes, total }) => {
        watchForStall();
        notify({ percent: lengthComputable && total ? Math.min(100, Math.floor(100 * bytes / total)) : undefined });
      };
      xhr.onerror = xhr.onabort = () => finish();
      xhr.onload = async () => {
        clearTimeout(stallTimer);
        if (xhr.status < 200 || xhr.status >= 300 || !xhr.response?.size) {
          finish();
          return;
        }
        const url = URL.createObjectURL(xhr.response);
        const image = new Image();
        image.src = url;
        try {
          await image.decode();
        } catch {
          URL.revokeObjectURL(url);
          finish();
          return;
        }
        finish(url);
      };
      watchForStall();
      xhr.send();
    }
    request.listeners.add(update);
    if (request.state) update(request.state);
    return () => {
      request.listeners.delete(update);
      if (!request.listeners.size && pending.get(source) === request) {
        pending.delete(source);
        request.xhr.abort();
      }
    };
  }

  function show(viewport, source, { label, className, display, ready }) {
    const status = document.createElement('div');
    status.className = `farm-image-status ${className}`;
    status.hidden = true;
    status.innerHTML = `<p role="status"></p>
      <div class="farm-image-progress">
        <progress aria-label="${label}加载进度" max="100"></progress>
        <span aria-hidden="true"></span>
      </div>
      <button type="button" class="farm-button" hidden>重试</button>`;
    const message = status.querySelector('p');
    const progress = status.querySelector('progress');
    const percentText = status.querySelector('span');
    const progressRow = progress.parentElement;
    const retry = status.querySelector('button');
    const update = ({ url, failed, percent }) => {
      if (url) {
        clearTimeout(timer);
        unsubscribe = undefined;
        display(url);
        status.remove();
        ready?.();
      } else if (failed) {
        clearTimeout(timer);
        unsubscribe = undefined;
        status.hidden = false;
        progressRow.hidden = true;
        retry.hidden = false;
        message.textContent = `${label}加载失败`;
      } else {
        if (percent === undefined) progress.removeAttribute('value');
        else progress.value = percent;
        percentText.textContent = percent === undefined ? '' : `${percent}%`;
      }
    };
    let timer;
    let unsubscribe;
    const start = () => {
      status.hidden = true;
      retry.hidden = true;
      progressRow.hidden = false;
      message.textContent = '';
      update({});
      timer = setTimeout(() => {
        status.hidden = false;
        message.textContent = `正在加载${label}`;
      }, feedbackDelay);
      unsubscribe = subscribe(source, update);
    };
    const cached = loaded.get(source);
    if (cached) {
      display(cached);
      if (ready) timer = setTimeout(ready, 0);
    } else {
      viewport.after(status);
      retry.addEventListener('click', () => {
        viewport.focus({ preventScroll: true });
        start();
      });
      start();
    }
    return () => {
      clearTimeout(timer);
      unsubscribe?.();
      status.remove();
    };
  }

  function showPanorama(viewport, source, ready) {
    const panorama = viewport.querySelector('.farm-panorama');
    return show(viewport, source, {
      label: '栖息地画面',
      className: 'farm-panorama-status',
      display: url => panorama.style.setProperty('--habitat-image', `url("${url}")`),
      ready,
    });
  }

  function clear() {
    for (const url of loaded.values()) URL.revokeObjectURL(url);
    loaded.clear();
  }

  return { show, showPanorama, clear };
}
