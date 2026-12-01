import { describe, expect, it } from 'vitest';
import { signIn } from '../src/lib/demo/auth';
import { findHotel, hotelReviews } from '../src/lib/demo/catalog';
import { createReview } from '../src/lib/demo/reviews';
import { createDemoState } from '../src/lib/demo/seed';

const TODAY = '2030-06-15';
const asGuest = () => {
  const state = createDemoState(TODAY);
  signIn(state, 'guest@staybook.test');
  return state;
};

describe('отзывы', () => {
  it('сохраняет отзыв о прошедшей брони и пересчитывает рейтинг', () => {
    const state = asGuest();
    createReview(state, 1, { rating: 4, comment: '  Хорошо  ' }, TODAY);
    expect(findHotel(state, 1, 'ru')).toMatchObject({ avgRating: 4.5, reviewsCount: 2 });
    expect(hotelReviews(state, 1).find((review) => review.bookingId === 1)).toMatchObject({ comment: 'Хорошо', author: 'Анна' });
  });

  it('не принимает второй отзыв', () => {
    const state = asGuest();
    createReview(state, 1, { rating: 5, comment: '' }, TODAY);
    expect(() => createReview(state, 1, { rating: 5, comment: '' }, TODAY)).toThrowError('REVIEW_DUPLICATE');
  });

  it.each([
    ['предстоящей', 3],
    ['отменённой', 5],
  ])('не принимает отзыв о %s брони', (_name, id) => {
    expect(() => createReview(asGuest(), id, { rating: 5, comment: '' }, TODAY)).toThrowError('REVIEW_NOT_ALLOWED');
  });

  it('не принимает отзыв в день выезда', () => {
    const state = asGuest();
    const checkOut = state.bookings[0].checkOut;
    expect(() => createReview(state, 1, { rating: 5, comment: '' }, checkOut)).toThrowError('REVIEW_NOT_ALLOWED');
  });

  it('не принимает отзыв о чужой брони и оценку вне 1–5', () => {
    expect(() => createReview(asGuest(), 6, { rating: 5, comment: '' }, TODAY)).toThrowError('NOT_FOUND');
    expect(() => createReview(asGuest(), 1, { rating: 6, comment: '' }, TODAY)).toThrowError('VALIDATION_FAILED');
  });
});
