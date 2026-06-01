(function() {
  if (window.__CX_AUTO_ANSWER_LOADED__) return;
  window.__CX_AUTO_ANSWER_LOADED__ = true;

  let isRunning = false;
  let stopRequested = false;
  let isPaused = false;
  let pauseResolve = null;
  let currentConfig = {};
  let answerHistory = [];
  let historyViewOffset = 0;
  let debugEntries = [];

  function createFloatingUI() {
    if (document.getElementById('cx-auto-answer-floating')) return;

    const div = document.createElement('div');
    div.id = 'cx-auto-answer-floating';
    div.innerHTML = `
      <style>
        #cx-auto-answer-floating { position:fixed; bottom:20px; right:20px; z-index:999999; font-family:'Microsoft YaHei',sans-serif; }
        #cx-mini-bar-group {
          background: #2c3e8f;
          color: #fff; font-size: 13px;
          border: 1px solid #1a1a5e;
          display: flex; align-items: center; overflow: hidden;
        }
        #cx-mini-bar-group .cx-bar-left {
          padding: 6px 4px 6px 12px; cursor: pointer; display: flex; align-items: center; gap: 6px;
        }
        #cx-mini-bar-group .cx-bar-divider {
          width: 1px; height: 18px; background: rgba(255,255,255,0.3); margin: 0 4px;
        }
        #cx-mini-bar-group .cx-hamburger {
          padding: 6px 10px 6px 8px; cursor: pointer; display: flex; flex-direction: column; gap: 3px;
        }
        #cx-mini-bar-group .cx-hamburger:hover { background: rgba(255,255,255,0.15); }
        .hamburger-line { display:block; width:14px; height:2px; background:#fff; }
        #cx-auto-answer-floating .cx-toast {
          position: fixed; top: 20px; left: 50%; transform: translateX(-50%); z-index: 9999999;
          background: #333; color: #fff; padding: 10px 20px;
          font-size: 14px; border: 1px solid #000; display: none;
          max-width: 500px; word-break: break-all;
        }
        #cx-auto-answer-floating .cx-toast.success { background: #006600; border-color: #004400; }
        #cx-auto-answer-floating .cx-toast.error { background: #cc0000; border-color: #990000; }
        #cx-auto-answer-floating .cx-toast.warning { background: #996600; color: #fff; border-color: #664400; }
        #cx-auto-answer-floating .cx-progress {
          position: fixed; top: 0; left: 0; width: 100%; height: 3px; z-index: 9999999; display: none;
          background: #2c3e8f;
        }
        #cx-answer-detail {
          position: fixed; top: 10px; right: 10px; transform: none;
          width: 400px; max-height: calc(100vh - 30px); background: #fff;
          border: 1px solid #999; z-index: 9999998; display: none;
          overflow: hidden; flex-direction: column; font-size: 13px;
        }
        #cx-answer-detail.show { display: flex; }
        #cx-answer-detail .detail-header {
          background: #2c3e8f;
          color: #fff; padding: 8px 12px; display: flex; justify-content: space-between; align-items: center;
          border-bottom: 1px solid #1a1a5e; cursor: move;
        }
        #cx-answer-detail .detail-header h3 { margin:0; font-size:14px; font-weight:600; }
        #cx-answer-detail .detail-minimize, #cx-answer-detail .detail-close {
          background: #1a2a6e; border: 1px solid #0f1a4a; color: #fff;
          width: 22px; height: 22px; cursor: pointer; font-size: 12px; line-height: 20px; text-align: center; padding:0;
        }
        #cx-answer-detail .detail-minimize:hover, #cx-answer-detail .detail-close:hover { background: #0f1a4a; }
        #cx-answer-detail .detail-body { padding: 8px 12px; overflow-y: auto; flex: 1; }
        #cx-answer-detail .detail-section { margin-bottom: 6px; }
        #cx-answer-detail .detail-label { font-size:11px; color:#666; margin-bottom:2px; font-weight:600; }
        #cx-answer-detail .detail-content {
          background: #f5f5f5; border: 1px solid #ddd; padding: 4px 8px; color: #000; line-height:1.5;
          font-size: 12px; word-break: break-all; max-height: 70px; overflow-y: auto;
        }
        #cx-answer-detail .detail-content.options-box { max-height: 120px; }
        #cx-answer-detail .detail-content.ai-answer { background: #eef; color: #000; }
        #cx-answer-detail .detail-content .opt-item { padding: 1px 0; }
        #cx-answer-detail .detail-content .opt-item.selected { color: #0044cc; font-weight:600; }
        #cx-answer-detail .detail-footer {
          padding: 6px 12px; border-top: 1px solid #ccc; display: flex; justify-content: space-between;
          align-items: center; font-size: 11px; color: #666; gap: 8px;
        }
        #cx-answer-detail .detail-footer-left { display:flex; align-items:center; gap:8px; }
        #cx-answer-detail .detail-footer-right { display:flex; align-items:center; gap:6px; }
        #cx-answer-detail .detail-btn {
          border: 1px solid #999; padding: 2px 8px; font-size: 11px; cursor: pointer; font-weight: 600;
        }
        #cx-answer-detail .detail-btn.nav {
          padding: 2px 6px; font-family: monospace; font-weight: bold;
        }
        #cx-answer-detail .detail-btn.nav:disabled {
          opacity: 0.35; cursor: default;
        }
        #cx-answer-detail .detail-btn.pause { background: #eee; color: #666; }
        #cx-answer-detail .detail-btn.pause:hover { background: #ddd; }
        #cx-answer-detail .detail-btn.resume { background: #eee; color: #666; }
        #cx-answer-detail .detail-btn.resume:hover { background: #ddd; }
        #cx-answer-detail .detail-btn.stop { background: #eee; color: #666; }
        #cx-answer-detail .detail-btn.stop:hover { background: #ddd; }
        #cx-answer-detail .detail-status { padding: 1px 6px; border: 1px solid #999; font-size: 10px; font-weight:600; }
        #cx-answer-detail .detail-status.pending { background: #eee; color: #666; }
        #cx-answer-detail .detail-status.success { background: #eeffee; color: #006600; border-color: #006600; }
        #cx-answer-detail .detail-status.error { background: #ffeeee; color: #cc0000; border-color: #cc0000; }
        #cx-answer-detail .detail-status.skipped { background: #f0f0f0; color: #888; }
        .cx-detail-dot {
          position: fixed; top: 50px; right: 10px; z-index: 9999998;
          width: 34px; height: 34px; background: #2c3e8f; color: #fff;
          border: 1px solid #1a1a5e;
          display: none; align-items: center; justify-content: center;
          cursor: pointer; font-size: 14px;
        }
        .cx-detail-dot.show { display: flex; }
        .detail-tab-btn {
          background: none; border: 1px solid rgba(255,255,255,0.4); color: rgba(255,255,255,0.7);
          padding: 1px 8px; font-size: 11px; cursor: pointer;
        }
        .detail-tab-btn.active { background: rgba(255,255,255,0.2); color: #fff; border-color: rgba(255,255,255,0.6); }
        .detail-tab-btn:hover { background: rgba(255,255,255,0.15); }
        .debug-empty { color: #999; font-size: 12px; padding: 20px; text-align: center; }
        .debug-entry { margin-bottom: 12px; border: 1px solid #ccc; background: #fafafa; }
        .debug-entry-header {
          background: #e8e8e8; padding: 3px 8px; font-size: 11px; font-weight: 600;
          border-bottom: 1px solid #ccc; display: flex; justify-content: space-between;
        }
        .debug-entry-label { font-size: 10px; color: #666; padding: 2px 8px; }
        .debug-entry-code {
          margin: 0; padding: 6px 8px; font-size: 10px; font-family: 'Consolas','Courier New',monospace;
          background: #fff; white-space: pre-wrap; word-break: break-all; line-height: 1.4;
          max-height: 200px; overflow-y: auto; border-top: 1px dotted #ddd;
        }
      </style>
      <div class="cx-progress" id="cx-progress-bar"></div>
      <div class="cx-toast" id="cx-toast"></div>

      <div id="cx-answer-detail">
        <div class="detail-header">
          <div style="display:flex;align-items:center;gap:10px;">
            <h3 id="detail-title">答题详情</h3>
            <button class="detail-tab-btn active" id="detail-tab-main-btn">答题</button>
            <button class="detail-tab-btn" id="detail-tab-debug-btn">Debug</button>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <button class="detail-minimize" id="detail-minimize-btn" title="最小化">-</button>
            <button class="detail-close" id="detail-close-btn" title="关闭">X</button>
          </div>
        </div>
        <div class="detail-body" id="detail-body-main">
          <div class="detail-section">
            <div class="detail-label">当前题号</div>
            <div class="detail-content" id="detail-number" style="background:#f0f5ff; font-weight:600;"></div>
          </div>
          <div class="detail-section">
            <div class="detail-label">题目类型</div>
            <div class="detail-content" id="detail-type"></div>
          </div>
          <div class="detail-section">
            <div class="detail-label">题目内容</div>
            <div class="detail-content" id="detail-question"></div>
          </div>
          <div class="detail-section">
            <div class="detail-label">选项内容</div>
            <div class="detail-content options-box" id="detail-options"></div>
          </div>
          <div class="detail-section">
            <div class="detail-label">AI 返回答案</div>
            <div class="detail-content ai-answer" id="detail-answer"></div>
          </div>
        </div>
        <div class="detail-body" id="detail-body-debug" style="display:none;">
          <div class="debug-empty" id="debug-empty-msg">暂无调试数据，开始答题后自动记录</div>
          <div id="debug-list"></div>
        </div>
        <div class="detail-footer">
          <div class="detail-footer-left">
            <button class="detail-btn nav" id="detail-prev-btn" title="上一题" disabled>&lt;</button>
            <button class="detail-btn nav" id="detail-next-btn" title="下一题" disabled>&gt;</button>
            <button class="detail-btn pause" id="detail-pause-btn" title="暂停答题">暂停</button>
            <button class="detail-btn stop" id="detail-stop-btn" title="停止答题">停止</button>
          </div>
          <div class="detail-footer-right">
            <span id="detail-progress-text">准备中...</span>
            <span class="detail-status pending" id="detail-status-badge">待处理</span>
          </div>
        </div>
      </div>

      <div class="cx-mini-bar" id="cx-mini-bar-group">
        <div class="cx-bar-left" id="cx-quick-start" title="点击开始自动答题">
          <span>智能答题</span>
        </div>
        <div class="cx-bar-divider"></div>
        <div class="cx-hamburger" id="cx-hamburger-btn" title="打开配置面板">
          <span class="hamburger-line"></span>
          <span class="hamburger-line"></span>
          <span class="hamburger-line"></span>
        </div>
      </div>

      <div class="cx-detail-dot" id="cx-detail-dot" title="展开答题详情">详情</div>
    `;
    document.body.appendChild(div);

    document.getElementById('cx-quick-start').addEventListener('click', async () => {
      if (isRunning) {
        showToast('正在运行中，请等待完成...', 'warning');
        return;
      }
      await startAutoAnswer();
    });

    document.getElementById('cx-hamburger-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      try {
        chrome.runtime.sendMessage({ type: 'OPEN_POPUP' });
      } catch (err) {
        Logger.warn('打开弹窗失败', err);
      }
    });

    document.getElementById('detail-close-btn').addEventListener('click', () => {
      minimizeDetailPanel();
    });

    document.getElementById('detail-minimize-btn').addEventListener('click', () => {
      minimizeDetailPanel();
    });

    document.getElementById('cx-detail-dot').addEventListener('click', () => {
      maximizeDetailPanel();
    });

    document.getElementById('detail-pause-btn').addEventListener('click', () => {
      togglePause();
    });

    document.getElementById('detail-stop-btn').addEventListener('click', () => {
      stopAutoAnswer();
    });

    document.getElementById('detail-prev-btn').addEventListener('click', () => {
      navigatePrev();
    });

    document.getElementById('detail-next-btn').addEventListener('click', () => {
      navigateNext();
    });

    document.getElementById('detail-tab-main-btn').addEventListener('click', () => {
      switchDetailTab('main');
    });

    document.getElementById('detail-tab-debug-btn').addEventListener('click', () => {
      switchDetailTab('debug');
    });

    var detailDrag = { on: false, startX: 0, startY: 0, startLeft: 0, startTop: 0 };

    function onDetailDragStart(e) {
      if (e.target.closest('button')) return;
      var panel = document.getElementById('cx-answer-detail');
      if (!panel || !panel.classList.contains('show')) return;
      var rect = panel.getBoundingClientRect();
      detailDrag.on = true;
      detailDrag.startX = e.clientX;
      detailDrag.startY = e.clientY;
      detailDrag.startLeft = rect.left;
      detailDrag.startTop = rect.top;
      panel.style.right = 'auto';
      panel.style.left = rect.left + 'px';
      panel.style.top = rect.top + 'px';
      e.preventDefault();
    }

    function onDetailDragMove(e) {
      if (!detailDrag.on) return;
      var panel = document.getElementById('cx-answer-detail');
      if (!panel) return;
      var dx = e.clientX - detailDrag.startX;
      var dy = e.clientY - detailDrag.startY;
      var newLeft = detailDrag.startLeft + dx;
      var newTop = detailDrag.startTop + dy;
      newLeft = Math.max(0, Math.min(newLeft, window.innerWidth - 100));
      newTop = Math.max(0, Math.min(newTop, window.innerHeight - 40));
      panel.style.left = newLeft + 'px';
      panel.style.top = newTop + 'px';
    }

    function onDetailDragEnd() {
      detailDrag.on = false;
    }

    document.querySelector('#cx-answer-detail .detail-header').addEventListener('mousedown', onDetailDragStart);
    document.addEventListener('mousemove', onDetailDragMove);
    document.addEventListener('mouseup', onDetailDragEnd);
  }

  function switchDetailTab(tab) {
    var mainBtn = document.getElementById('detail-tab-main-btn');
    var debugBtn = document.getElementById('detail-tab-debug-btn');
    var mainBody = document.getElementById('detail-body-main');
    var debugBody = document.getElementById('detail-body-debug');

    if (tab === 'main') {
      mainBtn.classList.add('active');
      debugBtn.classList.remove('active');
      mainBody.style.display = '';
      debugBody.style.display = 'none';
    } else {
      mainBtn.classList.remove('active');
      debugBtn.classList.add('active');
      mainBody.style.display = 'none';
      debugBody.style.display = '';
      renderDebugTab();
    }
  }

  function renderDebugTab() {
    var emptyMsg = document.getElementById('debug-empty-msg');
    var list = document.getElementById('debug-list');
    if (!list) return;

    if (debugEntries.length === 0) {
      if (emptyMsg) emptyMsg.style.display = '';
      list.innerHTML = '';
      return;
    }
    if (emptyMsg) emptyMsg.style.display = 'none';

    var html = '';
    for (var i = 0; i < debugEntries.length; i++) {
      var entry = debugEntries[i];
      var promptText = entry.prompt || '(空)';
      var responseText = entry.response || '(空)';
      html += '<div class="debug-entry">';
      html += '<div class="debug-entry-header"><span>第' + entry.index + '题</span><span>' + (i + 1) + '/' + debugEntries.length + '</span></div>';
      html += '<div class="debug-entry-label">AI 输入</div>';
      html += '<pre class="debug-entry-code">' + escapeHtml(promptText) + '</pre>';
      html += '<div class="debug-entry-label">AI 输出</div>';
      html += '<pre class="debug-entry-code">' + escapeHtml(responseText) + '</pre>';
      html += '</div>';
    }
    list.innerHTML = html;
  }

  function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function minimizeDetailPanel() {
    const panel = document.getElementById('cx-answer-detail');
    const dot = document.getElementById('cx-detail-dot');
    if (panel) panel.classList.remove('show');
    if (dot) dot.classList.add('show');
  }

  function maximizeDetailPanel() {
    const panel = document.getElementById('cx-answer-detail');
    const dot = document.getElementById('cx-detail-dot');
    if (panel) panel.classList.add('show');
    if (dot) dot.classList.remove('show');
  }

  function togglePause() {
    const btn = document.getElementById('detail-pause-btn');
    if (!isPaused) {
      isPaused = true;
      if (btn) {
        btn.textContent = '继续';
        btn.className = 'detail-btn resume';
        btn.title = '继续答题';
      }
      showToast('答题已暂停', 'warning');
      Logger.info('答题已暂停');
    } else {
      isPaused = false;
      if (btn) {
        btn.textContent = '暂停';
        btn.className = 'detail-btn pause';
        btn.title = '暂停答题';
      }
      if (pauseResolve) {
        pauseResolve();
        pauseResolve = null;
      }
      showToast('答题已继续', 'success');
      Logger.info('答题已继续');
    }
  }

  function resetPauseState() {
    isPaused = false;
    pauseResolve = null;
    const btn = document.getElementById('detail-pause-btn');
    if (btn) {
      btn.textContent = '暂停';
      btn.className = 'detail-btn pause';
      btn.title = '暂停答题';
    }
  }

  async function waitIfPaused() {
    while (isPaused && !stopRequested) {
      await new Promise(resolve => {
        pauseResolve = resolve;
      });
    }
  }

  function updateDetailPanel(q, response, status, progressText) {
    const panel = document.getElementById('cx-answer-detail');
    if (!panel) return;
    if (!panel.classList.contains('show')) {
      panel.classList.add('show');
    }

    const numberEl = document.getElementById('detail-number');
    const typeEl = document.getElementById('detail-type');
    const questionEl = document.getElementById('detail-question');
    const optionsEl = document.getElementById('detail-options');
    const answerEl = document.getElementById('detail-answer');
    const progressEl = document.getElementById('detail-progress-text');
    const badgeEl = document.getElementById('detail-status-badge');
    const titleEl = document.getElementById('detail-title');

    titleEl.textContent = `答题详情 - 第 ${q.index} 题`;
    numberEl.textContent = `第 ${q.index} 题`;
    typeEl.textContent = q.typeName || q.type || '未知';

    const qText = q.questionText || '（无题目文本）';
    questionEl.textContent = qText.length > 200 ? qText.substring(0, 200) + '...' : qText;

    if (q.options && q.options.length > 0) {
      let optionsHtml = '';
      if (q.options[0].isFillBlank) {
        q.options.forEach((opt, i) => {
          optionsHtml += `<div class="opt-item">${opt.label}: ______</div>`;
        });
      } else {
        const sorted = [...q.options].sort((a, b) => {
          const la = a.displayLabel || a.label;
          const lb = b.displayLabel || b.label;
          return la.localeCompare(lb, 'zh');
        });
        sorted.forEach(opt => {
          const visibleLabel = opt.displayLabel || opt.label;
          const isSelected = response && response.answer &&
            (response.answer === visibleLabel ||
             (Array.isArray(response.answer) && response.answer.indexOf(visibleLabel) >= 0));
          optionsHtml += `<div class="opt-item${isSelected ? ' selected' : ''}">${visibleLabel}. ${opt.text}</div>`;
        });
      }
      optionsEl.innerHTML = optionsHtml;
    } else {
      optionsEl.textContent = '（无选项内容）';
    }

    if (response && response.answer) {
      const ans = response.answer;
      if (typeof ans === 'string') {
        answerEl.textContent = ans;
      } else if (Array.isArray(ans)) {
        answerEl.textContent = ans.join(', ');
      } else if (typeof ans === 'object') {
        answerEl.textContent = JSON.stringify(ans, null, 2);
      }
      if (response.reason) {
        answerEl.textContent += `\n\n理由: ${response.reason}`;
      }
    } else if (response && response.error) {
      answerEl.textContent = '错误: ' + response.error;
    } else {
      answerEl.textContent = '等待AI返回...';
    }

    if (progressText) {
      progressEl.textContent = progressText;
    }

    if (status === 'pending') {
      badgeEl.textContent = '处理中';
      badgeEl.className = 'detail-status pending';
    } else if (status === 'success') {
      badgeEl.textContent = '已完成';
      badgeEl.className = 'detail-status success';
    } else if (status === 'error') {
      badgeEl.textContent = '失败';
      badgeEl.className = 'detail-status error';
    } else if (status === 'skipped') {
      badgeEl.textContent = '已跳过';
      badgeEl.className = 'detail-status skipped';
    }

    var existingIdx = -1;
    for (var hi = 0; hi < answerHistory.length; hi++) {
      if (answerHistory[hi].q.index === q.index) { existingIdx = hi; break; }
    }
    var entry = { q: q, response: response, status: status, progressText: progressText };
    if (existingIdx >= 0) {
      answerHistory[existingIdx] = entry;
    } else {
      answerHistory.push(entry);
    }

    historyViewOffset = 0;
    updateNavButtons();
  }

  function updateNavButtons() {
    var prevBtn = document.getElementById('detail-prev-btn');
    var nextBtn = document.getElementById('detail-next-btn');
    if (!prevBtn || !nextBtn) return;
    var total = answerHistory.length;
    if (total === 0) {
      prevBtn.disabled = true;
      nextBtn.disabled = true;
      return;
    }
    var currentIdx = total - 1 + historyViewOffset;
    prevBtn.disabled = (currentIdx <= 0);
    nextBtn.disabled = (historyViewOffset >= 0);
  }

  function showHistoryItem(historyIdx) {
    var entry = answerHistory[historyIdx];
    if (!entry) return;
    var q = entry.q;
    var response = entry.response;
    var status = entry.status;
    var progressText = entry.progressText;
    var total = answerHistory.length;

    var titleEl = document.getElementById('detail-title');
    var numberEl = document.getElementById('detail-number');
    var typeEl = document.getElementById('detail-type');
    var questionEl = document.getElementById('detail-question');
    var optionsEl = document.getElementById('detail-options');
    var answerEl = document.getElementById('detail-answer');
    var progressEl = document.getElementById('detail-progress-text');
    var badgeEl = document.getElementById('detail-status-badge');

    titleEl.textContent = '答题详情 - 第 ' + q.index + ' 题';
    numberEl.textContent = '第 ' + q.index + ' 题 [记录 ' + (historyIdx + 1) + '/' + total + ']';
    typeEl.textContent = q.typeName || q.type || '未知';

    var qText = q.questionText || '（无题目文本）';
    questionEl.textContent = qText.length > 200 ? qText.substring(0, 200) + '...' : qText;

    if (q.options && q.options.length > 0) {
      var optionsHtml = '';
      if (q.options[0].isFillBlank) {
        q.options.forEach(function(opt, i) {
          optionsHtml += '<div class="opt-item">' + opt.label + ': ______</div>';
        });
      } else {
        var sorted = [].concat(q.options).sort(function(a, b) {
          return (a.displayLabel || a.label).localeCompare(b.displayLabel || b.label, 'zh');
        });
        sorted.forEach(function(opt) {
          var visibleLabel = opt.displayLabel || opt.label;
          var isSelected = response && response.answer &&
            (response.answer === visibleLabel ||
             (Array.isArray(response.answer) && response.answer.indexOf(visibleLabel) >= 0));
          optionsHtml += '<div class="opt-item' + (isSelected ? ' selected' : '') + '">' + visibleLabel + '. ' + opt.text + '</div>';
        });
      }
      optionsEl.innerHTML = optionsHtml;
    } else {
      optionsEl.textContent = '（无选项内容）';
    }

    if (response && response.answer) {
      var ans = response.answer;
      if (typeof ans === 'string') {
        answerEl.textContent = ans;
      } else if (Array.isArray(ans)) {
        answerEl.textContent = ans.join(', ');
      } else if (typeof ans === 'object') {
        answerEl.textContent = JSON.stringify(ans, null, 2);
      }
      if (response.reason) {
        answerEl.textContent += '\n\n理由: ' + response.reason;
      }
    } else if (response && response.error) {
      answerEl.textContent = '错误: ' + response.error;
    } else {
      answerEl.textContent = '等待AI返回...';
    }

    if (progressText) {
      progressEl.textContent = progressText;
    }

    if (status === 'pending') {
      badgeEl.textContent = '处理中';
      badgeEl.className = 'detail-status pending';
    } else if (status === 'success') {
      badgeEl.textContent = '已完成';
      badgeEl.className = 'detail-status success';
    } else if (status === 'error') {
      badgeEl.textContent = '失败';
      badgeEl.className = 'detail-status error';
    } else if (status === 'skipped') {
      badgeEl.textContent = '已跳过';
      badgeEl.className = 'detail-status skipped';
    }
  }

  function navigatePrev() {
    if (answerHistory.length === 0) return;
    historyViewOffset--;
    var currentIdx = answerHistory.length - 1 + historyViewOffset;
    if (currentIdx < 0) { historyViewOffset = -(answerHistory.length - 1); return; }
    showHistoryItem(currentIdx);
    updateNavButtons();
  }

  function navigateNext() {
    if (answerHistory.length === 0) return;
    historyViewOffset++;
    if (historyViewOffset > 0) { historyViewOffset = 0; return; }
    var currentIdx = answerHistory.length - 1 + historyViewOffset;
    showHistoryItem(currentIdx);
    updateNavButtons();
  }

  let toastTimer = null;
  function showToast(msg, type) {
    const toast = document.getElementById('cx-toast');
    if (!toast) return;
    toast.className = 'cx-toast ' + (type || '');
    toast.textContent = msg;
    toast.style.display = 'block';
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.style.display = 'none'; }, 3000);
  }

  function updateProgress(current, total) {
    const bar = document.getElementById('cx-progress-bar');
    if (!bar) return;
    bar.style.display = 'block';
    const pct = total > 0 ? (current / total) * 100 : 0;
    bar.style.width = pct + '%';
    if (pct >= 100) {
      setTimeout(() => { bar.style.display = 'none'; bar.style.width = '0%'; }, 1000);
    }
  }

  async function loadConfigFromStorage() {
    try {
      const stored = await chrome.storage.local.get('config');
      currentConfig = stored.config || {};
      if (currentConfig.debugMode) {
        Logger.setDebug(true);
      }
    } catch (e) {
      Logger.warn('加载配置失败', e);
    }
  }

  function findQuestions() {
    const questionEls = document.querySelectorAll('.TiMu .questionLi');
    Logger.info(`检测到 ${questionEls.length} 道题目`);

    const questions = [];
    questionEls.forEach((el, index) => {
      const typeName = el.getAttribute('typename') || '';
      const questionId = el.getAttribute('data') || '';
      const titleEl = el.querySelector('h3.mark_name');
      if (!titleEl) return;

      const shallow = titleEl.querySelector('.colorShallow');
      let questionText = titleEl.textContent || '';
      if (shallow) questionText = questionText.replace(shallow.textContent, '');
      questionText = questionText.replace(/^\d+\.\s*/, '').trim();

      const answerTypeInput = el.querySelector('input[name^="answertype"]');
      const answerType = answerTypeInput ? parseInt(answerTypeInput.value) : -1;

      const options = [];
      const answerBgDivs = el.querySelectorAll('.answerBg');
      if (answerBgDivs.length > 0) {
        answerBgDivs.forEach(div => {
          const labelEl = div.querySelector('.num_option');
          const textEl = div.querySelector('.answer_p');
          const ariaLabel = div.getAttribute('aria-label') || '';
          const displayText = labelEl ? labelEl.textContent.trim() : '';
          const dataLabel = labelEl ? labelEl.getAttribute('data') : '';
          if (dataLabel && displayText && dataLabel !== displayText.replace('.', '')) {
            Logger.warn('第' + (index + 1) + '题 选项标签不匹配: data="' + dataLabel + '" 显示="' + displayText + '"');
          }
          options.push({
            label: dataLabel,
            displayLabel: displayText,
            text: textEl ? textEl.textContent.trim() : ariaLabel.replace('选择', ''),
            element: div,
            qid: div.getAttribute('qid') || questionId,
            qtype: div.getAttribute('qtype') || '0'
          });
        });
      } else {
        const tiankongDivs = el.querySelectorAll('.Answer');
        tiankongDivs.forEach((div, i) => {
          const labelEl = div.querySelector('.tiankong');
          const textarea = div.querySelector('textarea');
          const iframe = div.querySelector('iframe');
          options.push({
            label: labelEl ? labelEl.textContent.trim() : `填空${i + 1}`,
            text: '',
            element: div,
            textarea: textarea,
            iframe: iframe,
            isFillBlank: true
          });
        });
      }

      questions.push({
        id: questionId,
        index: index + 1,
        typeName: typeName,
        questionText: questionText,
        options: options,
        element: el,
        answerTypeInput: answerTypeInput,
        answerType: answerType
      });
    });

    return questions;
  }

  async function fillAnswer(question, answerData, config) {
    const type = answerData.type || question.typeName;
    const answer = answerData.answer;

    if (ANTI_CHEAT.shouldSkipQuestion(config.accuracyRate || 95)) {
      Logger.info(`第${question.index}题: 根据准确率配置跳过`);
      return { success: true, skipped: true };
    }

    try {
      switch (type) {
        case 'single_choice':
          await fillSingleChoice(question, answer, config);
          break;
        case 'multi_choice':
          await fillMultiChoice(question, answer, config);
          break;
        case 'judge':
          await fillJudge(question, answer, config);
          break;
        case 'fill_blank':
        case '填空题':
          await fillBlank(question, answer, config);
          break;
        case 'short_answer':
        case 'essay':
        case '简答题':
        case '论述题':
          await fillShortAnswer(question, answer, config);
          break;
        default:
          await fillGeneric(question, answer, config);
      }
      Logger.info(`第${question.index}题: 答案已填写`);
      return { success: true };
    } catch (err) {
      Logger.error(`第${question.index}题填写失败`, err);
      return { success: false, error: err.message };
    }
  }

  function findOptionByLabel(options, answer) {
    var visibleAnswer = answer;
    for (var i = 0; i < options.length; i++) {
      var opt = options[i];
      var vLabel = opt.displayLabel || opt.label;
      if (vLabel === visibleAnswer) return opt;
      if (opt.label === visibleAnswer) return opt;
    }
    return null;
  }

  async function fillSingleChoice(question, answer, config) {
    var targetOption = findOptionByLabel(question.options, answer);
    if (!targetOption) {
      var idx = parseInt(answer);
      if (!isNaN(idx) && idx >= 0 && idx < question.options.length) {
        await selectChoiceOption(question.options[idx], config);
        return;
      }
      Logger.warn('第' + question.index + '题: 未找到选项' + answer);
      return;
    }
    await selectChoiceOption(targetOption, config);
  }

  async function fillMultiChoice(question, answers, config) {
    var answerList = Array.isArray(answers) ? answers : [answers];
    for (var a = 0; a < answerList.length; a++) {
      var ans = answerList[a];
      var target = findOptionByLabel(question.options, ans);
      if (target) {
        await selectChoiceOption(target, config);
        await ANTI_CHEAT.randomDelay(300, 800);
      } else {
        Logger.warn('第' + question.index + '题: 多选题未找到选项' + ans);
      }
    }
  }

  async function fillJudge(question, answer, config) {
    var normalizedAnswer = answer.includes('正确') || answer.toLowerCase() === 'true' || answer === '√' ? '正确' : '错误';
    var target = question.options.find(function(opt) {
      return opt.text.includes(normalizedAnswer) ||
        (opt.displayLabel || opt.label) === (normalizedAnswer === '正确' ? '对' : '错');
    });
    if (target) {
      await selectChoiceOption(target, config);
    } else if (question.options.length === 2) {
      const idx = normalizedAnswer === '正确' ? 0 : 1;
      await selectChoiceOption(question.options[idx], config);
    }
  }

  async function selectChoiceOption(option, config) {
    const el = option.element;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });

    const delayMin = (config.delayMin || 3) * 1000;
    const delayMax = (config.delayMax || 10) * 1000;
    await ANTI_CHEAT.randomDelay(delayMin, delayMax);

    await ANTI_CHEAT.simulateClick(el);
    await ANTI_CHEAT.randomDelay(50, 150);

    el.click();
    await ANTI_CHEAT.randomDelay(100, 300);

    if (typeof addChoice === 'function') {
      const hiddenInput = document.getElementById('answer' + option.qid);
      if (hiddenInput && hiddenInput.value) {
        Logger.debug(`第${option.qid}题 已通过click选中, answerInput值: ${hiddenInput.value}`);
      }
    }
  }

  function getActualSelectedAnswer(question) {
    if (!question || !question.options || question.options.length === 0) return null;

    for (var i = 0; i < question.options.length; i++) {
      var opt = question.options[i];
      if (opt.isFillBlank) continue;

      var el = opt.element;
      if (!el) continue;

      if (el.classList.contains('check_answer') || el.classList.contains('answerBgHover')) {
        return opt.displayLabel || opt.label;
      }

      var inner = el.querySelector('.check_answer, .check_answerHover, [class*="check"]');
      if (inner) return opt.displayLabel || opt.label;
    }

    var hiddenInput = document.getElementById('answer' + question.id);
    if (hiddenInput && hiddenInput.value) {
      var val = hiddenInput.value.trim();
      for (var j = 0; j < question.options.length; j++) {
        var opt = question.options[j];
        if ((opt.displayLabel || opt.label) === val) return val;
        if (opt.label === val) return val;
      }
      return val;
    }

    return null;
  }

  async function fillBlank(question, answer, config) {
    const answers = Array.isArray(answer) ? answer : [answer];

    for (let i = 0; i < question.options.length; i++) {
      if (stopRequested) break;
      const opt = question.options[i];
      const ans = answers[i] || answers[0] || '';

      let filled = false;

      if (opt.textarea && opt.textarea.id) {
        try {
          const editor = UE.getEditor(opt.textarea.id);
          if (editor && editor.ready && typeof editor.setContent === 'function') {
            await new Promise(resolve => {
              editor.ready(function() {
                editor.setContent(ans);
                resolve();
              });
            });
            filled = true;
            Logger.debug(`填空题第${i + 1}空 通过UE.setContent填入: ${ans}`);
          }
        } catch (e) {
          Logger.debug(`UE.getEditor失败, 尝试iframe方式`, e);
        }
      }

      if (!filled && opt.iframe) {
        try {
          const doc = opt.iframe.contentDocument || opt.iframe.contentWindow.document;
          if (doc && doc.body) {
            doc.body.focus();
            doc.body.innerHTML = ans ? `<p>${ans}</p>` : '<p><br></p>';
            doc.body.dispatchEvent(new Event('input', { bubbles: true }));
            if (opt.textarea) {
              opt.textarea.value = ans;
              opt.textarea.dispatchEvent(new Event('input', { bubbles: true }));
              opt.textarea.dispatchEvent(new Event('change', { bubbles: true }));
            }
            filled = true;
            Logger.debug(`填空题第${i + 1}空 通过iframe body填入: ${ans}`);
          }
        } catch (e) {
          Logger.debug(`iframe方式失败`);
        }
      }

      if (typeof loadEditorAnswerd === 'function' && question.answerType !== undefined) {
        try {
          loadEditorAnswerd(question.id, question.answerType);
          Logger.debug(`填空题 已调用loadEditorAnswerd(${question.id}, ${question.answerType})`);
        } catch (e) {}
      }

      await ANTI_CHEAT.randomDelay(500, 1500);
    }
  }

  async function fillTextareaValue(textarea, text, config) {
    const typeDelayMin = config.typeDelayMin || 50;
    const typeDelayMax = config.typeDelayMax || 200;

    for (let i = 0; i < text.length; i++) {
      textarea.value += text[i];
      textarea.dispatchEvent(new KeyboardEvent('keydown', { key: text[i], bubbles: true }));
      textarea.dispatchEvent(new KeyboardEvent('keypress', { key: text[i], bubbles: true }));
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      textarea.dispatchEvent(new KeyboardEvent('keyup', { key: text[i], bubbles: true }));
      await ANTI_CHEAT.randomDelay(typeDelayMin, typeDelayMax);
    }
  }

  async function fillShortAnswer(question, answer, config) {
    const answerText = typeof answer === 'string' ? answer : JSON.stringify(answer);

    if (question.options.length > 0 && question.options[0].isFillBlank) {
      await fillBlank(question, [answerText], config);
      return;
    }

    const textareas = question.element.querySelectorAll('textarea');
    if (textareas.length > 0) {
      const ta = textareas[0];
      let filled = false;
      if (ta.id) {
        try {
          const editor = UE.getEditor(ta.id);
          if (editor && editor.ready && typeof editor.setContent === 'function') {
            await new Promise(resolve => {
              editor.ready(function() {
                editor.setContent(answerText);
                resolve();
              });
            });
            filled = true;
            Logger.debug(`简答题 通过UE.setContent填入`);
          }
        } catch (e) {}
      }
      if (!filled) {
        ta.style.display = 'block';
        ta.focus();
        ta.value = '';
        await fillTextareaValue(ta, answerText, config);
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        ta.dispatchEvent(new Event('change', { bubbles: true }));
        ta.dispatchEvent(new Event('blur', { bubbles: true }));
      }
      if (typeof loadEditorAnswerd === 'function' && question.answerType !== undefined) {
        try { loadEditorAnswerd(question.id, question.answerType); } catch(e) {}
      }
      return;
    }

    const iframes = question.element.querySelectorAll('iframe');
    if (iframes.length > 0) {
      const doc = iframes[0].contentDocument || iframes[0].contentWindow.document;
      if (doc && doc.body) {
        doc.body.focus();
        doc.body.innerHTML = `<p>${answerText}</p>`;
        doc.body.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
  }

  async function fillGeneric(question, answer, config) {
    if (question.options.length > 0) {
      if (typeof answer === 'string' && answer.length === 1) {
        await fillSingleChoice(question, answer, config);
      } else if (Array.isArray(answer)) {
        await fillMultiChoice(question, answer, config);
      } else {
        await fillShortAnswer(question, answer, config);
      }
    } else {
      await fillShortAnswer(question, answer, config);
    }
  }

  function triggerSave() {
    if (typeof saveWork === 'function') {
      saveWork();
      showToast('答案已保存', 'success');
      Logger.info('已触发保存操作');
      return true;
    }

    const saveBtn = document.querySelector('a[onclick*="saveWork"]');
    if (saveBtn) {
      saveBtn.click();
      showToast('答案已保存', 'success');
      Logger.info('已触发保存操作');
      return true;
    }

    Logger.warn('未找到保存按钮');
    showToast('未找到保存按钮，请手动保存', 'warning');
    return false;
  }

  async function startAutoAnswer(startIndex) {
    if (isRunning) {
      showToast('正在运行中...', 'warning');
      return;
    }

    await loadConfigFromStorage();

    if (!currentConfig.apiKey) {
      showToast('请先在弹窗中配置API密钥', 'error');
      try {
        chrome.runtime.sendMessage({ type: 'OPEN_POPUP' });
      } catch (e) {}
      return;
    }

    isRunning = true;
    stopRequested = false;
    resetPauseState();
    answerHistory = [];
    historyViewOffset = 0;
    debugEntries = [];

    const questions = findQuestions();
    if (questions.length === 0) {
      showToast('未检测到题目', 'error');
      isRunning = false;
      return;
    }

    const start = Math.max(0, Math.min((startIndex || 1) - 1, questions.length - 1));
    const order = [];
    for (let i = start; i < questions.length; i++) order.push(i);
    for (let i = 0; i < start; i++) order.push(i);

    const totalOrdered = order.length;
    const total = questions.length;
    showToast(`检测到 ${total} 道题目，从第 ${start + 1} 题开始作答...`, 'success');
    Logger.info(`开始处理 ${total} 道题目，起始于第 ${start + 1} 题`);

    let completedCount = 0;
    let errorCount = 0;

    const antiCheatFlags = ANTI_CHEAT.detectAntiCheat();
    if (antiCheatFlags.length > 0) {
      Logger.warn(`检测到反作弊机制: ${antiCheatFlags.join(', ')}`);
    }

    for (let step = 0; step < totalOrdered; step++) {
      await waitIfPaused();
      if (stopRequested) {
        showToast(`答题已停止 (已答 ${completedCount + errorCount}/${total} 题)`, 'warning');
        break;
      }

      const i = order[step];
      const q = questions[i];
      const displayIdx = step + 1;
      updateProgress(displayIdx, totalOrdered);
      updateDetailPanel(q, null, 'pending', `第 ${displayIdx}/${totalOrdered} 题（题号${q.index}）处理中...`);

      try {
        const response = await chrome.runtime.sendMessage({
          type: 'PROCESS_SINGLE',
          payload: { question: q }
        });

        if (response.error) {
          errorCount++;
          Logger.error(`第${q.index}题 API错误: ${response.error}`);
          updateDetailPanel(q, response, 'error', `第 ${displayIdx}/${totalOrdered} 题 - API错误`);
          showToast(`第${q.index}题失败: ${response.error}`, 'error');
          continue;
        }

        if (response.answer) {
          if (response.answer._debugPrompt !== undefined || response.answer._debugResponse !== undefined) {
            debugEntries.push({
              index: q.index,
              prompt: response.answer._debugPrompt || '',
              response: response.answer._debugResponse || ''
            });
            if (document.getElementById('detail-body-debug') && document.getElementById('detail-body-debug').style.display !== 'none') {
              renderDebugTab();
            }
          }
          updateDetailPanel(q, response.answer, 'pending', `正在填写第 ${displayIdx}/${totalOrdered} 题...`);

          const fillResult = await fillAnswer(q, response.answer, currentConfig);
          if (fillResult.success && !fillResult.skipped) {
            completedCount++;
            var actualAnswer = getActualSelectedAnswer(q);
            if (actualAnswer && response.answer) {
              response.answer.answer = actualAnswer;
            }
            updateDetailPanel(q, response.answer, 'success', `第 ${displayIdx}/${totalOrdered} 题 - 已完成`);
          } else if (fillResult.skipped) {
            completedCount++;
            updateDetailPanel(q, response.answer, 'skipped', `第 ${displayIdx}/${totalOrdered} 题 - 已跳过(准确率配置)`);
          } else {
            errorCount++;
            updateDetailPanel(q, response.answer, 'error', `第 ${displayIdx}/${totalOrdered} 题 - 填写失败`);
            showToast(`第${q.index}题填写失败: ${fillResult.error}`, 'error');
          }
        }
      } catch (err) {
        errorCount++;
        Logger.error(`第${q.index}题处理失败`, err);
        updateDetailPanel(q, { error: err.message }, 'error', `第 ${displayIdx}/${totalOrdered} 题 - 处理失败`);
        showToast(`第${q.index}题失败: ${err.message}`, 'error');
      }

      if (step < totalOrdered - 1 && !stopRequested) {
        const delayMin = (currentConfig.delayMin || 3) * 1000;
        const delayMax = (currentConfig.delayMax || 10) * 1000;
        await ANTI_CHEAT.randomDelay(delayMin, delayMax);
      }
    }

    updateProgress(totalOrdered, totalOrdered);

    if (!stopRequested) {
      setTimeout(() => {
        triggerSave();
      }, 1500);
    }

    const msg = stopRequested
      ? `已停止 (成功: ${completedCount}, 失败: ${errorCount}/${total})`
      : `答题完成 (成功: ${completedCount}, 失败: ${errorCount}/${total}，已自动保存)`;
    showToast(msg, 'success');
    Logger.info(msg);

    resetPauseState();
    isRunning = false;
  }

  function stopAutoAnswer() {
    stopRequested = true;
    Logger.info('用户请求停止答题');
  }

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    switch (message.type) {
      case 'GET_QUESTIONS': {
        const questions = findQuestions();
        const sections = [];
        const h2s = document.querySelectorAll('.TiMu h2.type_tit');
        h2s.forEach(h2 => sections.push(h2.textContent.trim()));

        const questionsForPopup = questions.map(q => ({
          id: q.id,
          index: q.index,
          typeName: q.typeName,
          questionText: q.questionText.substring(0, 100),
          optionsCount: q.options.length
        }));

        sendResponse({ questions: questionsForPopup, sections, total: questions.length });
        return true;
      }

      case 'START_AUTO_ANSWER': {
        const startIdx = (message && message.payload && message.payload.startIndex) || 1;
        startAutoAnswer(startIdx).then(() => {
          sendResponse({ success: true });
        }).catch(err => {
          sendResponse({ success: false, error: err.message });
        });
        return true;
      }

      case 'STOP_AUTO_ANSWER':
        stopAutoAnswer();
        sendResponse({ success: true });
        return true;

      case 'GET_STATUS':
        sendResponse({
          isRunning,
          pageReady: document.querySelector('.TiMu') !== null
        });
        return true;

      case 'TRIGGER_SAVE':
        const saved = triggerSave();
        sendResponse({ success: saved });
        return true;
    }
    return false;
  });

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    createFloatingUI();
  } else {
    window.addEventListener('DOMContentLoaded', createFloatingUI);
  }

  loadConfigFromStorage();
  Logger.info('学习通智能答题助手 Content Script 已加载');
})();
