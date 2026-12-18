# ИСЭ ВолгГТУ • ход работ

## 1. Аудит исходной версии

База [main f0c88a9](https://github.com/vstu-ise/demo-repository/tree/f0c88a988cd3eb6ccccccd921522d34082a0190c), отдельная ветка refactor/frontend-architecture. Изменён только PROGRESS.md. Публикации нет.

В прежнем клоне demo-repository ветка ivan/programme-tabs на 6c4c0e3 содержит семь изменённых файлов и два новых пути. Оставлена без изменений. В main уже есть programme-tabs.js и старые адреса вкладок. При переносе сверить обе версии ivan/css/pages.css, ivan/js/widgets.js и applied-informatics/{ru,en}.html. В локальных шаблонах одновременно заданы статический и Vue-атрибут aria-selected. Сохранить исходное доступное состояние без конфликтующих атрибутов. В main дополнительно есть анимации новостей и проектов и пять WebP.

Инвентаризация всех 141 файлов, чтение текстовых исходников скриптом, разбор 28 JSON, проверка непустых ресурсов. Python 3.13 собрал 20 маршрутов × 2 языка. У 40 документов нет пропущенных локальных файлов в статических href и src. Это не проверка динамических переходов, якорей и внешних сайтов. В GitHub Actions используется Python 3.12, сборка dist и загрузка артефакта при PR, push в main и ручном запуске.

На снимках главной видны белая шапка, синий баннер, светлый фон, белые карточки, мобильная колонка. Сохраняем Montserrat, восемь пунктов меню, логотип со ссылкой домой. Эталонные снимки и JSON Lighthouse хранятся вне Git в рабочей папке на уровень выше клона.

Lighthouse 13.9.0, один локальный запуск на режим, главная / с демоданными. Повторить в тех же условиях после изменений.

| Режим | Performance | FCP, мс | LCP, мс | CLS | TBT, мс |
|---|---:|---:|---:|---:|---:|
| Мобильный | 100 | 1377 | 1377 | 0,0003 | 28 |
| Десктоп | 100 | 602 | 602 | 0,0020 | 0 |

Обнаружены 40 языковых шаблонов страниц, парные detail-фрагменты, три labels.json, тексты в JS, повторяющиеся цепочки классов отступов и размеров, две пары responsive и accessibility. Все виджеты получают общий набор интерактивных скриптов. Поиск загружает HTML разделов. Настройки доступности записываются в localStorage (ise-accessibility). Явной записи document.cookie в прикладном JS нет. Проверить заголовки целевого хостинга и получить утверждённые документы о cookie и согласии.

### Django

[Документация](https://kafendra-backend-kotoffey.msk1.amvera.tech/api/docs/) и [OpenAPI](https://kafendra-backend-kotoffey.msk1.amvera.tech/api/schema/) содержат 18 GET, basicAuth и cookieAuth. Осмотрен список доступных моделей [панели](https://kafendra-backend-kotoffey.msk1.amvera.tech/kafedra-panel/). Записи не редактировались. Публикация из панели сквозным тестом не проверялась.

| Раздел | Что есть и что сделать |
|---|---|
| Преподаватели | department/teachers/ возвращает full_name и photo. Нынешний фильтр по title отбрасывает преподавателей. Отобразить профиль по slug. |
| Новости и календарь | events/articles/ и events/events/ раздельны. Использовать cover, published_at и starts_at, ends_at, учитывать is_demo. Для календаря запросить фильтр по интервалу дат. |
| Проекты | science/projects/ имеет category__slug, year, supervisor и другие фильтры. Для участников и результатов нужна детальная запись по slug. Сохранить ссылки с id. |
| Обучение | education/programs/ и детализация с disciplines, semester, competences, career_prospects. Для приёма есть admission/, для студентов announcements/, resources/, documents/ под education/. Сверить год набора и профиль с утверждённым планом, запросить эти поля у команды. |
| Перевод | В схеме нет явных пар RU/EN или параметра языка. Согласовать локализованные поля, редактирование в панели и правила отсутствующего перевода для всех коллекций. |
| Форма | В конфигурации есть /feedback/, в схеме нет POST. Нужны маршрут, поля темы и согласия, формат ошибок, правила CSRF и защиты от спама. До этого не показывать успешную отправку. |
| Партнёры и контакты | Отдельных моделей в видимом меню и публичных методов нет. Нужны редактируемые организации, логотипы, ссылки, описание сотрудничества, контактные лица, реквизиты и порядок вывода. |
| Поиск | Есть search по коллекциям. Запросить общий метод с языком, типом материала и ссылкой. Локальный индекс формировать при сборке, динамические результаты получать из доступных коллекций. |

Базовый путь коллекций /api/v1/. Текущий код запрашивает /{ключ}/, читает только первую страницу и ищет image. Требуются явные пути, разбор results и next, отдельная обработка admission и деталей. Для localhost:8000 в ответах teachers и projects нет Access-Control-Allow-Origin. Согласовать разрешённые источники или размещение под одним доменом. В публичный JS не передавать учётные данные панели.

Публичные GET при проверке вернули count=0 для преподавателей, проектов, программ и статей. Запрос мероприятий завершился по тайм-ауту при повторной попытке. Поля записей сверены по схеме. Нужны тестовые опубликованные двуязычные записи от команды для проверки наполнения.

## 2. Архитектура на согласовании

Предложение для следующего этапа. Исходники сайта пока не менялись.

```text
src/
  layouts/base.html
  components/
    header.html footer.html accessibility.html cookie-banner.html search.html
    content-card.html detail.html load-error.html not-found.html
    program-tabs.html carousel.html news-list.html news-calendar.html
    featured-projects.html project-list.html
  pages/
    index.html about.html contacts.html applicants.html programs.html
    applied-informatics.html business-informatics.html students.html
    teachers.html teacher.html projects.html project.html
    news.html article.html calendar.html feedback.html 404.html
  css/
    variables.css style.css animations.css responsive.css accessibility.css
  js/
    app.js config.js api.js navigation.js accessibility.js content.js
    carousel.js calendar.js news.js search.js feedback.js filters.js
    tabs.js teachers.js students.js projects.js cookies.js
  locales/ru.json en.json
  data/
    pages.json navigation.json contacts.json admissions.json
    demo/news.json demo/projects.json demo/teachers.json
  assets/images/ fonts/ vendor/
build.py  .github/workflows/build.yml  .gitignore
README.md  CONTRIBUTING.md  PROGRESS.md  dist/ (генерируется)
```

- marina/layout → layouts, компоненты шапки и подвала, data и locales. Порядок меню остаётся в navigation.json. Имена разделов берутся из словарей. Новых пунктов меню нет.
- Все */pages/*/page.json → один data/pages.json с id, section, detail, подключаемыми скриптами и старыми адресами. Заголовки и описания → locales. Шаблоны ru/en объединить по имени папки. Из 20 маршрутов 17 получают обычные шаблоны. Для applied-informatics-subjects и applied-informatics-careers сборка создаёт совместимые входы на вкладки, для search — вход в поиск с сохранением запроса. Обеспечить рабочую ссылку без JS. Существующие index.html, en/index.html, pages/ и pages/en/ сохранить.
- shared/templates, denis/templates, ivan/templates, vika/templates → components. Уникальные части detail-before/meta/after оставить в шаблонах статьи, проекта и преподавателя, общий каркас в detail.html. Единственная форма в feedback.html принимает topic=admission или topic=cooperation, выбор можно изменить.
- Сохранить синтаксис сборщика. Например, [[t applicants.title]] подставляет экранированный текст в HTML. При несовпадении ключей, пустом значении или неизвестной ссылке сборка завершается с ошибкой. Для JS генерировать только нужные сообщения из тех же словарей. При смене языка сохранять параметры материала, тему и вкладку. Переводы публикаций приходят из API.
- */css → пять таблиц по назначению. Сначала сохранить каскад и значения, затем объединять правила по блокам. Классы вида shapka, knopka, karta, poisk, karta-title заменять вместе с селекторами JS и Vue. Служебные data-widget не привязывать к стилям.
- */js/widgets.js → модули по функциям. Сохранить Vue 3, data-widget и существующие переходы вкладок, клавиатуру, управление высотой и reduced motion. Обычная навигация остаётся ссылками. Поиск в шапке открывается без перехода, поддерживает Escape и задержку ввода. Общие скрипты подключать всегда, остальные по странице. Отдельная библиотека переводов не нужна.
- ivan/images, marina/fonts, shared/vendor → assets с лицензиями. Сохранить WebP и проверять ссылки на исходные PNG до удаления. denis/data, ivan/data и vika/js/demo-teachers.js разделить на справочные и демонстрационные данные. Демо включается явно, пустой ответ API не заменяется примерами.
- build.py формирует страницы, маршруты, индекс поиска и dist. В Actions оставить сборку и артефакт, добавить проверку языков, старых URL и локальных ссылок. Новых зависимостей сайта нет.

**Следующий шаг** — получить согласование структуры. Затем перенести общий каркас и сборку в этой ветке, сравнить маршруты и внешний вид с эталоном, зафиксировать проверенный этап. Далее выполнить функциональные доработки, проверить материалы ВолгГТУ, контакты, партнёров и документы, обновить инструкции, провести браузерные проверки и повторить Lighthouse. Не отправлять в main.
