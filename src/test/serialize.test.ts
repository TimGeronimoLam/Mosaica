import { describe, expect, it } from 'vitest';
import { importBackup } from '../lib/serialize';

const mosaic = (id: string) => ({
  id,
  title: id,
  mode: 'nonogram',
  createdAt: 1,
  updatedAt: 1,
  settings: {},
  grid: {},
  puzzle: {},
  thumbnail: '',
  source: 'data:text/plain;base64,aGk=',
  sourceType: 'text/plain',
});

const book = (id: string, mosaicIds: string[]) => ({
  id,
  title: id,
  subtitle: '',
  paper: 'A4',
  includeSolutions: true,
  includeHowTo: true,
  includeContents: true,
  showRules: true,
  mosaicIds,
  createdAt: 1,
  updatedAt: 1,
});

describe('importBackup', () => {
  it('points imported books at the imported copies of their mosaics', async () => {
    const { mosaics, books } = await importBackup({
      app: 'mosaica',
      version: 1,
      exportedAt: 0,
      mosaics: [mosaic('a'), mosaic('b')],
      books: [book('x', ['b', 'missing', 'a']), book('empty', ['missing'])],
    });
    expect(mosaics.map((m) => m.title)).toEqual(['a', 'b']);
    const [a, b] = mosaics;
    expect(a.id).not.toBe('a');
    // Unknown ids are dropped, and a book left with no mosaics is skipped.
    expect(books).toHaveLength(1);
    expect(books[0].id).not.toBe('x');
    expect(books[0].mosaicIds).toEqual([b.id, a.id]);
  });

  it('reads exports made before books existed', async () => {
    const { mosaics, books } = await importBackup({ app: 'mosaica', version: 1, exportedAt: 0, mosaics: [mosaic('a')] });
    expect(mosaics).toHaveLength(1);
    expect(books).toEqual([]);
  });
});
