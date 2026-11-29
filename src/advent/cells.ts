import type { Day } from "../api/types"
import cellEmpty from "../assets/images/cells/cell-empty1.png"
import cellKhl from "../assets/images/cells/cell-khl1.png"
import cellPrize from "../assets/images/cells/cell-prize1.png"
import cellRfc from "../assets/images/cells/cell-rfc1.png"
import cellRuspace from "../assets/images/cells/cell-ruspace1.png"
import cellZenit from "../assets/images/cells/cell-zenit1.png"
import icePrize from "../assets/images/cells/ice-prize1.png"
import iceYandex from "../assets/images/cells/ice-yandex1.png"
import iceZenit from "../assets/images/cells/ice-zenit.png"
import cellVtb from "../assets/images/cells/cell-vtb1.png"
import { dayOf } from "./format"

export type PartnerKey = "zenit" | "rfc" | "khl" | "ruspace" | "vtb"

const PARTNER_CELL: Record<PartnerKey, string> = {
  zenit: cellZenit,
  rfc: cellRfc,
  khl: cellKhl,
  ruspace: cellRuspace,
  vtb: cellVtb,
}

const PARTNER_DAY: Record<number, PartnerKey> = {
  3: "zenit",
  7: "rfc",
  11: "khl",
  15: "ruspace",
  21: "vtb",
}

export function partnerKey(day: Day): PartnerKey | null {
  if (day.kind !== "partner") return null
  const title = `${day.partner?.title ?? ""} ${day.prize?.partner ?? ""} ${day.prize?.title ?? ""}`.toLowerCase()
  if (title.includes("зенит") || title.includes("zenit")) return "zenit"
  if (title.includes("кхл") || title.includes("khl")) return "khl"
  if (title.includes("роскосмос") || title.includes("space") || title.includes("ruspace")) return "ruspace"
  if (title.includes("рфс") || title.includes("rfc")) return "rfc"
  if (title.includes("втб") || title.includes("vtb")) return "vtb"
  return PARTNER_DAY[dayOf(day.date)] ?? null
}

const PARTNER_NAME: Record<PartnerKey, string> = {
  zenit: "«Зенит»",
  rfc: "РФС",
  khl: "КХЛ",
  ruspace: "Роскосмос",
  vtb: "ВТБ"
}

export function partnerLabel(day: Day) {
  const key = partnerKey(day)
  if (key) return PARTNER_NAME[key]
  const title = day.partner?.title?.trim() ?? ""
  if (!title || /^[a-z0-9_-]+$/i.test(title)) return null
  return title
}

function nextDate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number)
  const date = new Date(Date.UTC(year, month - 1, day + 1))
  const monthText = String(date.getUTCMonth() + 1).padStart(2, "0")
  const dayText = String(date.getUTCDate()).padStart(2, "0")
  return `${date.getUTCFullYear()}-${monthText}-${dayText}`
}

export function cellView(day: Day, days: Day[]) {
  const joined = day.participated || day.status === "joined"
  if (day.status === "today" && !joined) return { src: icePrize, contain: false }
  if (joined) return { src: day.prize?.image || icePrize, contain: Boolean(day.prize?.image) }

  const key = partnerKey(day)
  const current = [...days].reverse().find((item) => item.status !== "future")
  const preview =
    current != null &&
    day.date === nextDate(current.date) &&
    day.kind !== "partner" &&
    day.status === "future"

  if (day.status === "closed") {
    if (day.prize?.image) return { src: day.prize.image, contain: true }
    if (key === "zenit") return { src: iceZenit, contain: true }
    return { src: iceYandex, contain: true }
  }
  if (preview) return { src: cellPrize, contain: false }
  if (key) return { src: PARTNER_CELL[key], contain: false }
  return { src: cellEmpty, contain: false }
}
