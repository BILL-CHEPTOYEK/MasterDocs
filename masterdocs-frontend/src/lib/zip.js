/**
 * Minimal store-only (uncompressed) ZIP writer.
 *
 * Client-side split and page-to-image produce several files that the user wants
 * as one download. PDFs and PNGs are already compressed, so Deflate would save
 * almost nothing — storing avoids pulling in a compression library for no gain.
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** MS-DOS packed date/time, which is what the ZIP header format stores. */
function dosDateTime(date) {
  const time =
    (date.getHours() << 11) | (date.getMinutes() << 5) | (Math.floor(date.getSeconds() / 2));
  const day =
    ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { time: time & 0xffff, date: day & 0xffff };
}

class ByteWriter {
  constructor() {
    this.chunks = [];
    this.length = 0;
  }

  u16(value) {
    this.chunks.push(new Uint8Array([value & 0xff, (value >>> 8) & 0xff]));
    this.length += 2;
  }

  u32(value) {
    this.chunks.push(
      new Uint8Array([
        value & 0xff,
        (value >>> 8) & 0xff,
        (value >>> 16) & 0xff,
        (value >>> 24) & 0xff,
      ]),
    );
    this.length += 4;
  }

  bytes(value) {
    this.chunks.push(value);
    this.length += value.length;
  }

  concat() {
    const out = new Uint8Array(this.length);
    let offset = 0;
    for (const chunk of this.chunks) {
      out.set(chunk, offset);
      offset += chunk.length;
    }
    return out;
  }
}

/**
 * @param {Array<{name: string, data: Uint8Array}>} entries
 * @returns {Blob} a ZIP archive
 */
export function createZip(entries, { modifiedAt = new Date() } = {}) {
  const encoder = new TextEncoder();
  const { time, date } = dosDateTime(modifiedAt);

  const body = new ByteWriter();
  const central = new ByteWriter();

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data =
      entry.data instanceof Uint8Array ? entry.data : new Uint8Array(entry.data);
    const checksum = crc32(data);
    const localHeaderOffset = body.length;

    body.u32(0x04034b50); // local file header
    body.u16(20); // version needed
    body.u16(0x0800); // UTF-8 filename flag
    body.u16(0); // method 0 = stored
    body.u16(time);
    body.u16(date);
    body.u32(checksum);
    body.u32(data.length); // compressed size
    body.u32(data.length); // uncompressed size
    body.u16(nameBytes.length);
    body.u16(0); // extra field length
    body.bytes(nameBytes);
    body.bytes(data);

    central.u32(0x02014b50); // central directory header
    central.u16(20); // version made by
    central.u16(20); // version needed
    central.u16(0x0800);
    central.u16(0);
    central.u16(time);
    central.u16(date);
    central.u32(checksum);
    central.u32(data.length);
    central.u32(data.length);
    central.u16(nameBytes.length);
    central.u16(0); // extra
    central.u16(0); // comment
    central.u16(0); // disk number
    central.u16(0); // internal attrs
    central.u32(0); // external attrs
    central.u32(localHeaderOffset);
    central.bytes(nameBytes);
  }

  const centralBytes = central.concat();
  const bodyBytes = body.concat();

  const end = new ByteWriter();
  end.u32(0x06054b50); // end of central directory
  end.u16(0); // this disk
  end.u16(0); // disk with central directory
  end.u16(entries.length);
  end.u16(entries.length);
  end.u32(centralBytes.length);
  end.u32(bodyBytes.length);
  end.u16(0); // comment length

  return new Blob([bodyBytes, centralBytes, end.concat()], {
    type: 'application/zip',
  });
}
