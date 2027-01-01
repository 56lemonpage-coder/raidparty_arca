// 명단 저장 API (Vercel 서버리스 함수 + Upstash Redis)
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const KEY = 'creteya:members';

async function redis(...command) {
  const r = await fetch(URL_, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN },
    body: JSON.stringify(command),
  });
  const d = await r.json();
  if (d.error) throw new Error(d.error);
  return d.result;
}

async function list() {
  const flat = (await redis('HGETALL', KEY)) || [];
  const out = [];
  for (let i = 0; i < flat.length; i += 2) out.push({ ...JSON.parse(flat[i + 1]), id: flat[i] });
  return out;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!URL_ || !TOKEN) return res.status(500).json({ error: '데이터베이스가 연결되지 않았습니다.' });
  try {
    if (req.method === 'GET') return res.status(200).json(await list());
    if (req.method !== 'POST') return res.status(405).json({ error: '지원하지 않는 요청' });

    const { op, id, data } = req.body || {};
    const key = String(id || '').replace(/[^a-z0-9]/gi, '').slice(0, 30);
    if (!key) return res.status(400).json({ error: '입력값 오류' });

    if (op === 'delete') {
      await redis('HDEL', KEY, key);
    } else if (op === 'save') {
      const name = String((data && data.name) || '').trim().slice(0, 20);
      const power = Math.round(Number(data && data.power));
      if (!name || !(power > 0) || !['탱커', '힐러', '딜러'].includes(data.role))
        return res.status(400).json({ error: '입력값 오류' });
      const all = await list();
      const same = all.find(m => m.name === name);
      if (!same && all.length >= 200) return res.status(400).json({ error: '인원 초과' });
      await redis('HSET', KEY, same ? same.id : key,
        JSON.stringify({ name, role: data.role, power, dup: !!data.dup }));
    } else {
      return res.status(400).json({ error: '입력값 오류' });
    }
    return res.status(200).json(await list());
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: '저장소 오류' });
  }
};
