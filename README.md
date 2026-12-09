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
copy .env.example .env   # задать SEED_PASSWORD (JWT_SECRET для разработки необязателен); готовый .env не заменять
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

## API учётных записей

Вход по cookie: токен (JWT, 7 дней) лежит в `httpOnly` cookie, `sameSite=lax`, в продакшене ещё и `secure`. Пароль хранится только как хэш bcrypt (cost 12).

| Запрос | Что делает |
| --- | --- |
| `POST /api/auth/signup` | Регистрация: `fullName`, `email`, `password` (не короче 8, буква и цифра), `isHotelManager` → роль `manager`. Ответ 201 и cookie |
| `POST /api/auth/signin` | Вход по `email` и `password`. Любая ошибка — одинаковая `BAD_CREDENTIALS`. Не больше 10 попыток за 15 минут с одного адреса |
| `POST /api/auth/signout` | Выход, cookie удаляется (204) |
| `GET /api/auth/profile` | Профиль вошедшего или `UNAUTHORIZED` |

Изменяющие запросы с чужого сайта (заголовок `Origin`) отклоняются: `FORBIDDEN`. Секрет подписи токена — `JWT_SECRET` в файле `.env` (не короче 32 символов, в продакшене обязателен).

## API бронирования

`POST /api/bookings` (нужен вход гостем; менеджеру — `FORBIDDEN`). Тело: `roomId`, `checkIn`, `checkOut`, `guests`, необязательный `expectedTotal` (итог, который гость видел на экране). Необязательный `?lang=`. Ответ 201 с описанием брони: номер брони `SB-XXXXXX`, отель, номер, ночи, цена за ночь и итог, `phase`, `canCancel`.

Порядок проверок: даты → номер существует → вместимость → итог → закрытия номера → вставка. Итог считает сервер. Ошибки: `VALIDATION_FAILED`, `DATES_INVALID`, `GUESTS_OVER_CAPACITY`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `QUOTE_CHANGED` (в ответе `newTotal`), `ROOM_NOT_AVAILABLE`.

Двойную бронь не даёт сохранить сама база (ограничение `bookings_no_overlap`), а блокировка строки номера согласует брони с закрытиями. Цена в брони запоминается на момент бронирования. 

Остальные запросы (нужен вход гостем, чужая бронь неотличима от несуществующей):

| Запрос | Что делает |
| --- | --- |
| `GET /api/bookings?view=upcoming|current|past|cancelled` | Свои брони (без `view` — все). Предстоящие по дате заезда, остальные от новых к старым |
| `GET /api/bookings/:id` | Одна своя бронь |
| `POST /api/bookings/:id/cancel` | Отмена до дня заезда. Ошибки: `BOOKING_ALREADY_CANCELLED`, `BOOKING_ALREADY_STARTED`, `NOT_FOUND` |

`POST /api/bookings/:id/review` — отзыв о завершённом проживании (`rating` 1–5, необязательный `comment` до 1000 знаков). Ошибки: `REVIEW_NOT_ALLOWED` (бронь отменена или выезд ещё не прошёл), `REVIEW_DUPLICATE`, `NOT_FOUND`.

Отменённая бронь номер не занимает, он сразу снова доступен. Двойное нажатие «Отменить» безопасно.

## API кабинета менеджера

Нужен вход менеджером (гостю — `FORBIDDEN`). Чужие отель, номер и закрытие неотличимы от несуществующих (`NOT_FOUND`).

| Запрос | Что делает |
| --- | --- |
| `GET`, `POST /api/manage/hotels` | Свои отели; новый отель |
| `PATCH /api/manage/hotels/:id` | Тексты на трёх языках, удобства, показ в поиске |
| `GET`, `POST /api/manage/hotels/:id/rooms` | Номера отеля; новый номер (`ROOM_NUMBER_TAKEN`) |
| `GET`, `PATCH /api/manage/rooms/:id` | Тип, вместимость, цена, доступность (`ROOM_HAS_BOOKINGS`) |
| `GET`, `POST /api/manage/rooms/:id/closures` | Закрытия номера (`DATES_INVALID`, `ROOM_HAS_BOOKINGS`, `CLOSURE_OVERLAP`) |
| `DELETE /api/manage/closures/:id` | Снять закрытие |
| `GET /api/manage/hotels/:id/bookings` | Брони отеля с гостями; фильтры `status`, `roomId`, `checkInFrom`, `checkInTo`, `q`, страницы |

## Как пользоваться сайтом

Все экраны работают через API, данные лежат в базе. При `npm run dev` в `client` запросы `/api` идут на http://localhost:3000, поэтому Docker должен быть запущен.

- Войти можно тестовым аккаунтом: кнопка на странице «Войти» подставляет email, пароль задан в `SEED_PASSWORD` в файле `.env`.
- Гость: поиск, бронирование, «Мои брони», отмена, отзыв.
- Менеджер: свои отели, номера, цены, закрытия номеров, брони отеля.

## Проверки

В папках `server` и `client`. Тесты backend требуют запущенной базы и пересоздают отдельную базу `staybook_test`.

```powershell
npm run typecheck
npm test
```

### Тесты в браузере (Playwright)

Два пути: гость (регистрация → поиск → бронь → отмена) и менеджер (вход → закрытие номера). Тесты добавляют записи, поэтому запускаются на отдельной копии приложения со своей базой. Нужен установленный Edge или Chrome. Из корня проекта:

```powershell
$env:APP_PORT=3001; $env:DB_PORT=5437; docker compose -p staybook-e2e up -d --build --wait
$env:E2E_URL="http://localhost:3001"; $env:SEED_PASSWORD="<пароль из .env>"
cd e2e; npm ci; npm test; cd ..
docker compose -p staybook-e2e down -v
Remove-Item Env:APP_PORT, Env:DB_PORT, Env:E2E_URL, Env:SEED_PASSWORD
```

При каждом пуше GitHub Actions (`.github/workflows/ci.yml`) проверяет типы, тесты backend и клиента, сборку и тесты в браузере.

## Как показать проект (5 минут)

1. Поиск: «Бишкек», даты, 2 гостя → отель «Ала-Тоо» → свободные номера и цена за период.
2. Войти гостем (`guest@staybook.test`) → забронировать номер → номер брони `SB-…`.
3. «Мои брони» → отмена: номер сразу снова свободен.
4. Войти менеджером (`manager@staybook.test`) → изменить цену номера: поиск показывает новую, старые брони не меняются.
5. Закрыть номер на даты брони: система отказывает и называет мешающую бронь.
6. Брони отеля с фильтрами.

## Этапы (раздел 22.6)

- [x] 1. Основа: структура, подключение к БД, миграции, seed
- [x] 2. Учётные записи
- [x] 3. Каталог
- [x] 4. Бронирование
- [x] 5. Мои бронирования
- [x] 6. Отзывы
- [x] 7. Кабинет менеджера
- [x] 8. Завершение
