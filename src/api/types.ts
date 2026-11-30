export type DayKind = "secret" | "partner" | "final"
export type DayStatus = "future" | "today" | "joined" | "closed"
export type DayResult = "pending" | "missed" | "won" | "lost"

export type Prize = {
  title: string
  title_acc?: string | null
  title_gen?: string | null
  partner?: string | null
  partner_gen?: string | null
  text: string
  image: string | null
  type: "physical" | "digital"
}

export type Partner = {
  title: string
  url: string
}

export type Fact = {
  title: string
  text: string
product_url?: string | null;
url?: string | null;
  image: string | null
}

export type Winner = {
  id: number
  form_required: boolean
  form_filled: boolean
  form_deadline: string
  promo_code: string | null
  promo_terms?: string | null;
}

export type Day = {
  date: string
  kind: DayKind
  status: DayStatus
  participated: boolean
  result: DayResult | null
  results_at: string | null
  results_published?: boolean
  prize: Prize | null
  logo?: string | null
  partner?: Partner | null
  fact?: Fact | null
  winner?: Winner | null
}

export type AdventUser = {
  id: number
  name: string
  username: string | null
  photo: string | null
}

export type Trial = {
  code: string | null
  share_text?: string | null
  terms: string | null
}

export type OpenResponse = {
  user: AdventUser
  subscribed: boolean
  bot_url: string
  privacy_url?: string | null
  rules_url?: string | null
  days: Day[]
  trial?: Trial | null
}

export type CheckSubResponse = {
  subscribed: boolean
}

export type WinnerForm = {
  full_name: string
  contact: string
  city: string
  address: string
  consent: boolean
}
