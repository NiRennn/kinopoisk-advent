import { useState } from "react"
import { useTelegramBackButton } from "../../utils/telegramBack"
import { createPortal } from "react-dom"
import "./ShareTrial.scss"
import Button from "../Button/Button"
import copy from "../../assets/icons/copy.svg"
import cross from "../../assets/icons/cross.svg"
import books from "../../assets/images/books.png"
import { formatNbsp } from "../../utils/typography"
import { openAppLink } from "../../utils/openAppLink"

const TRIAL_TITLE = "Спасибо, что вы с нами!"
const TRIAL_TEXT = formatNbsp("Дарим 45 дней мультиподписки Яндекс Плюс бесплатно для близких")

type ShareTrialProps = {
  code: string
  onClose: () => void
}

function shareTrial(code: string) {
  const text = `${TRIAL_TITLE}\n${TRIAL_TEXT}\n${code}`
  const shareUrl = new URL("https://t.me/share/url")
  // Без url t.me отвечает 302 на telegram.org: iOS открывает сайт, десктоп молча игнорирует ссылку.
  shareUrl.searchParams.set("url", "https://t.me/")
  shareUrl.searchParams.set("text", text)
  openAppLink(shareUrl.toString())
}

function ShareTrial({ code, onClose }: ShareTrialProps) {
  const [closing, setClosing] = useState(false)
  const [copied, setCopied] = useState(false)

  const close = () => {
    if (closing) return
    setClosing(true)
  }
  useTelegramBackButton(close)

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code)
    } catch {
      const input = document.createElement("textarea")
      input.value = code
      document.body.appendChild(input)
      input.select()
      document.execCommand("copy")
      input.remove()
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  return createPortal(
    <div
      className={`share${closing ? " share--closing" : ""}`}
      onAnimationEnd={(event) => {
        if (event.animationName === "sheet-out" && closing) onClose()
      }}
    >
      <button type="button" className="share__veil" aria-label="Закрыть" onClick={close} />
      <div className="share__card">
        <button type="button" className="share__close" aria-label="Закрыть" onClick={close}>
          <img src={cross} alt="" />
        </button>
        <div className="share__body">
          <img className="share__books" src={books} alt="" />
          <h2>{TRIAL_TITLE}</h2>
          <p>{TRIAL_TEXT}</p>
        </div>
        <div className="share__offer">
          <div className="share__code">
            <span>{copied ? "Скопировано" : code}</span>
            <button type="button" aria-label="Скопировать код" onClick={copyCode}>
              <img src={copy} alt="" />
            </button>
          </div>
          <p className="share__note">{formatNbsp("только для новых пользователей")}</p>
        </div>
        <Button onClick={() => shareTrial(code)}>Поделиться с близкими</Button>
      </div>
    </div>,
    document.body,
  )
}

export default ShareTrial
