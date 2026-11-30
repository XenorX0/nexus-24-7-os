const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

export function buildZipBlob(files) {
  const enc = new TextEncoder();
  const parts = [];
  const central = [];
  let offset = 0;

  for (const f of files) {
    const nameBytes = enc.encode(f.name);
    const data = f.content instanceof Uint8Array ? f.content : enc.encode(String(f.content || ''));
    const crc = crc32(data);
    const lfh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lfh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(8, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lfh.set(nameBytes, 30);

    const cdh = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdh.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    cdh.set(nameBytes, 46);

    parts.push(lfh, data);
    central.push(cdh);
    offset += lfh.length + data.length;
  }

  let cdSize = 0;
  for (const c of central) cdSize += c.length;
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);

  return new Blob([...parts, ...central, eocd], { type: 'application/zip' });
}

export function exportWorkspaceZip(state) {
  const bundle = [];
  for (const f of state.files || []) {
    bundle.push({ name: `artifacts/${f.name || f.id + '.html'}`, content: f.content || '' });
  }
  bundle.push({
    name: 'nexus-memory-and-tasks.json',
    content: JSON.stringify({
      mission: state.mission,
      rules: state.rules,
      memories: state.memories,
      actionTasks: state.actionTasks,
      exportedAt: new Date().toISOString()
    }, null, 2)
  });
  const csvRows = ['timestamp,type,amount,source'].concat(
    (state.vaultLedger || []).map(r => `"${r.time || ''}","${r.type}","${r.amount}","${String(r.source || '').replace(/"/g, '""')}"`)
  );
  bundle.push({ name: 'vault-ledger.csv', content: csvRows.join('\n') });
  return buildZipBlob(bundle);
}
