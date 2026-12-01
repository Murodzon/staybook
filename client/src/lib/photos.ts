// Фото для примера (источники — в client/PHOTOS.md). Первое фото — обложка отеля.
// Фото есть только у трёх начальных отелей; у новых отелей вместо фото рисунок.
const set = (name: string) => [1, 2, 3].map((n) => `/photos/${name}-${n}.jpg`);

const PHOTOS: Record<number, string[]> = {
  1: set('ala-too'),
  2: set('issyk-kul'),
  3: set('osh'),
};

export const hotelPhotos = (hotelId: number): string[] => PHOTOS[hotelId] ?? [];
