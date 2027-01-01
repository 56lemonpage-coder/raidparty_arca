// 크라테야 레이드 파티 편성기 - 서버 코드 (Google Apps Script)
function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('크라테야 레이드 파티 편성기')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function listMembers() {
  const all = PropertiesService.getScriptProperties().getProperties();
  return Object.keys(all).filter(k => k.startsWith('m_'))
    .map(k => Object.assign(JSON.parse(all[k]), { id: k.slice(2) }));
}

function saveMember(id, d) {
  const name = String(d.name || '').trim().slice(0, 20);
  const power = Math.round(Number(d.power));
  if (!name || !(power > 0) || !['탱커', '힐러', '딜러'].includes(d.role)) throw new Error('입력값 오류');
  return withLock_(store => {
    const list = listMembers();
    const same = list.find(m => m.name === name);
    if (!same && list.length >= 200) throw new Error('인원 초과');
    const key = same ? same.id : String(id).replace(/[^a-z0-9]/gi, '').slice(0, 30);
    store.setProperty('m_' + key, JSON.stringify({ name: name, role: d.role, power: power, dup: !!d.dup }));
  });
}

function deleteMember(id) {
  return withLock_(store => store.deleteProperty('m_' + id));
}

// 새 주차에 명단을 비울 때: 편집기에서 이 함수를 선택하고 "실행"
function clearAll() {
  const store = PropertiesService.getScriptProperties();
  listMembers().forEach(m => store.deleteProperty('m_' + m.id));
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    fn(PropertiesService.getScriptProperties());
    return listMembers();
  } finally {
    lock.releaseLock();
  }
}
