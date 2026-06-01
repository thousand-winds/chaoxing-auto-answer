const ANTI_CHEAT = (() => {
  function randomDelay(minMs, maxMs) {
    const delay = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
    return new Promise(resolve => setTimeout(resolve, delay));
  }

  function simulateHumanMouseMove(targetElement) {
    return new Promise(resolve => {
      const rect = targetElement.getBoundingClientRect();
      const targetX = rect.left + rect.width * (0.3 + Math.random() * 0.4);
      const targetY = rect.top + rect.height * (0.3 + Math.random() * 0.4);

      const startX = Math.random() * window.innerWidth;
      const startY = Math.random() * window.innerHeight;

      const steps = 8 + Math.floor(Math.random() * 12);
      let step = 0;

      function move() {
        if (step >= steps) {
          const mouseMoveEvent = new MouseEvent('mousemove', {
            bubbles: true,
            cancelable: true,
            clientX: targetX,
            clientY: targetY
          });
          document.dispatchEvent(mouseMoveEvent);

          const mouseOverEvent = new MouseEvent('mouseover', {
            bubbles: true,
            cancelable: true,
            clientX: targetX,
            clientY: targetY,
            view: window
          });
          targetElement.dispatchEvent(mouseOverEvent);

          resolve();
          return;
        }

        const progress = step / steps;
        const easedProgress = progress < 0.5
          ? 2 * progress * progress
          : -1 + (4 - 2 * progress) * progress;

        const currentX = startX + (targetX - startX) * easedProgress;
        const currentY = startY + (targetY - startY) * easedProgress;

        const moveEvent = new MouseEvent('mousemove', {
          bubbles: true,
          cancelable: true,
          clientX: currentX,
          clientY: currentY,
          view: window
        });
        document.dispatchEvent(moveEvent);

        step++;
        const interval = 5 + Math.random() * 15;
        setTimeout(move, interval);
      }

      move();
    });
  }

  async function simulateTyping(element, text, config = {}) {
    const minDelay = config.minTypeDelay || 50;
    const maxDelay = config.maxTypeDelay || 200;
    const mistakeRate = config.mistakeRate || 0.02;

    if (!element) return;

    if (element.tagName === 'TEXTAREA') {
      element.focus();
      element.value = '';

      for (let i = 0; i < text.length; i++) {
        if (Math.random() < mistakeRate) {
          const wrongChar = String.fromCharCode(
            text.charCodeAt(i) + Math.floor(Math.random() * 3) - 1
          );
          element.value += wrongChar;
          element.dispatchEvent(new Event('input', { bubbles: true }));
          await randomDelay(80, 150);
          element.value = element.value.slice(0, -1);
          element.dispatchEvent(new Event('input', { bubbles: true }));
          await randomDelay(50, 100);
        }

        element.value += text[i];
        element.dispatchEvent(new Event('input', { bubbles: true }));
        element.dispatchEvent(new KeyboardEvent('keydown', { key: text[i], bubbles: true }));
        element.dispatchEvent(new KeyboardEvent('keypress', { key: text[i], bubbles: true }));
        element.dispatchEvent(new KeyboardEvent('keyup', { key: text[i], bubbles: true }));

        await randomDelay(minDelay, maxDelay);
      }

      element.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (element.contentWindow && element.contentWindow.document) {
      const doc = element.contentWindow.document;
      const body = doc.body;
      if (body) {
        body.focus();
        body.innerHTML = '';
        if (text) {
          body.innerHTML = `<p>${text}</p>`;
        }
        body.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
  }

  async function simulateClick(element) {
    if (!element) return;

    await simulateHumanMouseMove(element);
    await randomDelay(100, 400);

    element.focus();

    const events = [
      new MouseEvent('mouseenter', { bubbles: true, view: window }),
      new MouseEvent('mouseover', { bubbles: true, view: window }),
      new MouseEvent('mousedown', { bubbles: true, view: window }),
      new MouseEvent('mouseup', { bubbles: true, view: window })
    ];

    for (const evt of events) {
      element.dispatchEvent(evt);
      await randomDelay(20, 80);
    }
  }

  async function simulateHoverOnly(element) {
    if (!element) return;
    await simulateHumanMouseMove(element);
    await randomDelay(100, 300);
    element.focus();
    element.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true, view: window }));
    element.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, view: window }));
  }

  function shouldSkipQuestion(accuracyRate) {
    if (accuracyRate >= 100) return false;
    return Math.random() * 100 > accuracyRate;
  }

  function detectAntiCheat() {
    const indicators = [];

    if (document.querySelector('[class*="verify"]')) {
      indicators.push('验证码检测');
    }

    const scripts = document.querySelectorAll('script');
    const scriptTexts = Array.from(scripts).map(s => s.textContent || '').join(' ');
    if (scriptTexts.includes('mouseleave') && scriptTexts.includes('blur')) {
      indicators.push('页面失焦监控');
    }
    if (scriptTexts.includes('visibilitychange')) {
      indicators.push('页面可见性监控');
    }
    if (scriptTexts.includes('copy') && scriptTexts.includes('paste')) {
      indicators.push('复制粘贴监控');
    }

    if (document.querySelector('[id*="pop"][id*="warning"]')) {
      indicators.push('切屏警告');
    }

    return indicators;
  }

  function blockPasteDetection() {
    const scripts = document.querySelectorAll('script');
    scripts.forEach(s => {
      if (s.textContent && s.textContent.includes('editorPaste')) {
        Logger.info('已检测到粘贴检测脚本');
      }
    });
  }

  return {
    randomDelay,
    simulateHumanMouseMove,
    simulateTyping,
    simulateClick,
    simulateHoverOnly,
    shouldSkipQuestion,
    detectAntiCheat,
    blockPasteDetection
  };
})();
