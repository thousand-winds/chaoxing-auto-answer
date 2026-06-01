const DOM_PARSER = (() => {
  function _findQuestions() {
    const tmui = document.querySelector('.TiMu');
    if (!tmui) {
      Logger.warn('未找到TiMu容器');
      return [];
    }

    const questionEls = tmui.querySelectorAll('.questionLi');
    Logger.info(`检测到 ${questionEls.length} 道题目`);

    const questions = [];
    questionEls.forEach((el, index) => {
      const q = _parseQuestion(el, index);
      if (q) questions.push(q);
    });

    return questions;
  }

  function _parseQuestion(el, index) {
    const typeName = el.getAttribute('typename') || '未知';
    const questionId = el.getAttribute('data') || '';
    const titleEl = el.querySelector('h3.mark_name');
    if (!titleEl) {
      Logger.debug(`第${index + 1}题缺少标题元素`);
      return null;
    }

    const questionText = _cleanQuestionText(titleEl);

    const answerTypeInput = el.querySelector('input[name^="answertype"]');
    const answerType = answerTypeInput ? parseInt(answerTypeInput.value) : -1;

    const qtype = _determineQType(typeName, answerType);

    const options = _parseOptions(el, questionId);

    return {
      id: questionId,
      index: index + 1,
      type: qtype,
      typeName: typeName,
      questionText: questionText,
      options: options,
      element: el,
      answerTypeInput: answerTypeInput
    };
  }

  function _cleanQuestionText(titleEl) {
    const clone = titleEl.cloneNode(true);
    const shallow = clone.querySelector('.colorShallow');
    if (shallow) shallow.remove();
    let text = clone.textContent || '';
    text = text.replace(/^\d+\.\s*/, '');
    text = text.replace(/为方便自动评测[\s\S]*?复制：/, '');
    return text.trim();
  }

  function _determineQType(typeName, answerType) {
    const typeMap = {
      '单选题': 'single_choice',
      '多选题': 'multi_choice',
      '判断题': 'judge',
      '填空题': 'fill_blank',
      '简答题': 'short_answer',
      '论述题': 'essay',
      '编程题': 'coding',
      '连线题': 'match',
      '排序题': 'sort'
    };
    if (typeMap[typeName]) return typeMap[typeName];

    const answerTypeMap = {
      0: 'single_choice',
      1: 'multi_choice',
      2: 'fill_blank',
      3: 'judge',
      4: 'short_answer',
      5: 'coding',
      6: 'match',
      7: 'sort'
    };
    if (answerTypeMap[answerType] !== undefined) return answerTypeMap[answerType];

    return 'unknown';
  }

  function _parseOptions(el, questionId) {
    const answerBgDivs = el.querySelectorAll('.answerBg');
    if (answerBgDivs.length === 0) {
      const tiankongDivs = el.querySelectorAll('.Answer');
      if (tiankongDivs.length > 0) {
        return _parseTiankongOptions(tiankongDivs);
      }
      return [];
    }

    const options = [];
    answerBgDivs.forEach((div) => {
      const labelEl = div.querySelector('.num_option');
      const textEl = div.querySelector('.answer_p');
      const label = labelEl ? labelEl.getAttribute('data') : '';
      const ariaLabel = div.getAttribute('aria-label') || '';
      const text = textEl ? textEl.textContent.trim() : ariaLabel.replace('选择', '');

      const qid = div.getAttribute('qid') || questionId;
      const qtype = div.getAttribute('qtype') || '0';

      options.push({
        label: label,
        text: text,
        element: div,
        qid: qid,
        qtype: qtype
      });
    });

    return options;
  }

  function _parseTiankongOptions(tiankongDivs) {
    const options = [];
    tiankongDivs.forEach((div, index) => {
      const labelEl = div.querySelector('.tiankong');
      const textarea = div.querySelector('textarea');
      const iframe = div.querySelector('iframe');
      options.push({
        label: labelEl ? labelEl.textContent.trim() : `填空${index + 1}`,
        text: '',
        element: div,
        qtype: 'fill_blank',
        textarea: textarea,
        iframe: iframe,
        isFillBlank: true
      });
    });
    return options;
  }

  function _getHiddenAnswerInput(questionId) {
    return document.querySelector(`#answer${questionId}`);
  }

  function _getSaveButton() {
    const saveLinks = document.querySelectorAll('a');
    for (const a of saveLinks) {
      if (a.textContent.includes('保存') || a.onclick?.toString().includes('saveWork')) {
        return a;
      }
    }
    return document.querySelector('a[onclick*="saveWork"]');
  }

  function _getSubmitButton() {
    const submitLinks = document.querySelectorAll('a');
    for (const a of submitLinks) {
      if (a.textContent.includes('提交') || a.onclick?.toString().includes('submitValidate')) {
        return a;
      }
    }
    return document.querySelector('a[onclick*="submitValidate"]');
  }

  function _getAllSectionTitles() {
    const titles = [];
    const h2s = document.querySelectorAll('.TiMu h2.type_tit');
    h2s.forEach(h2 => titles.push(h2.textContent.trim()));
    return titles;
  }

  return {
    findQuestions: _findQuestions,
    parseQuestion: _parseQuestion,
    getHiddenAnswerInput: _getHiddenAnswerInput,
    getSaveButton: _getSaveButton,
    getSubmitButton: _getSubmitButton,
    getAllSectionTitles: _getAllSectionTitles
  };
})();
