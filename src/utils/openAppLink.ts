export function openAppLink(url: string) {
  if (!url) return
  const tg = window.Telegram?.WebApp
  if (url.startsWith("https://t.me/")) {
    if (typeof tg?.openTelegramLink === "function") {
      tg.openTelegramLink(url)
      return
    }
  } else if (typeof tg?.openLink === "function") {
    tg.openLink(url)
    return
  }
  window.open(url, "_blank")
}
