# LanWash Web

Веб-приложение LanWash на `app.lanwash.ru` — те же сценарии, что в Android-приложениях «LanWash» (клиенты) и «LanWash Бизнес» (владельцы, сотрудники, администратор). React, TypeScript, Vite, PWA. Работает с общим сервером LanWash (репозиторий LanWash-Backend, контракт — `docs/API.md` там).

## Запуск

Нужны Node.js 22.12+ и pnpm 11.19.

```bash
pnpm install
cp .env.example .env.local   # добавьте ключ JavaScript API Яндекс Карт
pnpm dev
```

Откройте `http://localhost:5173`. В dev запросы `/v1` и `/pay` проксируются на `https://lanwash.ru`; другой сервер, например тестовый стенд, задаёт `LANWASH_API_PROXY`:

```bash
LANWASH_API_PROXY=http://localhost:18480 pnpm dev
```

```bash
pnpm build                   # TypeScript (strict) и production build в dist/
pnpm preview                 # локальный просмотр production build
```

## Настройки

| Переменная | Назначение |
| --- | --- |
| `VITE_API_URL` | адрес API без завершающего `/`; пусто — текущий домен. Сессия живёт в cookie сервера, поэтому API должен быть на том же домене, что и приложение (`app.lanwash.ru/v1` через nginx) |
| `VITE_YANDEX_MAPS_API_KEY` | ключ JavaScript API Яндекс Карт с Referer `localhost` и `app.lanwash.ru` |
| `LANWASH_API_PROXY` | только для `pnpm dev`: куда проксировать `/v1` и `/pay` |

`.env.local` не коммитится.

## Роли и разделы

Клиенты входят и регистрируются на главной, владельцы, сотрудники и администратор — на `/business` (сервер пускает в каждое приложение только его роли). Вкладки и стартовые экраны — как в Android:

| Роль | Вкладки | Код |
| --- | --- | --- |
| Клиент | Мойки · Записи · Кошелёк · Профиль | `src/pages/*.tsx` |
| Владелец | Обзор · Мойки · Клиенты · Профиль; журнал, сеть, заявки, новая мойка | `src/pages/owner/` |
| Сотрудник | Сегодня · Чеки · Профиль; сканер QR | `src/pages/employee/` |
| Администратор | Заявки · Мойки · Жалобы · Профиль | `src/pages/admin/` |

Анкета подключения мойки и статус заявок — `src/pages/business/`, доступны и без входа (`/business/apply`, `/business/applications`). Экраны каждой роли — отдельные чанки: клиент не скачивает код кассы и администратора.

Правила записи, бонусов и кассы — `src/domain/` (порт `BookingAvailability`, `VisitAccounting`, `BonusEngine`, `AppointmentSelection`, `Validation` из Android и `domain/*.go` сервера). Окончательно всё проверяет сервер: если расчёт экрана разойдётся с серверным, сервер ответит понятным текстом, и экран его покажет.

## Сессия и данные

- **Вход** — `POST /v1/auth/login` с `cookie: true`: сервер ставит HttpOnly-cookie `lw_session` (`SameSite=Strict`, `Path=/v1/`), скрипты страницы её не видят. Изменяющие запросы несут `X-CSRF-Token`; токен приходит в ответе входа и после перезагрузки — из `GET /v1/session`, хранится только в памяти.
- **Ничего личного в браузере**: снимок аккаунта живёт только в памяти вкладки. В localStorage — тема, выбор в плашке cookie, избранные мойки (id) и номера поданных заявок с одноразовым claimToken до получения пароля. Прежние токен и снимок, которые лежали в localStorage до этой версии, при первом запуске закрываются на сервере и стираются.
- **Обновление** — `GET /v1/snapshot` с `If-None-Match` раз в 30 секунд, пока вкладка видна, и сразу при возврате во вкладку; на `304` экран не перерисовывается. После ошибок пауза растёт до 5 минут, как в Android. После каждого действия снимок обновляется, запросы идут по одному.
- **Личный QR для кассы** — суточный код с сервера (`GET /v1/me/client-pass`): одинаковый в Android и вебе, меняется в полночь по Москве и после смены пароля, хранится только в памяти. Личный QR нельзя скачать или переслать; QR записи (`lanwash:booking:<id>`) — можно.
- **Фото** перед загрузкой уменьшаются (логотип — 512 px, остальные — 1600 px), поворачиваются по EXIF и сохраняются в JPEG без метаданных (`src/utils/images.ts`).
- **Оплата** абонемента и подключения сети открывается в этой же вкладке; после оплаты сервер возвращает на `/payments/<id>` (переменная сервера `WEB_APP_URL`), страница проверяет статус.
- **Время** записей и сроков показывается по Москве — часовому поясу моек.

## Аналитика и cookie

Яндекс Метрика (тот же счётчик, что на lanwash.ru) загружается только после «Разрешить» в плашке cookie (`src/analytics.ts`). Вебвизор, отслеживание ссылок, параметры визитов и Тег Менеджер выключены: телефоны, пароли, QR и данные кассы в Метрику не попадают. При отказе cookie и записи Метрики удаляются; выбор меняется в «Профиль» → «Cookie и аналитика». Что собирается — в политике конфиденциальности на lanwash.ru (раздел «Cookie»): меняете настройки счётчика — обновите и её.

## Шрифт и иконки

`public/fonts/manrope.woff2` — вариативный Manrope (ось `wght` 200–800), подмножество: латиница с расширенной A (Škoda и другие марки), кириллица, ₽ и типографские знаки. Лицензия — SIL OFL 1.1 (`public/fonts/OFL.txt`). Пересобрать из исходного TTF (он в истории git), fonttools — во временное окружение, не в проект:

```bash
git show 3299d40:public/fonts/manrope.ttf > /tmp/manrope.ttf
python3 -m venv /tmp/fontenv && /tmp/fontenv/bin/pip install fonttools brotli
/tmp/fontenv/bin/pyftsubset /tmp/manrope.ttf --flavor=woff2 --layout-features='*' \
  --name-IDs='*' --name-languages='*' --output-file=public/fonts/manrope.woff2 \
  --unicodes='U+0000-00FF,U+0100-017F,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0301,U+0304,U+0308,U+0329,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2000-206F,U+20AC,U+20BD,U+2116,U+2122,U+2190-2193,U+2212,U+2215,U+FEFF,U+FFFD'
```

Новые символы добавляйте и в `--unicodes`, и в `unicode-range` в `src/styles.css`.

Иконки — Material Symbols Rounded из [google/material-design-icons](https://github.com/google/material-design-icons) (Apache 2.0), как в Android: SVG в `src/assets/material/`, каждая импортируется в `src/components/Icon.tsx` отдельно, поэтому в сборку попадают только используемые.

## Проверки

Pull request собирает `.github/workflows/check.yml` (TypeScript strict и Vite). Сторонние actions закреплены по полным SHA.

## Деплой

Push в `main` запускает production build. Задание `deploy` в environment `production` ждёт ручного approval, затем публикует `dist` на сервер по SSH в `DEPLOY_PATH/releases/<commit>` и переключает `DEPLOY_PATH/current`. После проверки `https://app.lanwash.ru` при ошибке происходит возврат на предыдущий релиз.

Секреты: `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_PATH`, `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS`, `VITE_YANDEX_MAPS_API_KEY`.

Конфиг nginx для `app.lanwash.ru` — в репозитории LanWash-Backend (`deploy/nginx/lanwash-app.conf`): заголовки безопасности, `no-store` для `index.html`, `sw.js` и манифеста, `no-cache` для `theme.js`, годовой кэш хешированных файлов `/assets/`, прямые ссылки на экраны открывают `index.html`, отсутствующий файл сборки — 404, `/v1` и `/pay` — на сервер API. Камера разрешена только самому сайту (`Permissions-Policy: camera=(self)`) — она нужна сканеру сотрудника.
