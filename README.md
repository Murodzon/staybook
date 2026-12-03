# StayBook

Платформа бронирования номеров в отелях. Дизайн: [Technical_Design.md](Technical_Design.md).

## Запуск всего проекта через Docker (PowerShell)

Нужен только запущенный Docker Desktop. Из папки проекта.

Один раз перед первым запуском создайте файл настроек и впишите в нём `SEED_PASSWORD` (пароль тестовых аккаунтов, не короче 8 знаков). Если файл `.env` уже есть, не копируйте поверх него.

```powershell
copy .env.example .env
```

Запуск:

```powershell
docker compose up -d --build --wait
```

При запуске сами применяются миграции и в пустую базу добавляются тестовые данные: аккаунты `manager@staybook.test`, `manager2@staybook.test`, `guest@staybook.test`, `guest2@staybook.test` (это аккаунты в базе: сайт ещё не подключён к ней).

Сайт: http://localhost:3000. После изменений в коде выполните эту команду ещё раз.

Остановить (данные базы сохранятся):

```powershell
docker compose down
```

## Запуск для разработки

Нужны Node.js 24+ и Docker. Контейнер приложения занимает порт 3000, поэтому его нужно остановить:

```powershell
docker compose stop app
```

```powershell
docker compose up -d --wait db
cd server
npm install
copy .env.example .env   # задать JWT_SECRET и SEED_PASSWORD; готовый .env не заменять
npm run db:migrate
npm run db:seed
npm run dev
```

Проверка: http://localhost:3000/api/health

## Фронтенд

В другом окне терминала, из папки проекта:

```powershell
cd client
npm install
npm run dev
```

Сайт: http://localhost:5180. План разработки: [PLAN.md](PLAN.md).

## API каталога

Открыт всем, вход не нужен. Необязательный параметр `lang`: `ru` (по умолчанию), `ky`, `en`.

| Запрос | Что возвращает |
| --- | --- |
| `GET /api/hotels?city=&checkIn=&checkOut=&guests=&sort=price|rating` | Отели со свободным подходящим номером, цена «от», рейтинг |
| `GET /api/hotels/:id` | Отель, удобства, номера, первые 5 отзывов |
| `GET /api/hotels/:id/rooms?checkIn=&checkOut=&guests=` | Свободные номера и итог за период (`includeUnavailable=true` — все с причиной) |
| `GET /api/hotels/:id/reviews?page=&pageSize=` | Отзывы постранично |
| `GET /api/rooms/:id/quote?checkIn=&checkOut=&guests=` | Ночи, цена за ночь, итог, доступность |

Ошибки приходят в виде `{ "code", "message" }` (коды — раздел 13.2 дизайна).

## Демо-режим сайта

Все экраны сайта готовы, но пока работают без backend: данные хранятся в браузере (localStorage). Правила бронирования повторяют дизайн, настоящую защиту должны обеспечить сервер и база.

- Войти можно кнопкой тестового аккаунта на странице «Войти». **Пароль в демо-режиме не проверяется и не сохраняется.**
- Гость: поиск, бронирование, «Мои брони», отмена, отзыв.
- Менеджер: свои отели, номера, цены, закрытия номеров, брони отеля.
- Вернуть начальные данные: «Профиль» → «Сбросить демо-данные».
- Адреса `localhost:3000` и `localhost:5180` хранят демо-данные отдельно.

## Проверки

В папках `server` и `client`. Тесты backend требуют запущенной базы и пересоздают отдельную базу `staybook_test`.

```powershell
npm run typecheck
npm test
```

## Этапы (раздел 22.6)

- [x] 1. Основа: структура, подключение к БД, миграции, seed
- [ ] 2. Учётные записи
- [ ] 3. Каталог
- [ ] 4. Бронирование
- [ ] 5. Мои бронирования
- [ ] 6. Отзывы
- [ ] 7. Кабинет менеджера
- [ ] 8. Завершение
