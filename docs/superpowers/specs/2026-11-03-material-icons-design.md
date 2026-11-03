# Material-иконки PWA

## Контекст

PWA использует Lucide, Android — Material Icons Rounded. Нужно заменить все иконки PWA так, чтобы форма и метафора совпадали с Android. Android не изменяется. Шрифтовые иконки не используются: уже был сбой с отображением текста вместо символов и лишний вес.

## Решение

- Сохранить публичный API `src/components/Icon.tsx`: имена компонентов, `size`, `className`, `fill` и `aria-label`.
- Внутри использовать локальные SVG из официального `google/material-design-icons`, стиль Material Symbols Rounded, 24 px. SVG встраиваются в бандл, сетевая загрузка иконок и шрифтов не нужна.
- Цвет наследуется через `currentColor`. Для активных `Heart` и `Star` использовать заполненные Material-варианты, для неактивных — контурные. Остальные иконки сохраняют Material-форму независимо от CSS `fill`.
- Основные соответствия: `CalendarDays → calendar_month`, `MapPin → place`, `Map → map`, `CreditCard → credit_card`, `Gift → redeem`, `Hourglass → hourglass_bottom`, `Lock → lock`, `Plus → add`, `QrCode → qr_code_2`, `Receipt → receipt_long`, `Send → send`, `Sparkles → auto_awesome`, `X → close`, `ArrowLeft → arrow_back`, `Clock → schedule`, `Droplets → water_drop`, `Navigation → directions`, `PlusCircle → add_circle_outline`, `Share2 → share`, `Eye/EyeOff → visibility/visibility_off`, `Phone → phone`, `UserRound → person`, `List → list`, `Search → search`, `Car → directions_car`, `Check → check`, `LogOut → logout`, `Moon → dark_mode`, `Pencil → edit`, `Sun → light_mode`, `Trash2 → delete_outline`, `CheckCircle → check_circle`, `LoaderCircle → progress_activity`, `Crosshair → my_location`, `Download → download`, `Wallet → account_balance_wallet`, `ChevronDown → expand_more`.
- В навигации PWA вместо `Map` использовать `Place`, как в Android.
- Для денежной строки «К оплате на месте» и операции оплаты использовать точный Android-эталон `Payments`. Абонемент — `CardMembership`, пополнение — `AddCard`. Не использовать значок доллара или самодельный символ валюты.
- Для свободных постов использовать `LocalCarWash`; для неудовлетворённых правил пароля — `RadioButtonUnchecked`, для выполненных — `CheckCircle`.
- После миграции удалить `lucide-react` и неиспользуемый `@fontsource/material-symbols-rounded`, если других импортов не останется.

## Проверка

- Программно проверить, что все прежние экспорты `Icon.tsx` сохранены и в `src` не осталось Lucide/шрифтовых иконок.
- `pnpm build` должен завершаться без ошибок.
- Проверить основные экраны: навигация, мойки, карточка мойки, запись и подтверждение, кошелёк, профиль, QR, формы входа и темы.
- Убедиться, что размеры, цвет, active/filled-состояния и тёмная тема не сломались; отдельно проверить `Payments` на экране подтверждения записи.
- Не считать визуальную проверку выполненной по одной сборке; авторизованные сценарии проверять в доступной сессии или честно передать пользователю.
