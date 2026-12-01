// Отзыв о завершённом проживании (раздел 10.6 дизайна).
import { ownBooking } from './bookings';
import { AppError, type State } from './model';

export function createReview(state: State, bookingId: number, input: { rating: number; comment: string }, today: string) {
  const booking = ownBooking(state, bookingId);
  if (booking.status !== 'confirmed' || booking.checkOut >= today) throw new AppError('REVIEW_NOT_ALLOWED');
  if (state.reviews.some((review) => review.bookingId === bookingId)) throw new AppError('REVIEW_DUPLICATE');
  const comment = input.comment.trim();
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5 || comment.length > 1000) {
    throw new AppError('VALIDATION_FAILED');
  }
  state.reviews.push({
    id: state.nextId++,
    bookingId,
    rating: input.rating,
    comment,
    createdAt: new Date().toISOString(),
  });
}
