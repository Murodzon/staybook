// Коды ошибок и сообщения пользователю (раздел 13.2 дизайна).
export const ERRORS = {
  VALIDATION_FAILED: [400, 'Проверьте введённые данные'],
  DATES_INVALID: [400, 'Проверьте даты: заезд не раньше сегодня, выезд позже заезда, не более 30 ночей'],
  GUESTS_OVER_CAPACITY: [400, 'В этом номере не поместится столько гостей'],
  UNAUTHORIZED: [401, 'Войдите в аккаунт, чтобы продолжить'],
  BAD_CREDENTIALS: [401, 'Неверный email или пароль'],
  FORBIDDEN: [403, 'У вас нет доступа к этому разделу'],
  NOT_FOUND: [404, 'Не найдено'],
  EMAIL_IN_USE: [409, 'Этот email уже зарегистрирован'],
  ROOM_NOT_AVAILABLE: [409, 'Этот номер уже занят на выбранные даты'],
  QUOTE_CHANGED: [409, 'Цена изменилась. Проверьте новый итог и подтвердите ещё раз'],
  BOOKING_ALREADY_CANCELLED: [409, 'Бронирование уже отменено'],
  BOOKING_ALREADY_STARTED: [409, 'Заезд уже наступил, отменить бронирование нельзя'],
  REVIEW_NOT_ALLOWED: [409, 'Отзыв можно оставить только после завершённого проживания'],
  REVIEW_DUPLICATE: [409, 'Вы уже оставили отзыв на это бронирование'],
  ROOM_NUMBER_TAKEN: [409, 'Номер с таким обозначением уже есть в отеле'],
  ROOM_HAS_BOOKINGS: [409, 'На этот номер есть будущие бронирования — изменение невозможно'],
  CLOSURE_OVERLAP: [409, 'На эти даты номер уже закрыт'],
  RATE_LIMITED: [429, 'Слишком много попыток. Подождите несколько минут'],
  INTERNAL: [500, 'Что-то пошло не так. Попробуйте ещё раз'],
} as const satisfies Record<string, readonly [number, string]>;

export type ErrorCode = keyof typeof ERRORS;

export class AppError extends Error {
  constructor(
    public code: ErrorCode,
    public details?: Record<string, unknown>,
  ) {
    super(code);
    this.name = 'AppError';
  }
}
