import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createZip } from '../zip';

const encoder = new TextEncoder();

async function zipBytes(entries) {
  const blob = createZip(entries, { modifiedAt: new Date('2026-01-02T03:04:06Z') });
  return Buffer.from(await blob.arrayBuffer());
}

describe('createZip', () => {
  it('produces an archive the system unzip accepts', async () => {
    const bytes = await zipBytes([
      { name: 'page_1.pdf', data: encoder.encode('%PDF-1.4 first') },
      { name: 'page_2.pdf', data: encoder.encode('%PDF-1.4 second') },
    ]);

    const dir = mkdtempSync(join(tmpdir(), 'masterdocs-zip-'));
    const path = join(dir, 'out.zip');
    writeFileSync(path, bytes);

    // Validates the CRCs and the central directory, which is the part a
    // hand-written writer is most likely to get wrong.
    const output = execFileSync('unzip', ['-t', path], { encoding: 'utf8' });
    expect(output).toMatch(/No errors detected/);

    const listing = execFileSync('unzip', ['-l', path], { encoding: 'utf8' });
    expect(listing).toContain('page_1.pdf');
    expect(listing).toContain('page_2.pdf');
  });

  it('round-trips the exact bytes', async () => {
    const payload = encoder.encode('round trip payload éè');
    const bytes = await zipBytes([{ name: 'a.txt', data: payload }]);

    const dir = mkdtempSync(join(tmpdir(), 'masterdocs-zip-'));
    const path = join(dir, 'out.zip');
    writeFileSync(path, bytes);

    const extracted = execFileSync('unzip', ['-p', path, 'a.txt']);
    expect(Buffer.from(payload).equals(extracted)).toBe(true);
  });

  it('writes an empty but valid archive', async () => {
    const bytes = await zipBytes([]);
    expect(bytes.subarray(0, 4)).toEqual(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  });
});
