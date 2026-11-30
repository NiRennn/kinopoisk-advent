import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react"
import gsap from "gsap"
import { useNavigate } from "react-router-dom"
import "./Game.scss"
import appRoutes from "../../routes/routes"
import Onboarding from "../Onboarding/Onboarding"
import SecretGift from "../SecretGift/SecretGift"
import FinalGift from "../FinalGift/FinalGift"
import PartnerGift from "../PartnerGift/PartnerGift"
import LaterDay from "../LaterDay/LaterDay"
import PastDay from "../PastDay/PastDay"
import Result, { type ResultOutcome } from "../Result/Result"
import Button from "../Button/Button"
import { ApiError } from "../../api/client"
import { checkPartner, getDay, joinDay, openApp, submitWinnerForm } from "../../api/advent"
import type { Day, WinnerForm } from "../../api/types"
import { getAdventSession, prepareDay, presentCode, setAdventSession, type AdventPhase } from "../../advent/session"
import { cellView, partnerKey, partnerLabel } from "../../advent/cells"
import { dayOf, resultsLabel } from "../../advent/format"
import { formatNbsp } from "../../utils/typography"
import { revealCalendar } from "../../utils/motion"
import { joinMockDay } from "../../advent/mock"
import logo from "../../assets/icons/kinopoisk.svg"
import info from "../../assets/icons/info-gray.svg"
import bubble from "../../assets/images/bubble.png"
import share from '../../assets/icons/share.svg'
import ShareTrial from "../ShareTrial/ShareTrial"

const SEEN_KEY = "kp-advent-seen-results"
const TRIAL_TIP_KEY = "kp-advent-trial-tip"
// const ONBOARDING_KEY = "kp-advent-onboarding"

type Modal =
  | { type: "gift" | "partner" | "final" | "later" | "past" | "result"; day: Day }
  | null

function readSeen() {
  try {
    const parsed = JSON.parse(localStorage.getItem(SEEN_KEY) || "[]") as unknown
    return new Set(Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [])
  } catch {
    return new Set<string>()
  }
}

// function onboardingSeen() {
//   try {
//     return localStorage.getItem(ONBOARDING_KEY) === "1"
//   } catch {
//     return false
//   }
// }

// function markOnboardingSeen() {
//   try {
//     localStorage.setItem(ONBOARDING_KEY, "1")
//   } catch {
//     // Storage can be unavailable in private mode.
//   }
// }

function markSeen(date: string) {
  const seen = readSeen()
  seen.add(date)
  localStorage.setItem(SEEN_KEY, JSON.stringify([...seen]))
}

function outcomeOf(result: Day["result"]): ResultOutcome | null {
  if (result === "won") return "win"
  if (result === "lost") return "lose"
  if (result === "missed") return "missed"
  return null
}

function screenFor(day: Day, mode: "cell" | "result"): Modal {
  if (day.status === "future") return { type: "later", day }
  if (day.result === "missed") return { type: "result", day }
  if (day.result === "won" || day.result === "lost") {
    if (mode === "result") return day.kind === "final" ? { type: "final", day } : { type: "result", day }
    return { type: "past", day }
  }
  if (day.kind === "partner") return { type: "partner", day }
  if (day.kind === "final") return { type: "final", day }
  return { type: "gift", day }
}

function pendingAction(days: Day[]): { day: Day; mode: "cell" | "result" } | null {
  const query = new URLSearchParams(window.location.search).get("day")
  if (query) {
    const day = days.find((item) => item.date === query)
    return day ? { day, mode: "cell" } : null
  }
  const seen = readSeen()
  const day = [...days].reverse().find((item) => item.results_published && (item.result === "won" || item.result === "lost") && !seen.has(item.date))
  return day ? { day, mode: "result" } : null
}

function telegramLink(raw: string) {
  const trimmed = raw.trim()
  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^(t\.me|telegram\.me|telegram\.dog)\//i.test(trimmed)
      ? `https://${trimmed}`
      : trimmed.startsWith("@")
        ? `https://t.me/${trimmed.slice(1)}`
        : trimmed
  let url: URL
  try {
    url = new URL(withProtocol)
  } catch {
    return null
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, "")
  if (host !== "t.me" && host !== "telegram.me" && host !== "telegram.dog") return null
  const parts = url.pathname.split("/").filter(Boolean)
  if (parts[0] === "s" && parts.length > 1) parts.shift()
  return `https://t.me/${parts.join("/")}${url.search}${url.hash}`
}

function openTelegram(url: string) {
  if (!url) return
  const link = telegramLink(url)
  const tg = window.Telegram?.WebApp
  if (link && typeof tg?.openTelegramLink === "function") {
    try {
      tg.openTelegramLink(link, { force_request: true })
    } catch {
      // The client rejected the link.
    }
    return
  }
  const target = link ?? url
  if (typeof tg?.openLink === "function") tg.openLink(target)
  else window.open(target, "_blank", "noopener")
}

function joinedDays(list: Day[]) {
  return list.filter((item) => item.participated || item.status === "joined").length
}

function Game() {
  const navigate = useNavigate()
  const initial = getAdventSession()
  const [phase, setPhase] = useState<AdventPhase>(initial?.phase ?? "error")
  const [days, setDays] = useState<Day[]>(initial?.days ?? [])
  const [modal, setModal] = useState<Modal>(null)
  const [botUrl] = useState(initial?.botUrl ?? "")
  const [trialCode, setTrialCode] = useState<string | null>(initial?.trialCode ?? null)
  const [showOnboarding, setShowOnboarding] = useState(false)
  const [revealGrid, setRevealGrid] = useState(false)
  const [showHint, setShowHint] = useState(false)
  const [showShare, setShowShare] = useState(false)
  const [showTrialTip, setShowTrialTip] = useState(false)
  const openedToday = useRef(false)
  const introduced = useRef(false)
  const liveRef = useRef(initial?.live ?? false)
  const mockSub = useRef(false)
  const pendingRef = useRef<{ day: Day; mode: "cell" | "result" } | null>(null)
  const gameRef = useRef<HTMLDivElement>(null)
  const fieldRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLSpanElement>(null)
  const logoRef = useRef<HTMLImageElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const revealed = useRef(false)
  const shareAfterClose = useRef(false)
  const [cellsReady, setCellsReady] = useState(false)

  const mergeDay = (day: Day) => {
    const next = prepareDay(day)
    setDays((current) => current.map((item) => (item.date === next.date ? { ...item, ...next, fact: next.fact ?? item.fact, winner: next.winner ?? item.winner } : item)))
    setModal((current) => {
      if (!current || current.day.date !== next.date) return current
      return {
        ...current,
        day: { ...current.day, ...next, fact: next.fact ?? current.day.fact, winner: next.winner ?? current.day.winner },
      }
    })
    return next
  }

  useEffect(() => {
    if (getAdventSession()) return
    navigate({ pathname: appRoutes.LOADDING, search: window.location.search }, { replace: true })
  }, [navigate])

  useEffect(() => {
    if (phase !== "ready" || introduced.current) return
    introduced.current = true
    // if (onboardingSeen()) {
    //   setRevealGrid(true)
    //   return
    // }
    pendingRef.current = pendingAction(days)
    setShowOnboarding(true)
  }, [phase])

  useEffect(() => {
    if (showOnboarding || modal || showShare || phase !== "ready" || openedToday.current) {
      setShowHint(false)
      return
    }

    let timer = window.setTimeout(() => setShowHint(true), 5000)
    const reset = () => {
      setShowHint(false)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setShowHint(true), 5000)
    }

    const node = gameRef.current
    const events = ["pointerdown", "wheel", "keydown", "touchstart"] as const
    events.forEach((event) => window.addEventListener(event, reset, { passive: true }))
    node?.addEventListener("scroll", reset, { passive: true })

    return () => {
      window.clearTimeout(timer)
      events.forEach((event) => window.removeEventListener(event, reset))
      node?.removeEventListener("scroll", reset)
    }
  }, [showOnboarding, modal, showShare, phase])

  const openCell = async (event: MouseEvent<HTMLDivElement>) => {
    if (!revealed.current) return
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>(".game__content-field-item")
    const date = button?.dataset.date
    if (!date) return
    const known = days.find((item) => item.date === date)
    if (!known) return
    if (known.status === "today") {
      openedToday.current = true
      setShowHint(false)
    }
    if (!liveRef.current || known.status === "future") {
      setModal(screenFor(known, "cell"))
      return
    }
    try {
      const full = mergeDay(await getDay(date))
      setModal(screenFor(full, "cell"))
    } catch (reason) {
      if (reason instanceof ApiError && reason.http === 403) {
        setPhase("subscribe")
        return
      }
      setModal(screenFor(known, "cell"))
    }
  }

  const participate = async (day: Day) => {
    const finish = async (next: Day) => {
      const count = joinedDays(days.map((item) => (item.date === next.date ? next : item)))
      if (count !== 2) return
      let code = trialCode
      if (!code && liveRef.current) {
        try {
          const data = await openApp()
          code = presentCode(data.trial?.code)
        } catch {
          code = null
        }
      }
      if (!code) return
      setTrialCode(code)
      const session = getAdventSession()
      if (session) setAdventSession({ ...session, trialCode: code })
      shareAfterClose.current = true
    }
    if (!liveRef.current) {
      await finish(mergeDay(joinMockDay(day)))
      return
    }
    try {
      await finish(mergeDay(await joinDay(day.date)))
    } catch (reason) {
      if (reason instanceof ApiError && reason.code === "day_closed") {
        const fresh = mergeDay(await getDay(day.date))
        setModal(screenFor(fresh, "cell"))
        return
      }
      throw reason
    }
  }

  const sendForm = async (day: Day, form: WinnerForm) => {
    if (!day.winner) return
    await submitWinnerForm(day.winner.id, form)
    mergeDay({ ...day, winner: { ...day.winner, form_filled: true } })
  }

  const finishOnboarding = () => {
    // markOnboardingSeen()
    setShowOnboarding(false)
    setRevealGrid(true)
    const action = pendingRef.current
    pendingRef.current = null
    if (!action) return
    if (!liveRef.current || action.day.status === "future") {
      setModal(screenFor(action.day, action.mode))
      return
    }
    void getDay(action.day.date)
      .then((full) => {
        const next = mergeDay(full)
        setModal(screenFor(next, action.mode))
      })
      .catch(() => setModal(screenFor(action.day, action.mode)))
  }

  const closeResult = () => {
    if (modal?.type === "result") markSeen(modal.day.date)
    setModal(null)
  }

  useLayoutEffect(() => {
    if (revealed.current) {
      setCellsReady(true)
      return
    }
    if (phase !== "ready" || !revealGrid || showOnboarding || modal) return
    const field = fieldRef.current
    if (!field) return
    const cells = Array.from(field.querySelectorAll<HTMLElement>(".game__content-field-item"))
    if (!cells.length) return
    const timeline = revealCalendar(cells, headerRef.current, logoRef.current, barRef.current)
    if (timeline.duration() === 0) {
      revealed.current = true
      setCellsReady(true)
      return
    }
    timeline.eventCallback("onComplete", () => {
      revealed.current = true
      setCellsReady(true)
    })
    return () => {
      timeline.kill()
      if (!revealed.current) gsap.set(cells, { autoAlpha: 0, y: 16, scale: 0.94 })
    }
  }, [phase, revealGrid, showOnboarding, modal, days.length])

  useEffect(() => {
    if (!shareAfterClose.current || modal || showOnboarding || !trialCode) return
    const timer = window.setTimeout(() => {
      shareAfterClose.current = false
      setShowShare(true)
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [modal, showOnboarding, trialCode])

  useEffect(() => {
    if (!showTrialTip) return
    const close = () => setShowTrialTip(false)
    document.addEventListener("pointerdown", close, true)
    return () => document.removeEventListener("pointerdown", close, true)
  }, [showTrialTip])

  const day = modal?.day
  const outcome = day ? outcomeOf(day.result) : null
  const label = day ? resultsLabel(day.results_at, day.result) : ""

  if (!initial) return null

  return (
    <div className="game" ref={gameRef}>
      <svg className="game__filters" aria-hidden="true">
        <filter id="cell-number-inset" x="-30%" y="-60%" width="160%" height="220%" colorInterpolationFilters="sRGB">
          <feFlood floodColor="#FDFDFD" floodOpacity="0.74" result="flood3" />
          <feComposite in="flood3" in2="SourceAlpha" operator="out" result="outside3" />
          <feOffset in="outside3" dx="0" dy="-3" result="offset3" />
          <feGaussianBlur in="offset3" stdDeviation="1" result="blur3" />
          <feComposite in="blur3" in2="SourceAlpha" operator="in" result="inner3" />
          <feBlend in="inner3" in2="SourceGraphic" mode="overlay" result="withHighlight" />

          <feFlood floodColor="#DED9DD" floodOpacity="1" result="flood2" />
          <feComposite in="flood2" in2="SourceAlpha" operator="out" result="outside2" />
          <feGaussianBlur in="outside2" stdDeviation="1.1" result="blur2" />
          <feComposite in="blur2" in2="SourceAlpha" operator="in" result="inner2" />

          <feFlood floodColor="#000000" floodOpacity="0.52" result="flood1" />
          <feComposite in="flood1" in2="SourceAlpha" operator="out" result="outside1" />
          <feOffset in="outside1" dx="1" dy="0" result="offset1" />
          <feGaussianBlur in="offset1" stdDeviation="0.35" result="blur1" />
          <feComposite in="blur1" in2="SourceAlpha" operator="in" result="inner1" />

          <feMerge>
            <feMergeNode in="withHighlight" />
            <feMergeNode in="inner2" />
            <feMergeNode in="inner1" />
          </feMerge>
        </filter>
      </svg>
      {phase === "ready" && (
        <div className="game__content">
          <img ref={logoRef} src={logo} alt="" className="game__content-logo" />
          <span ref={headerRef} className="game__content-header">Месяц подарков</span>
          <div
            ref={fieldRef}
            className={`game__content-field${cellsReady ? "" : " game__content-field--locked"}`}
            onClick={openCell}
          >
            {days.map((item, index) => {
              const today = item.status === "today"
              const view = cellView(item, days)
              const numberOpen = item.status !== "future"
              const hintMirror = today && index % 3 === 2
              return (
                <button
                  key={item.date}
                  className={`game__content-field-item${today && showHint ? " game__content-field-item--hint" : ""}`}
                  type="button"
                  data-date={item.date}
                >
                  <img
                    src={view.src}
                    alt=""
                    className={`game__content-field-item-img${view.contain ? " game__content-field-item-img--past" : ""}`}
                  />
                  <span className={`game__content-field-item-number${numberOpen ? " game__content-field-item-number--open" : ""}`} data-n={dayOf(item.date)}>
                    {dayOf(item.date)}
                  </span>
                  {today && (
                    <span className={`game__hint${hintMirror ? " game__hint--mirror" : ""}${showHint ? " game__hint--in" : ""}`} aria-hidden={!showHint}>
                      <img src={bubble} alt="" className="game__hint-bubble" />
                      <span className="game__hint-text">
                        Нажмите чтобы узнать,
                        <br />
                        что выпало сегодня!
                      </span>
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {phase === "ready" && (
        <div ref={barRef} className="game__blur">
          <div className="game__blur-wrapper">
            <div className="game__blur-tip">
              <img src={info} alt="" className="game__blur-tip-img" />
              <span className="game__blur-tip-text">{formatNbsp("Нажимайте на кубики льда каждый день, чтобы увидеть приз, который будет разыгрываться сегодня")}</span>
            </div>
            {trialCode && (
              <span className="game__share">
                {showTrialTip && (
                  <button type="button" className="game__trial-tip" onClick={() => setShowTrialTip(false)}>
                    <img src={bubble} alt="" className="game__trial-tip-bubble" />
                    <span className="game__trial-tip-text">
                      Ваш промокод
                      <br />
                      на Яндекс Плюс
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  className="game__blur-share-btn"
                  aria-label="Поделиться"
                  onClick={() => {
                    setShowTrialTip(false)
                    setShowShare(true)
                  }}
                >
                  <img src={share} alt="" className="game__blur-share-btn-img" />
                </button>
              </span>
            )}
          </div>

        </div>
      )}

      {showShare && trialCode && (
        <ShareTrial
          code={trialCode}
          onClose={() => {
            setShowShare(false)
            if (localStorage.getItem(TRIAL_TIP_KEY)) return
            localStorage.setItem(TRIAL_TIP_KEY, "1")
            setShowTrialTip(true)
          }}
        />
      )}

      {phase === "auth" && (
        <div className="game__gate">
          <h1>Откройте адвент из бота</h1>
          <p>Авторизация работает только внутри Telegram.</p>
        </div>
      )}

      {phase === "subscribe" && (
        <div className="game__gate">
          <h1>Сначала подпишитесь на каналы в боте</h1>
          {botUrl && <Button onClick={() => openTelegram(botUrl)}>Открыть бота</Button>}
        </div>
      )}

      {phase === "error" && (
        <div className="game__gate">
          <h1>Нет связи с адвентом</h1>
          <p>Проверьте сеть и попробуйте ещё раз.</p>
          <Button onClick={() => navigate({ pathname: appRoutes.LOADDING, search: window.location.search }, { replace: true })}>Повторить</Button>
        </div>
      )}

      {phase === "ready" && showOnboarding && <Onboarding onClose={finishOnboarding} />}

      {phase === "ready" && modal?.type === "gift" && (
        <SecretGift
          joined={modal.day.status === "joined" || modal.day.participated}
          title={modal.day.prize?.title || "Шанс на розыгрыш"}
          titleAcc={modal.day.prize?.title_acc}
          titleGen={modal.day.prize?.title_gen}
          text={modal.day.prize?.text || ""}
          image={modal.day.prize?.image}
          resultsLabel={label}
          resultsAt={modal.day.results_at}
          onJoin={() => participate(modal.day)}
          onClose={() => setModal(null)}
        />
      )}

      {phase === "ready" && modal?.type === "final" && (
        <FinalGift
          joined={modal.day.status === "joined" || modal.day.participated}
          title={modal.day.prize?.title || ""}
          titleAcc={modal.day.prize?.title_acc}
          image={modal.day.prize?.image}
          resultsLabel={label}
          resultsAt={modal.day.results_at}
          outcome={
            modal.day.results_published && (modal.day.result === "won" || modal.day.result === "lost")
              ? modal.day.result
              : null
          }
          onJoin={() => participate(modal.day)}
          onRules={() => openTelegram(botUrl)}
          onClaim={() => {
            setModal({
              type: "result",
              day: modal.day,
            });
          }}
          onClose={() => setModal(null)}
        />
      )}

      {phase === "ready" && modal?.type === "partner" && day && (
        <PartnerGift
          joined={day.status === "joined" || day.participated}
          // title={day.prize?.title || "Клубный мерч!"}
          requiresSubscription={day.partner != null}
          title={day.prize?.title || "Клубный мерч!"}
          partnerName={partnerLabel(day)}
          partnerGen={day.prize?.partner_gen}
          partnerTitle={day.prize?.partner}
          mark={partnerKey(day)}
          image={day.prize?.image}
          resultsLabel={label}
          resultsAt={day.results_at}
          onSubscribe={() => {
            if (!liveRef.current) {
              mockSub.current = true
              return
            }
            if (day.partner?.url) openTelegram(day.partner.url)
          }}
          onCheck={async () => {
            if (!liveRef.current) return mockSub.current
            const result = await checkPartner(day.date)
            return result.subscribed
          }}
          onJoin={() => participate(day)}
          onClose={() => setModal(null)}
        />
      )}

      {phase === "ready" && modal?.type === "later" && (
        <LaterDay date={modal.day.date} onClose={() => setModal(null)} />
      )}

      {phase === "ready" && modal?.type === "past" && (
        <PastDay
          image={modal.day.prize?.image}
          text={modal.day.prize?.text}
          onClose={() => setModal(null)}
          onOpen={() => setModal(screenFor(modal.day, "result"))}
        />
      )}

      {phase === "ready" && modal?.type === "result" && day && outcome && (
        <Result
          date={day.date}
          outcome={outcome}
          fact={day.fact}
          resultsAt={day.results_at}
          resultsPublished={day.results_published === true}
          prizeTitle={day.prize?.title}
          prizeText={day.prize?.text}
          prizeImage={day.prize?.image}
          prizeType={day.prize?.type}
          formRequired={day.winner?.form_required ?? false}
          formFilled={day.winner?.form_filled ?? false}
          promoCode={day.winner?.promo_code}
          promoTerms={day.winner?.promo_terms}
          onSubmit={liveRef.current && day.winner ? (form) => sendForm(day, form) : undefined}
          onClose={closeResult}
        />
      )}
    </div>
  )
}

export default Game
