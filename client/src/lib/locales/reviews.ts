const ru = {
  reviewsTitle: 'Отзывы гостей',
  noReviewsYet: 'Отзывов пока нет. Их оставляют гости после проживания.',
  leaveReview: 'Оставить отзыв',
  yourReview: 'Ваш отзыв',
  yourRating: 'Ваша оценка',
  ratingValue: 'Оценка {value} из 5',
  commentLabel: 'Комментарий (необязательно)',
  commentHint: 'До 1000 символов',
  sendReview: 'Отправить отзыв',
  reviewSaved: 'Спасибо! Отзыв сохранён.',
  errRating: 'Поставьте оценку от 1 до 5',
  errComment: 'Не более 1000 символов',
};

const ky: Record<keyof typeof ru, string> = {
  reviewsTitle: 'Коноктордун пикирлери',
  noReviewsYet: 'Азырынча пикир жок. Аны коноктор жашап кеткенден кийин калтырат.',
  leaveReview: 'Пикир калтыруу',
  yourReview: 'Сиздин пикириңиз',
  yourRating: 'Сиздин бааңыз',
  ratingValue: 'Баа: 5тен {value}',
  commentLabel: 'Комментарий (милдеттүү эмес)',
  commentHint: '1000 белгиге чейин',
  sendReview: 'Пикирди жөнөтүү',
  reviewSaved: 'Рахмат! Пикириңиз сакталды.',
  errRating: '1ден 5ке чейин баа коюңуз',
  errComment: '1000 белгиден ашпасын',
};

const en: Record<keyof typeof ru, string> = {
  reviewsTitle: 'Guest reviews',
  noReviewsYet: 'No reviews yet. Guests leave them after their stay.',
  leaveReview: 'Leave a review',
  yourReview: 'Your review',
  yourRating: 'Your rating',
  ratingValue: 'Rated {value} out of 5',
  commentLabel: 'Comment (optional)',
  commentHint: 'Up to 1000 characters',
  sendReview: 'Send review',
  reviewSaved: 'Thank you! Your review has been saved.',
  errRating: 'Choose a rating from 1 to 5',
  errComment: 'No more than 1000 characters',
};

export const reviews = { ru, ky, en };
