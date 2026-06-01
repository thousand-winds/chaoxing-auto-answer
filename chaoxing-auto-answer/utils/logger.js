const Logger = (() => {
  let _debugEnabled = false;

  const _format = (level, msg, data) => {
    const ts = new Date().toISOString().slice(11, 23);
    const prefix = `[CX-AutoAnswer][${ts}][${level}]`;
    if (data !== undefined) {
      return `${prefix} ${msg}`, data;
    }
    return `${prefix} ${msg}`;
  };

  return {
    setDebug(enabled) {
      _debugEnabled = enabled;
    },

    info(msg, data) {
      console.log(_format('INFO', msg), data !== undefined ? data : '');
    },

    warn(msg, data) {
      console.warn(_format('WARN', msg), data !== undefined ? data : '');
    },

    error(msg, data) {
      console.error(_format('ERROR', msg), data !== undefined ? data : '');
    },

    debug(msg, data) {
      if (_debugEnabled) {
        console.log(_format('DEBUG', msg), data !== undefined ? data : '');
      }
    }
  };
})();
