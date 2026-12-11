'use strict';

(() => {
  const bundled = {"version":3,"updated":"2026-12-10","updatedAt":"2026-12-10T05:01:52.091Z","confirmedThrough":"2026-12-10","students":[{"number":"01","name":"周瀚宇","alias":"周HY","earned":1,"spent":0,"balance":1},{"number":"02","name":"鄂翊煊","alias":"鄂YX","earned":1,"spent":0,"balance":1},{"number":"03","name":"陈浩宇","alias":"陈HY","earned":0,"spent":0,"balance":0},{"number":"04","name":"王木","alias":"王M","earned":0,"spent":0,"balance":0},{"number":"05","name":"朱至谦","alias":"朱ZQ","earned":0,"spent":0,"balance":0},{"number":"06","name":"李沛庭","alias":"李PT","earned":0,"spent":0,"balance":0},{"number":"07","name":"熊元奕","alias":"熊YY","earned":0,"spent":0,"balance":0},{"number":"08","name":"胡景川","alias":"胡JC","earned":0,"spent":0,"balance":0},{"number":"09","name":"艾龙","alias":"艾L","earned":0,"spent":0,"balance":0},{"number":"10","name":"沈峻宇","alias":"沈JY","earned":1,"spent":0,"balance":1},{"number":"11","name":"胡凯鑫","alias":"胡KX","earned":0,"spent":0,"balance":0},{"number":"12","name":"付城达","alias":"付CD","earned":0,"spent":0,"balance":0},{"number":"13","name":"张承豪","alias":"张CH","earned":0,"spent":0,"balance":0},{"number":"14","name":"唐志俊","alias":"唐ZJ","earned":4,"spent":0,"balance":4},{"number":"15","name":"姚品睿","alias":"姚PR","earned":0,"spent":0,"balance":0},{"number":"16","name":"景诺然","alias":"景NR","earned":0,"spent":0,"balance":0},{"number":"17","name":"丁毅迪","alias":"丁YD","earned":2,"spent":0,"balance":2},{"number":"18","name":"谢子木","alias":"谢ZM","earned":0,"spent":0,"balance":0},{"number":"19","name":"吴亦帆","alias":"吴YF","earned":11,"spent":0,"balance":11},{"number":"20","name":"殷子晨","alias":"殷ZC","earned":0,"spent":0,"balance":0},{"number":"21","name":"方瑞","alias":"方R","earned":0,"spent":0,"balance":0},{"number":"22","name":"廖汉森","alias":"廖HS","earned":0,"spent":0,"balance":0},{"number":"23","name":"吴天元","alias":"吴TY","earned":0,"spent":0,"balance":0},{"number":"24","name":"孙逸凡","alias":"孙YF","earned":0,"spent":0,"balance":0},{"number":"25","name":"刘统全","alias":"刘TQ","earned":0,"spent":0,"balance":0},{"number":"26","name":"徐晨星","alias":"徐CX","earned":2,"spent":0,"balance":2},{"number":"27","name":"胡光阳","alias":"胡GY","earned":0,"spent":0,"balance":0},{"number":"28","name":"张喆康","alias":"张ZK","earned":6,"spent":0,"balance":6},{"number":"29","name":"唐泽航","alias":"唐ZH","earned":14,"spent":0,"balance":14},{"number":"30","name":"田景睿","alias":"田JR","earned":0,"spent":0,"balance":0},{"number":"31","name":"肖力铭","alias":"肖LM","earned":0,"spent":0,"balance":0},{"number":"32","name":"程泽熙","alias":"程ZX","earned":0,"spent":0,"balance":0},{"number":"33","name":"张明智","alias":"张MZ","earned":0,"spent":0,"balance":0},{"number":"34","name":"王子昊","alias":"王ZH","earned":0,"spent":0,"balance":0},{"number":"35","name":"胡烨","alias":"胡Y","earned":0,"spent":0,"balance":0},{"number":"36","name":"武永轩","alias":"武YX","earned":0,"spent":0,"balance":0},{"number":"37","name":"丁仁杰","alias":"丁RJ","earned":0,"spent":0,"balance":0},{"number":"38","name":"张邱怡","alias":"张QY","earned":6,"spent":0,"balance":6},{"number":"39","name":"杨一诺","alias":"杨YN","earned":0,"spent":0,"balance":0},{"number":"40","name":"张芷楠","alias":"张ZN","earned":1,"spent":0,"balance":1},{"number":"41","name":"付紫涵","alias":"付ZH","earned":2,"spent":0,"balance":2},{"number":"42","name":"周真慧","alias":"周ZH","earned":0,"spent":0,"balance":0},{"number":"43","name":"王谷旸","alias":"王GY","earned":6,"spent":0,"balance":6},{"number":"44","name":"邹雨菲","alias":"邹YF","earned":0,"spent":0,"balance":0},{"number":"45","name":"李瑞懿","alias":"李RY","earned":0,"spent":0,"balance":0},{"number":"46","name":"王子谦","alias":"王ZQ","earned":0,"spent":0,"balance":0},{"number":"47","name":"鄂天麒","alias":"鄂TQ","earned":0,"spent":0,"balance":0},{"number":"48","name":"刘仁洵","alias":"刘RX","earned":0,"spent":0,"balance":0}]};
  const snapshotUrl = new URL('scores.public.json', document.currentScript.src);
  const cacheKey = 'biocourse.class-roster.v2';
  let current = {data: bundled, source: 'bundled'};
  let refreshing;

  function timestamp(data) {
    return Date.parse(data.updatedAt || data.updated || '');
  }

  function validate(data) {
    const students = data?.students;
    if (!Array.isArray(students) || students.length !== bundled.students.length ||
        !Number.isFinite(timestamp(data)) || timestamp(data) > Date.now() + 300000) return false;
    const expected = new Map(bundled.students.map(student => [student.number, student]));
    return students.every(student => {
      const original = expected.get(student?.number);
      if (!original || student.name !== original.name || student.alias !== original.alias ||
          !Number.isSafeInteger(student.earned) || student.earned < 0 ||
          !Number.isSafeInteger(student.spent ?? 0) || (student.spent ?? 0) < 0 ||
          (student.spent ?? 0) > student.earned ||
          (student.balance !== undefined && student.balance !== student.earned - (student.spent ?? 0))) return false;
      expected.delete(student.number);
      return true;
    }) && expected.size === 0;
  }

  function result() {
    const {data, source} = current;
    const updated = new Date(timestamp(data)).toLocaleString('zh-CN', {
      timeZone: 'Asia/Shanghai', hour12: false
    });
    return {data: structuredClone(data), source, updated, fromSnapshot: source !== 'live'};
  }

  function persist(data) {
    try { localStorage.setItem(cacheKey, JSON.stringify(data)); } catch { /* Drawing remains available. */ }
  }

  function accept(data, source) {
    if (!validate(data) || timestamp(data) < timestamp(current.data)) return false;
    data = structuredClone(data);
    delete data.edits;
    delete data.draws;
    delete data.draw;
    if (JSON.stringify(data) === JSON.stringify(current.data) && source !== 'live') return true;
    current = {data: structuredClone(data), source};
    persist(data);
    window.dispatchEvent(new CustomEvent('class-roster-updated', {detail: result()}));
    return true;
  }

  try {
    const saved = JSON.parse(localStorage.getItem(cacheKey));
    if (validate(saved) && timestamp(saved) >= timestamp(bundled)) current = {data: saved, source: 'cache'};
  } catch { /* The bundled roster supports the first visit and disabled storage. */ }

  async function read(url) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    try {
      const response = await fetch(url, {
        signal: controller.signal, cache: 'no-store', credentials: 'omit'
      });
      if (!response.ok) throw Error('名单暂不可用');
      const data = await response.json();
      if (!validate(data)) throw Error('名单格式不完整');
      return data;
    } finally { clearTimeout(timeout); }
  }

  function refresh() {
    if (refreshing) return refreshing;
    const sources = [[snapshotUrl, 'snapshot']];
    if (window.POINTS_API) sources.push([window.POINTS_API, 'live']);
    refreshing = Promise.allSettled(sources.map(async ([url, source]) => {
      const data = await read(url);
      accept(data, source);
    })).finally(() => { refreshing = undefined; });
    return refreshing;
  }

  window.loadClassRoster = async () => {
    // Render immediately. Network requests update consumers without resetting a round.
    void refresh();
    return result();
  };
  window.cacheClassRoster = data => accept(data, 'live');
  window.addEventListener('online', refresh);
  window.addEventListener('storage', event => {
    if (event.key !== cacheKey || !event.newValue) return;
    try { accept(JSON.parse(event.newValue), 'cache'); } catch { /* Ignore invalid cache entries. */ }
  });
})();
