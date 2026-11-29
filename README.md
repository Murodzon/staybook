# StayBook

Платформа бронирования номеров в отелях. Дизайн: [Technical_Design.md](Technical_Design.md).

## Запуск всего проекта через Docker (PowerShell)

Нужен только запущенный Docker Desktop. Из папки проекта:

```powershell
docker compose up -d --build --wait
```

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
copy .env.example .env   # задать свой JWT_SECRET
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

## Проверки

```powershell
npm run typecheck
npm test
```

## Этапы (раздел 22.6)

- [ ] 1. Основа: структура и подключение к БД (готово), миграции, seed
- [ ] 2. Учётные записи
- [ ] 3. Каталог
- [ ] 4. Бронирование
- [ ] 5. Мои бронирования
- [ ] 6. Отзывы
- [ ] 7. Кабинет менеджера
- [ ] 8. Завершение
