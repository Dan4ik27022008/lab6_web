# URL Shortener API (Express.js 5 + OpenAPI 3 + PostgreSQL)

REST API сервісу скорочення посилань, розроблений за підходом **design-first** (OpenAPI 3.0.3) на базі **Node.js**, **Express.js 5** та **PostgreSQL** із запуском у контейнерах **Docker Compose**.

## Основні можливості

- Створення скорочених посилань з автоматично згенерованим 6-символьним кодом (Base62) або власним `alias` (`POST /api/links`).
- Перегляд переліку всіх посилань (`GET /api/links`) та детальної інформації про окреме посилання (`GET /api/links/{code}`).
- Зміна цільової URL-адреси для існуючого короткого коду (`PATCH /api/links/{code}`).
- Видалення короткого посилання (`DELETE /api/links/{code}`).
- Публічне перенаправлення `302 Found` на оригінальну URL-адресу з атомарним підрахунком переходів (`GET /{code}`).
- Перевірка стану сервера та підключення до бази даних (`GET /api/health`).
- Інтерактивна документація **Swagger UI**, побудована безпосередньо з файлу `openapi.yaml` (`GET /docs`).

## Вимоги до середовища

- [Docker](https://www.docker.com/) та Docker Compose (v2+)
- *(Опціонально, для локальної перевірки специфікації)* Node.js v22+ та npm

## Швидкий старт (запуск у Docker)

1. **Клонуйте репозиторій та перейдіть у директорію проєкту:**
   ```bash
   git clone https://github.com/Dan4ik27022008/lab6_web.git
   cd lab6_web
   ```

2. **Створіть файл змінних середовища `.env` на основі шаблону `.env.sample`:**
   ```bash
   cp .env.sample .env
   ```
   За потреби змініть значення у `.env` (наприклад, `POSTGRES_PASSWORD` або `PORT`).

3. **Зберіть образи та запустіть контейнери (`app` і `db`):**
   ```bash
   docker compose up -d --build
   ```
   Під час першого запуску PostgreSQL автоматично виконає скрипт `db/init.sql` для створення таблиці `links` та індексу.

4. **Відкрийте інтерактивну документацію Swagger UI у браузері:**
   - [http://localhost:8080/docs](http://localhost:8080/docs)

## Змінні середовища (`.env`)

| Змінна | Опис | Значення за замовчуванням у `.env.sample` |
| :--- | :--- | :--- |
| `PORT` | Зовнішній та внутрішній порт HTTP-сервера | `8080` |
| `BASE_URL` | Базова URL-адреса для формування поля `short_url` | `http://localhost:8080` |
| `POSTGRES_HOST` | Ім'я хоста сервісу БД у мережі Docker Compose | `db` |
| `POSTGRES_PORT` | Порт PostgreSQL усередині контейнера | `5432` |
| `POSTGRES_DB` | Назва бази даних | `url_shortener` |
| `POSTGRES_USER` | Ім'я користувача бази даних | `shortener_user` |
| `POSTGRES_PASSWORD` | Пароль користувача бази даних | `change_me_password` |

## Ендпоінти API

| Метод | Шлях | Опис | Коди стану |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Перевірка працездатності сервера та підключення до БД | `200`, `503` |
| `POST` | `/api/links` | Створити нове коротке посилання | `201`, `400`, `409`, `500` |
| `GET` | `/api/links` | Отримати список усіх скорочених посилань | `200`, `500` |
| `GET` | `/api/links/{code}` | Отримати інформацію про посилання за кодом | `200`, `404`, `500` |
| `PATCH` | `/api/links/{code}` | Оновити оригінальну URL-адресу посилання | `200`, `400`, `404`, `500` |
| `DELETE` | `/api/links/{code}` | Видалити коротке посилання | `204`, `404`, `500` |
| `GET` | `/{code}` | Перейти за коротким посиланням (`Location: <original_url>`) | `302`, `404`, `500` |
| `GET` | `/docs` | Інтерактивна документація Swagger UI | `200` |

## Приклади використання (`curl`)

```bash
# Перевірка стану сервісу
curl -i http://localhost:8080/api/health

# Створення короткого посилання з власним alias
curl -i -X POST http://localhost:8080/api/links \
  -H "Content-Type: application/json" \
  -d '{"url":"https://www.google.com","alias":"google"}'

# Отримання інформації про посилання
curl -i http://localhost:8080/api/links/google

# Перехід за коротким посиланням (302 Redirect)
curl -i http://localhost:8080/google

# Оновлення цільової адреси
curl -i -X PATCH http://localhost:8080/api/links/google \
  -H "Content-Type: application/json" \
  -d '{"url":"https://www.google.com/maps"}'

# Видалення посилання
curl -i -X DELETE http://localhost:8080/api/links/google
```

## Управління контейнерами та валідація специфікації

- **Перевірка специфікації OpenAPI лінтером Redocly:**
  ```bash
  npx @redocly/cli lint openapi.yaml
  ```
- **Перегляд логів сервера:**
  ```bash
  docker compose logs -f app
  ```
- **Зупинка контейнерів зі збереженням даних у named volume `pgdata`:**
  ```bash
  docker compose down
  ```
- **Повне очищення контейнерів разом із томами бази даних:**
  ```bash
  docker compose down -v
  ```

## Структура проєкту

```text
lab6_web/
├── db/
│   └── init.sql          # SQL-скрипт ініціалізації таблиці links та індексу
├── src/
│   ├── app.js            # Налаштування Express 5, Swagger UI, маршрутів та помилок
│   ├── db.js             # Підключення до PostgreSQL через pg-promise
│   └── utils.js          # Генерація короткого коду та валідація вхідних даних
├── .dockerignore         # Виключення зайвих файлів під час збірки Docker-образу
├── .env.sample           # Шаблон змінних середовища
├── .gitignore            # Правила ігнорування файлів Git
├── compose.yaml          # Конфігурація сервісів app, db та тому pgdata
├── Dockerfile            # Інструкція збірки образу Node.js застосунку
├── main.js               # Точка входу HTTP-сервера
├── openapi.yaml          # Контракт API у форматі OpenAPI 3.0.3
├── package.json          # Метадані проєкту та залежності
├── package-lock.json     # Фіксація версій пакетів
├── README.md             # Інструкція розгортання та використання проєкту
├── redocly.yaml          # Конфігурація правил лінтера Redocly CLI
└── test.txt              # Журнал перевірочних команд curl зі Swagger UI
```