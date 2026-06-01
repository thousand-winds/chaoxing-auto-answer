const DEEPSEEK_BASE = 'https://api.deepseek.com';

const DEFAULT_CONFIG = {
  apiKey: '',
  apiBase: 'https://api.deepseek.com',
  model: 'deepseek-v4-flash',
  delayMin: 3,
  delayMax: 10,
  accuracyRate: 95,
  typeDelayMin: 50,
  typeDelayMax: 200,
  debugMode: false,
  autoSave: false
};

let cachedConfig = null;

async function loadConfig() {
  const stored = await chrome.storage.local.get('config');
  cachedConfig = Object.assign({}, DEFAULT_CONFIG, stored.config || {});
  return cachedConfig;
}

async function saveConfig(config) {
  cachedConfig = Object.assign({}, cachedConfig || DEFAULT_CONFIG, config);
  await chrome.storage.local.set({ config: cachedConfig });
  return cachedConfig;
}

function getConfig() {
  return cachedConfig || DEFAULT_CONFIG;
}

let SYSTEM_PROMPT = '';
let _promiseSystemPrompt = null;

async function loadSystemPrompt() {
  if (!_promiseSystemPrompt) {
    _promiseSystemPrompt = fetch(chrome.runtime.getURL('prompt/system-prompt.md'))
      .then(res => res.text())
      .then(text => {
        SYSTEM_PROMPT = text;
        console.log('[CX-AutoAnswer] 系统提示词已加载');
        return text;
      })
      .catch(err => {
        console.error('[CX-AutoAnswer] 加载系统提示词失败:', err);
        return '';
      });
  }
  return _promiseSystemPrompt;
}

function buildPrompt(question) {
  let prompt = `题目类型：${question.typeName || question.type}\n`;
  prompt += `题目内容：${question.questionText}\n`;

  if (question.options && question.options.length > 0) {
    if (question.options[0].isFillBlank) {
      prompt += `填空数量：${question.options.length}\n`;
    } else {
      prompt += `选项：\n`;
      question.options.forEach(opt => {
        var lbl = opt.displayLabel || opt.label;
        prompt += `  ${lbl}. ${opt.text}\n`;
      });
    }
  }

  return prompt;
}

async function callDeepSeekAPI(questions, config) {
  if (!config.apiKey) {
    throw new Error('API密钥未配置，请在插件弹窗中设置');
  }

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT || (await loadSystemPrompt()) },
    { role: 'user', content: `请回答以下题目，只返回JSON：\n\n${buildPrompt(questions)}` }
  ];

  try {
    const response = await fetch(`${config.apiBase || DEEPSEEK_BASE}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.apiKey}`
      },
      body: JSON.stringify({
        model: config.model || DEFAULT_CONFIG.model,
        messages: messages,
        temperature: 0.3,
        max_tokens: 4000,
        response_format: { type: 'json_object' }
      })
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      if (response.status === 401) {
        throw new Error('API密钥无效，请检查后重试');
      } else if (response.status === 402) {
        throw new Error('API余额不足，请充值后重试');
      } else if (response.status === 429) {
        throw new Error('API请求过于频繁，请稍后重试');
      }
      throw new Error(`API请求失败 (${response.status}): ${errorBody}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error('API返回内容为空');
    }

    const result = parseAIResponse(content);
    result._debugPrompt = messages[1].content;
    result._debugResponse = content;
    return result;
  } catch (err) {
    if (err.message.includes('API密钥') || err.message.includes('余额') || err.message.includes('频繁')) {
      throw err;
    }
    throw new Error(`API通信失败: ${err.message}`);
  }
}

function parseAIResponse(content) {
  let cleaned = content.trim();

  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '');
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
  }

  try {
    return JSON.parse(cleaned);
  } catch (e) {
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[0]);
      } catch (e2) {
        throw new Error(`JSON解析失败: ${e2.message}\n原始响应: ${cleaned.substring(0, 200)}`);
      }
    }
    throw new Error(`JSON解析失败: ${e.message}\n原始响应: ${cleaned.substring(0, 200)}`);
  }
}

async function processBatch(questions, tabId) {
  const config = getConfig();
  const results = [];

  for (let i = 0; i < questions.length; i++) {
    try {
      chrome.runtime.sendMessage({
        type: 'STATUS_UPDATE',
        payload: {
          current: i + 1,
          total: questions.length,
          status: `正在处理第 ${i + 1}/${questions.length} 题...`
        }
      }).catch(() => {});

      const result = await callDeepSeekAPI(questions[i], config);
      results.push({
        questionId: questions[i].id,
        index: questions[i].index,
        answer: result
      });

      if (i < questions.length - 1) {
        const delay = Math.floor(Math.random() * 1000) + 500;
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    } catch (err) {
      results.push({
        questionId: questions[i]?.id || '',
        index: questions[i]?.index || i + 1,
        error: err.message
      });
    }
  }

  return results;
}

async function processSingle(question, config) {
  try {
    const result = await callDeepSeekAPI(question, config);
    return { questionId: question.id, answer: result };
  } catch (err) {
    return { questionId: question.id, error: err.message };
  }
}

const messageHandlers = {
  async GET_CONFIG() {
    return loadConfig();
  },

  async SAVE_CONFIG(_, payload) {
    return saveConfig(payload);
  },

  async PROCESS_QUESTIONS(_, payload) {
    const { questions, tabId } = payload;
    return processBatch(questions, tabId);
  },

  async PROCESS_SINGLE(_, payload) {
    const { question } = payload;
    return processSingle(question, getConfig());
  },

  async TEST_API_KEY(_, payload) {
    const { apiKey, apiBase, model } = payload;
    try {
      const testConfig = { ...getConfig(), apiKey, apiBase, model };
      const testQuestion = {
        questionText: '1+1等于几？',
        typeName: '单选题',
        options: [
          { label: 'A', text: '1' },
          { label: 'B', text: '2' },
          { label: 'C', text: '3' },
          { label: 'D', text: '4' }
        ]
      };
      const result = await callDeepSeekAPI(testQuestion, testConfig);
      return { success: true, message: 'API密钥验证通过' };
    } catch (err) {
      return { success: false, message: err.message };
    }
  },

  async DO_SAVE(_, payload) {
    const { tabId } = payload;
    try {
      await chrome.tabs.sendMessage(tabId, { type: 'TRIGGER_SAVE' });
      return { success: true };
    } catch (err) {
      return { success: false, message: err.message };
    }
  },

  async OPEN_POPUP() {
    try {
      await chrome.action.openPopup();
      return { success: true };
    } catch (err) {
      return { success: false, message: err.message };
    }
  }
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const handler = messageHandlers[message.type];
  if (handler) {
    handler(message, message.payload).then(sendResponse).catch(err => {
      sendResponse({ error: err.message });
    });
    return true;
  }
  return false;
});

chrome.runtime.onInstalled.addListener(() => {
  loadConfig();
  loadSystemPrompt();
  console.log('[CX-AutoAnswer] 学习通智能答题助手已安装');
});

loadConfig();
loadSystemPrompt();
