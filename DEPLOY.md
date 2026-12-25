# Выкладка StayBook на сервер

Всё делается руками. Адреса, пароли и домен в этот файл и в репозиторий не записываются.

Нужно: сервер EC2 (Ubuntu) с Docker и Git, база RDS PostgreSQL, подключённая к этому серверу.

## Первый запуск

1. Память: на `t3.micro` всего 1 ГБ, сборке этого мало. Один раз добавить файл подкачки:

   ```bash
   sudo fallocate -l 2G /swapfile
   sudo chmod 600 /swapfile
   sudo mkswap /swapfile
   sudo swapon /swapfile
   echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
   ```

2. Скачать проект:

   ```bash
   git clone https://github.com/Murodzon/staybook.git
   cd staybook
   ```

3. Скачать сертификат AWS для базы:

   ```bash
   mkdir -p certs
   curl -o certs/rds.pem https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem
   ```

4. Заполнить настройки (образец — `.env.prod.example`):

   ```bash
   cp .env.prod.example .env
   chmod 600 .env
   openssl rand -hex 48     # это значение вписать в JWT_SECRET
   nano .env                # сохранить Ctrl+O, Enter; выйти Ctrl+X
   ```

   Адрес базы: консоль AWS → RDS → база → Connectivity & security → Endpoint.

5. Запустить (первая сборка идёт несколько минут):

   ```bash
   docker compose -f docker-compose.prod.yml up -d --build --wait
   curl http://localhost/api/health
   ```

   Ответ `{"status":"ok","db":"ok"}` — сервер работает и видит базу.

## Домен и HTTPS

1. У регистратора: запись **A** с доменом (или поддоменом) на Elastic IP сервера.
2. Проверить на своём компьютере: `nslookup ваш-домен`.
3. На сервере вписать `DOMAIN=ваш-домен` в `.env` и выполнить команду запуска ещё раз.

Caddy сам получит и будет продлевать сертификат. Порты 80 и 443 должны быть открыты.

## Обновление (релиз)

На своём компьютере: изменить, проверить тестами, `git push`, дождаться зелёной проверки в GitHub Actions.

На сервере:

```bash
cd ~/staybook
git pull
docker compose -f docker-compose.prod.yml up -d --build --wait
curl http://localhost/api/health
docker image prune -f
```

С доменом вместо `localhost` открыть сайт в браузере и пройти: вход → поиск → бронь → отмена.

## Откат, если релиз сломался

```bash
git log --oneline -5
git checkout <предыдущий коммит>
docker compose -f docker-compose.prod.yml up -d --build --wait
```

Вернуться к обычной работе: `git checkout main`.
Миграции базы откат не отменяет: перед релизом с новой миграцией сделать снимок базы в консоли RDS.

## Логи и статистика

Каждый запрос записан строкой JSON: время, адрес, код ответа, длительность.
Логи лежат в журнале Ubuntu (journald) и не стираются при релизе.

Статистика: пользователи и брони из базы, запросы и ошибки из логов.

```bash
sh stats.sh                  # за последние 24 часа
sh stats.sh "7 days ago"     # за неделю
sh stats.sh "1 hour ago"     # за час
```

Сами записи:

```bash
docker compose -f docker-compose.prod.yml logs -f app                              # в реальном времени
journalctl CONTAINER_NAME=staybook-prod-app-1 --since "24 hours ago" -o cat        # и из прошлых релизов
journalctl CONTAINER_NAME=staybook-prod-app-1 -o cat | grep '"statusCode":500'     # ошибки сервера
```

Сколько места занимает журнал: `journalctl --disk-usage`. Старые записи Ubuntu удаляет сама.

## Проверка через REST API (Hoppscotch / Postman)

- `GET https://ваш-домен/api/health`
- `GET https://ваш-домен/api/hotels?city=Бишкек&checkIn=ГГГГ-ММ-ДД&checkOut=ГГГГ-ММ-ДД&guests=2`
- `POST https://ваш-домен/api/auth/signin` с телом `{ "email": "...", "password": "..." }`
