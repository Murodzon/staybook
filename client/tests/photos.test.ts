import { describe, expect, it } from 'vitest';
import { hotelPhotos } from '../src/lib/photos';

// Только список имён: сами файлы не загружаются.
const files = Object.keys(import.meta.glob('../public/photos/*.jpg'));

describe('фото отелей', () => {
  it('у каждого начального отеля есть три существующих файла', () => {
    for (const id of [1, 2, 3]) {
      const photos = hotelPhotos(id);
      expect(photos).toHaveLength(3);
      for (const photo of photos) expect(files).toContain(`../public${photo}`);
    }
  });

  it('у нового отеля фото нет', () => {
    expect(hotelPhotos(101)).toEqual([]);
  });
});
