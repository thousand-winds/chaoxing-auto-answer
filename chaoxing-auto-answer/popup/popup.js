(function() {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const state = {
    apiKey: '',
    isRunning: false,
    pageReady: false,
    questionCount: 0,
    config: {}
  };

  function addLog(msg, level) {
    const container = $('#log-container');
    if (!container) return;
    const entry = document.createElement('div');
    entry.className = 'log-entry log-' + (level || 'info');
    const ts = new Date().toLocaleTimeString();
    entry.textContent = `[${ts}] ${msg}`;
    container.prepend(entry);

    while (container.children.length > 100) {
      container.lastChild.remove();
    }
  }

  async function loadConfig() {
    try {
      const response = await chrome.runtime.sendMessage({ type: 'GET_CONFIG' });
      state.config = response;
      state.apiKey = response.apiKey || '';

      $('#api-key').value = state.apiKey;
      $('#delay-min').value = response.delayMin || 3;
      $('#delay-max').value = response.delayMax || 10;
      $('#type-delay-min').value = response.typeDelayMin || 50;
      $('#type-delay-max').value = response.typeDelayMax || 200;
      $('#accuracy-rate').value = response.accuracyRate || 95;
      $('#accuracy-val').textContent = (response.accuracyRate || 95) + '%';
      $('#debug-mode').checked = response.debugMode || false;
      $('#auto-save').checked = response.autoSave || false;
      $('#api-base').value = response.apiBase || '';
      $('#api-model').value = response.model || '';

      addLog('配置已加载', 'success');
    } catch (err) {
      addLog('加载配置失败: ' + err.message, 'error');
    }
  }

  async function saveConfig() {
    const config = {
      apiKey: $('#api-key').value.trim(),
      delayMin: parseInt($('#delay-min').value) || 3,
      delayMax: parseInt($('#delay-max').value) || 10,
      typeDelayMin: parseInt($('#type-delay-min').value) || 50,
      typeDelayMax: parseInt($('#type-delay-max').value) || 200,
      accuracyRate: parseInt($('#accuracy-rate').value) || 95,
      debugMode: $('#debug-mode').checked,
      autoSave: $('#auto-save').checked,
      apiBase: $('#api-base').value.trim(),
      model: $('#api-model').value.trim()
    };

    try {
      await chrome.runtime.sendMessage({
        type: 'SAVE_CONFIG',
        payload: config
      });
      state.config = config;
      state.apiKey = config.apiKey;
      addLog('配置已保存', 'success');
      alertMessage('配置已保存', 'success');
    } catch (err) {
      addLog('保存配置失败: ' + err.message, 'error');
      alertMessage('保存失败: ' + err.message, 'error');
    }
  }

  async function testApiKey() {
    const apiKey = $('#api-key').value.trim();
    if (!apiKey) {
      alertMessage('请先输入API密钥', 'warning');
      return;
    }

    const testResult = $('#api-test-result');
    testResult.className = 'test-result';
    testResult.style.display = 'block';
    testResult.textContent = '正在验证...';

    addLog('正在测试API密钥...', 'info');

    try {
      const response = await chrome.runtime.sendMessage({
        type: 'TEST_API_KEY',
        payload: {
          apiKey,
          apiBase: $('#api-base').value.trim(),
          model: $('#api-model').value.trim()
        }
      });

      if (response.success) {
        testResult.className = 'test-result success';
        testResult.textContent = '✅ ' + response.message;
        addLog('API密钥验证通过', 'success');
        await saveConfig();
        addLog('API密钥已自动保存', 'success');
      } else {
        testResult.className = 'test-result error';
        testResult.textContent = '❌ ' + response.message;
        addLog('API密钥验证失败: ' + response.message, 'error');
      }
    } catch (err) {
      testResult.className = 'test-result error';
      testResult.textContent = '❌ 验证失败: ' + err.message;
      addLog('API密钥验证异常: ' + err.message, 'error');
    }
  }

  function alertMessage(msg, type) {
    const statusEl = $('#action-status');
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.style.color = type === 'success' ? '#52c41a' : type === 'error' ? '#ff4d4f' : '#888';
    setTimeout(() => {
      statusEl.textContent = '';
    }, 3000);
  }

  async function refreshStatus() {
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tabs[0]) return;

      const url = tabs[0].url || '';
      const isChaoxing = url.includes('chaoxing.com');

      if (!isChaoxing) {
        $('#page-status').textContent = '非学习通页面';
        $('#page-status').className = 'status-value error';
        $('#question-count').textContent = '--';
        $('#start-btn').disabled = true;
        return;
      }

      try {
        const response = await chrome.tabs.sendMessage(tabs[0].id, { type: 'GET_STATUS' });
        if (response) {
          state.isRunning = response.isRunning;
          state.pageReady = response.pageReady;
          updateRunButton();
        }
      } catch (e) {
        state.pageReady = false;
        $('#page-status').textContent = '未检测到页面';
        $('#page-status').className = 'status-value error';
        return;
      }

      try {
        const questionsResp = await chrome.tabs.sendMessage(tabs[0].id, { type: 'GET_QUESTIONS' });
        if (questionsResp) {
          state.questionCount = questionsResp.total || 0;
          $('#question-count').textContent = state.questionCount + ' 题';
          $('#start-index').max = state.questionCount || 99;
          state.pageReady = questionsResp.total > 0;
        }
      } catch (e) {}

      if (state.pageReady) {
        $('#page-status').textContent = '就绪';
        $('#page-status').className = 'status-value ready';
        $('#start-btn').disabled = state.isRunning;
      } else {
        $('#page-status').textContent = '未检测到题目';
        $('#page-status').className = 'status-value warning';
        $('#start-btn').disabled = true;
      }
    } catch (err) {
      $('#page-status').textContent = '状态获取失败';
      $('#page-status').className = 'status-value error';
    }
  }

  async function startAnswering() {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tabs[0]) return;

    const startIndex = parseInt($('#start-index').value) || 1;

    try {
      await chrome.tabs.sendMessage(tabs[0].id, {
        type: 'START_AUTO_ANSWER',
        payload: { startIndex }
      });
      state.isRunning = true;
      updateRunButton();
      alertMessage(`已从第${startIndex}题开始自动答题...`, 'success');
      addLog(`开始自动答题（从第${startIndex}题）`, 'success');
    } catch (err) {
      alertMessage('启动失败: ' + err.message, 'error');
      addLog('启动失败: ' + err.message, 'error');
    }
  }

  async function stopAnswering() {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tabs[0]) return;

    try {
      await chrome.tabs.sendMessage(tabs[0].id, { type: 'STOP_AUTO_ANSWER' });
      state.isRunning = false;
      updateRunButton();
      alertMessage('已发送停止指令', 'warning');
      addLog('用户停止答题', 'warn');
    } catch (err) {
      addLog('停止失败: ' + err.message, 'error');
    }
  }

  function updateRunButton() {
    if (state.isRunning) {
      $('#start-btn').style.display = 'none';
      $('#stop-btn').style.display = 'block';
      $('#run-status').textContent = '运行中';
      $('#run-status').className = 'status-value running';
    } else {
      $('#start-btn').style.display = 'block';
      $('#stop-btn').style.display = 'none';
      $('#run-status').textContent = '空闲';
      $('#run-status').className = 'status-value';
    }
  }

  $('#toggle-key').addEventListener('click', () => {
    const input = $('#api-key');
    const btn = $('#toggle-key');
    if (input.type === 'password') {
      input.type = 'text';
      btn.textContent = '隐藏';
    } else {
      input.type = 'password';
      btn.textContent = '显示';
    }
  });

  $('#test-api-btn').addEventListener('click', testApiKey);
  $('#save-config-btn').addEventListener('click', saveConfig);
  $('#start-btn').addEventListener('click', startAnswering);
  $('#stop-btn').addEventListener('click', stopAnswering);
  $('#save-settings-btn').addEventListener('click', saveConfig);
  $('#clear-log-btn').addEventListener('click', () => {
    $('#log-container').innerHTML = '<div class="log-entry log-info">日志已清空</div>';
  });

  $('#reset-settings-btn').addEventListener('click', () => {
    $('#delay-min').value = 3;
    $('#delay-max').value = 10;
    $('#type-delay-min').value = 50;
    $('#type-delay-max').value = 200;
    $('#accuracy-rate').value = 95;
    $('#accuracy-val').textContent = '95%';
    $('#debug-mode').checked = false;
    $('#auto-save').checked = false;
    $('#api-base').value = '';
    $('#api-model').value = '';
    alertMessage('已恢复默认设置（需点击保存）', 'warning');
  });

  $('#accuracy-rate').addEventListener('input', function() {
    $('#accuracy-val').textContent = this.value + '%';
  });

  $$('.tab-btn').forEach(btn => {
    btn.addEventListener('click', function() {
      const targetTab = this.getAttribute('data-tab');
      $$('.tab-btn').forEach(b => b.classList.remove('active'));
      $$('.tab-content').forEach(c => c.classList.remove('active'));
      this.classList.add('active');
      $('#tab-' + targetTab).classList.add('active');
    });
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'STATUS_UPDATE') {
      const payload = message.payload;
      addLog(`[${payload.current}/${payload.total}] ${payload.status}`, 'info');
    }
    return false;
  });

  loadConfig();
  refreshStatus();

  setInterval(refreshStatus, 2000);
})();
