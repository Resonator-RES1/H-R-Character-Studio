/**
 * Deterministic uncompressed (STORE) ZIP archiver with IEEE 802.3 CRC-32.
 * Pure Node- and browser-compatible utility shared across Studio exporters.
 */

export interface ZipEntryInput {
  path: string;
  content: string | Uint8Array;
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function computeCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Deterministic uncompressed (STORE) ZIP builder with UTF-8 filename support */
export function buildStoreZip(entries: ZipEntryInput[]): Uint8Array {
  const encoder = new TextEncoder();
  const normalized = entries.map((e) => {
    const nameBytes = encoder.encode(e.path);
    const dataBytes = typeof e.content === 'string' ? encoder.encode(e.content) : e.content;
    const crc = computeCrc32(dataBytes);
    return { nameBytes, dataBytes, crc };
  });

  // Deterministic DOS timestamp (2026-01-01 00:00:00)
  const dosTime = 0;
  const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1;
  const utf8Flag = 0x0800;

  let localTotalSize = 0;
  let centralTotalSize = 0;
  for (const item of normalized) {
    localTotalSize += 30 + item.nameBytes.length + item.dataBytes.length;
    centralTotalSize += 46 + item.nameBytes.length;
  }

  const totalSize = localTotalSize + centralTotalSize + 22;
  const out = new Uint8Array(totalSize);
  const view = new DataView(out.buffer);

  const offsets: number[] = [];
  let offset = 0;

  for (const item of normalized) {
    offsets.push(offset);
    view.setUint32(offset + 0, 0x04034b50, true); // Local file header signature
    view.setUint16(offset + 4, 20, true); // Version needed to extract (2.0)
    view.setUint16(offset + 6, utf8Flag, true); // UTF-8 filename flag
    view.setUint16(offset + 8, 0, true); // Compression method: 0 = STORE
    view.setUint16(offset + 10, dosTime, true);
    view.setUint16(offset + 12, dosDate, true);
    view.setUint32(offset + 14, item.crc, true);
    view.setUint32(offset + 18, item.dataBytes.length, true);
    view.setUint32(offset + 22, item.dataBytes.length, true);
    view.setUint16(offset + 26, item.nameBytes.length, true);
    view.setUint16(offset + 28, 0, true);
    out.set(item.nameBytes, offset + 30);
    out.set(item.dataBytes, offset + 30 + item.nameBytes.length);
    offset += 30 + item.nameBytes.length + item.dataBytes.length;
  }

  const centralStart = offset;
  for (let i = 0; i < normalized.length; i++) {
    const item = normalized[i];
    view.setUint32(offset + 0, 0x02014b50, true); // Central directory signature
    view.setUint16(offset + 4, 20, true);
    view.setUint16(offset + 6, 20, true);
    view.setUint16(offset + 8, utf8Flag, true);
    view.setUint16(offset + 10, 0, true);
    view.setUint16(offset + 12, dosTime, true);
    view.setUint16(offset + 14, dosDate, true);
    view.setUint32(offset + 16, item.crc, true);
    view.setUint32(offset + 20, item.dataBytes.length, true);
    view.setUint32(offset + 24, item.dataBytes.length, true);
    view.setUint16(offset + 28, item.nameBytes.length, true);
    view.setUint16(offset + 30, 0, true);
    view.setUint16(offset + 32, 0, true);
    view.setUint16(offset + 34, 0, true);
    view.setUint16(offset + 36, 0, true);
    view.setUint32(offset + 38, 0, true);
    view.setUint32(offset + 42, offsets[i], true);
    out.set(item.nameBytes, offset + 46);
    offset += 46 + item.nameBytes.length;
  }

  view.setUint32(offset + 0, 0x06054b50, true); // End of central directory
  view.setUint16(offset + 4, 0, true);
  view.setUint16(offset + 6, 0, true);
  view.setUint16(offset + 8, normalized.length, true);
  view.setUint16(offset + 10, normalized.length, true);
  view.setUint32(offset + 12, centralTotalSize, true);
  view.setUint32(offset + 16, centralStart, true);
  view.setUint16(offset + 20, 0, true);

  return out;
}
