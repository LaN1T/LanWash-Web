// Тема до первой отрисовки, без мигания. Лендинг передаёт выбранную тему параметром ?theme= (общая cookie
// lanwash.theme на домене .lanwash.ru), иначе берётся сохранённый выбор. Отдельным файлом, а не inline-скриптом,
// чтобы политика CSP могла запретить inline-скрипты.
;(function () {
  var url = new URL(window.location.href)
  var shared = url.searchParams.get('theme')
  var match = document.cookie.match(/(?:^|; )lanwash\.theme=(light|dark|system)/)
  var saved = match ? match[1] : null
  if (!saved) {
    try {
      saved = localStorage.getItem('lanwash.theme')
    } catch (error) {
      // Хранилище недоступно — светлая тема по умолчанию.
    }
  }
  var preference = shared === 'dark' || shared === 'light' ? shared : saved === 'system' || saved === 'dark' || saved === 'light' ? saved : 'light'
  var dark = preference === 'dark' || (preference === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.themePreference = preference
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  if (shared !== null) {
    url.searchParams.delete('theme')
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
  }
  if (shared === 'dark' || shared === 'light') {
    var domain = window.location.hostname.slice(-'lanwash.ru'.length) === 'lanwash.ru' ? ';domain=.lanwash.ru' : ''
    var secure = window.location.protocol === 'https:' ? ';Secure' : ''
    document.cookie = 'lanwash.theme=' + preference + ';path=/;max-age=31536000;SameSite=Lax' + domain + secure
  }
})()
