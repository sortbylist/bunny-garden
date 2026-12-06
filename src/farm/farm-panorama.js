const feedbackDelay = 1000;
const stallTimeout = 60000;

export function createPanoramaLoader() {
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

  function show(viewport, source, ready) {
    const panorama = viewport.querySelector('.farm-panorama');
    const status = document.createElement('div');
    status.className = 'farm-panorama-status';
    status.hidden = true;
    status.innerHTML = `<p role="status"></p>
      <div class="farm-panorama-progress">
        <progress aria-label="栖息地画面加载进度" max="100"></progress>
        <span aria-hidden="true"></span>
      </div>
      <button type="button" class="farm-button" hidden>重试</button>`;
    const message = status.querySelector('p');
    const progress = status.querySelector('progress');
    const percentText = status.querySelector('span');
    const progressRow = progress.parentElement;
    const retry = status.querySelector('button');
    const display = url => panorama.style.setProperty('--habitat-image', `url("${url}")`);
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
        message.textContent = '栖息地画面加载失败';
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
        message.textContent = '正在加载栖息地画面';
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

  function clear() {
    for (const url of loaded.values()) URL.revokeObjectURL(url);
    loaded.clear();
  }

  return { show, clear };
}
