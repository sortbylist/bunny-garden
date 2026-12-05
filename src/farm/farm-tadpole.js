const tailRoot = .58;
const stripWidth = 3;

function drawTail(context, image, joint, padding, phase) {
  const height = image.naturalHeight;
  const bend = x => {
    const distance = (joint - x) / joint;
    return padding * distance ** 1.65 * Math.sin(phase - distance * 4);
  };
  for (let left = 0; left < joint; left += stripWidth) {
    const length = Math.min(stripWidth, joint - left);
    const offset = bend(left);
    const slope = (bend(left + length) - offset) / length;
    context.setTransform(1, slope, 0, 1, left, padding + offset);
    context.drawImage(image, left, 0, length, height, 0, 0, length, height);
  }
  context.resetTransform();
}

class FarmTadpole extends HTMLElement {
  connectedCallback() {
    const image = this.querySelector('img');
    const canvas = this.querySelector('canvas');
    const context = canvas.getContext('2d');
    if (!context) return;

    const connection = new AbortController();
    this.connection = connection;
    image.decode().then(() => {
      if (connection.signal.aborted) return;
      const { naturalWidth: width, naturalHeight: height } = image;
      const padding = Math.ceil(height * .2);
      const joint = Math.round(width * tailRoot);
      canvas.width = width;
      canvas.height = height + padding * 2;

      let lastTime;
      const render = () => {
        this.frame = null;
        const motion = this.getAnimations().find(animation => animation.animationName === 'farm-tail');
        if (!motion) {
          lastTime = undefined;
          delete this.dataset.ready;
          return;
        }
        const time = motion.currentTime ?? 0;
        if (time !== lastTime) {
          lastTime = time;
          const { duration } = motion.effect.getTiming();
          const phase = (time % duration) / duration * 2 * Math.PI;
          context.clearRect(0, 0, width, canvas.height);
          drawTail(context, image, joint, padding, phase);
          context.drawImage(image, joint, 0, width - joint, height, joint, padding, width - joint, height);
          if (!this.hasAttribute('data-ready')) this.dataset.ready = '';
        }
        this.frame = requestAnimationFrame(render);
      };
      const start = () => {
        this.frame ??= requestAnimationFrame(render);
      };
      this.addEventListener('animationstart', start, { signal: connection.signal });
      start();
    }).catch(() => {});
  }

  disconnectedCallback() {
    this.connection?.abort();
    cancelAnimationFrame(this.frame);
    this.frame = null;
    delete this.dataset.ready;
  }
}

customElements.define('farm-tadpole', FarmTadpole);
