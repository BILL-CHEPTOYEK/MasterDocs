import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createDocx } from '../docx';

async function writeDocx(pages) {
  const blob = createDocx(pages);
  const dir = mkdtempSync(join(tmpdir(), 'masterdocs-docx-'));
  const path = join(dir, 'out.docx');
  writeFileSync(path, Buffer.from(await blob.arrayBuffer()));
  return path;
}

describe('createDocx', () => {
  it('writes the parts Word requires', async () => {
    const path = await writeDocx(['first page', 'second page']);
    const listing = execFileSync('unzip', ['-l', path], { encoding: 'utf8' });

    expect(listing).toContain('[Content_Types].xml');
    expect(listing).toContain('_rels/.rels');
    expect(listing).toContain('word/document.xml');
  });

  it('separates pages with a page break', async () => {
    const path = await writeDocx(['one', 'two']);
    const xml = execFileSync('unzip', ['-p', path, 'word/document.xml'], {
      encoding: 'utf8',
    });

    expect(xml).toContain('one');
    expect(xml).toContain('two');
    expect(xml).toContain('w:type="page"');
  });

  it('escapes XML metacharacters', async () => {
    const path = await writeDocx(['a < b & c > d']);
    const xml = execFileSync('unzip', ['-p', path, 'word/document.xml'], {
      encoding: 'utf8',
    });

    expect(xml).toContain('a &lt; b &amp; c &gt; d');
    expect(xml).not.toContain('a < b');
  });
});
