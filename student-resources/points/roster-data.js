'use strict';

(() => {
  const snapshotUrl = new URL('scores.public.json', document.currentScript.src);

  async function readRoster(url, timeoutMs, cache) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        cache,
        credentials: 'omit'
      });
      if (!response.ok) throw new Error('名单请求失败');
      const data = await response.json();
      const {students} = data;
      if (!Array.isArray(students) || !students.length ||
          students.some(student =>
            typeof student?.name !== 'string' || !student.name.trim() ||
            typeof student.alias !== 'string' || !student.alias.trim() ||
            typeof student.number !== 'string' || !/^\d{2}$/.test(student.number) ||
            !Number.isSafeInteger(student.earned) || student.earned < 0
          ) ||
          new Set(students.map(student => student.number)).size !== students.length ||
          new Set(students.map(student => student.alias)).size !== students.length) {
        throw new Error('名单格式错误');
      }
      return data;
    } finally {
      clearTimeout(timeout);
    }
  }

  function updatedLabel(data) {
    if (data.updatedAt) {
      const updated = new Date(data.updatedAt);
      if (!Number.isNaN(updated.getTime())) {
        return updated.toLocaleString('zh-CN', {timeZone: 'Asia/Shanghai', hour12: false});
      }
    }
    return /^\d{4}-\d{2}-\d{2}$/.test(data.updated) ? data.updated : '日期未知';
  }

  window.loadClassRoster = async () => {
    if (window.POINTS_API) {
      try {
        const data = await readRoster(window.POINTS_API, 3500, 'no-store');
        return {data, updated: updatedLabel(data), fromSnapshot: false};
      } catch {
        // The lesson can continue with the snapshot even on a restricted school network.
      }
    }
    const data = await readRoster(snapshotUrl, 6500, 'no-cache');
    return {data, updated: updatedLabel(data), fromSnapshot: true};
  };
})();
