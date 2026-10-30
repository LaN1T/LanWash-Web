# LanWash Web

Клиентское PWA LanWash на `app.lanwash.ru`. React, TypeScript, Vite. Использует общий backend с Android-приложениями.

## Запуск

Нужны Node.js 22.12+ и pnpm 11.19.

```bash
pnpm install
cp .env.example .env.local   # добавьте ключ JavaScript API Яндекс Карт
pnpm dev
```

Откройте `http://localhost:5173`. В dev запросы `/v1` и `/pay` проксируются на `https://lanwash.ru`.

```bash
pnpm build                   # TypeScript и production build в dist/
pnpm preview                 # локальный просмотр production build
```

## Настройки

| Переменная | Назначение |
| --- | --- |
| `VITE_API_URL` | адрес API без завершающего `/`; пусто — текущий домен |
| `VITE_YANDEX_MAPS_API_KEY` | ключ JavaScript API Яндекс Карт с Referer `localhost` и `app.lanwash.ru` |

`.env.local` не коммитится.

## Деплой

Push в `main` запускает production build. Задание `deploy` в environment `production` ждёт ручного approval, затем публикует `dist` на сервер по SSH в `DEPLOY_PATH/releases/<commit>` и переключает `DEPLOY_PATH/current`. После проверки `https://app.lanwash.ru` при ошибке происходит возврат на предыдущий релиз.

Секреты: `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_PATH`, `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS`, `VITE_YANDEX_MAPS_API_KEY`. В nginx корень приложения указывает на `DEPLOY_PATH/current`.
