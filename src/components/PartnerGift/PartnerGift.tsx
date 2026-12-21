import { useState } from "react";
import { useTelegramBackButton } from "../../utils/telegramBack";
import { createPortal } from "react-dom";
import "../SecretGift/SecretGift.scss";
import "./PartnerGift.scss";
import Button from "../Button/Button";
import logo from "../../assets/icons/kinopoisk.svg";
import iceZenit from "../../assets/images/cells/ice-zenit.png";
import subZenit from "../../assets/images/sub-zenit.png";
import subChannels from "../../assets/images/sub-channels.png";
import boxZenitLogo from "../../assets/images/sub-zenit.png";
import boxKhlLogo from "../../assets/images/box-khl-logo.png";
import boxRfsLogo from "../../assets/images/box-rfs-logo.png";
import boxRuspaceLogo from "../../assets/images/box-ruspace-logo.png";
import boxVtbLogo from "../../assets/images/box-vtb-logo.png";
import box80Logo from "../../assets/images/box-80-logo.png";
import boxUFCLogo from "../../assets/images/box-ufc-logo.png";
import station from "../../assets/images/cells/ice-yandex1.png";
import cellRfc from "../../assets/images/cells/cell-rfc1.png";
import cellKhl from "../../assets/images/cells/cell-khl1.png";
import cellRuspace from "../../assets/images/cells/cell-ruspace1.png";
import cellVtb from "../../assets/images/cells/cell-vtb1.png";
import cell80 from "../../assets/images/cells/cell-80.png";
import cellUfc from "../../assets/images/cells/cell-ufc1.png";
import phone from "../../assets/images/cells/ice-iphone1.png";
import hlop from "../../assets/icons/hlop.svg";
import info from "../../assets/icons/info-orange.svg";
import refresh from "../../assets/icons/sub-check.svg";
import { ApiError } from "../../api/client";
import type { PartnerKey } from "../../advent/cells";
import { partnerSubscribeCopy, resultsNotice } from "../../advent/format"; import { formatNbsp } from "../../utils/typography";
import secretBox from '../../assets/images/cells/ice-prize1.png'

type PartnerStep = "subscribe" | "checking" | "failed" | "gift";

const MARK: Record<Exclude<PartnerKey, "zenit">, string> = {
  rfc: cellRfc,
  khl: cellKhl,
  ruspace: cellRuspace,
  vtb: cellVtb,
  hockey80: cell80,
  ufc: cellUfc,
};

const SUB_LOGO: Partial<Record<PartnerKey, string>> = {
  zenit: subZenit,
  khl: boxKhlLogo,
  rfc: boxRfsLogo,
  ruspace: boxRuspaceLogo,
  vtb: boxVtbLogo,
  hockey80: box80Logo,
  ufc: boxUFCLogo,
};

const BOX_LOGO: Partial<Record<PartnerKey, string>> = {
  zenit: boxZenitLogo,
  khl: boxKhlLogo,
  rfc: boxRfsLogo,
  ruspace: boxRuspaceLogo,
  vtb: boxVtbLogo,
  hockey80: box80Logo,
  ufc: boxUFCLogo,
};

const CLUB_KIND: Partial<Record<PartnerKey, string>> = {
  zenit: "футбольного клуба",
  // khl: "хоккейного клуба",
};

function channelLine(mark: PartnerKey | null, partner: string | null | undefined) {
  const name = partner?.trim() ?? ""
  const quoted = name ? (/[«»]/.test(name) ? name : `«${name}»`) : ""
  const kind = mark && !/клуб/i.test(name) ? CLUB_KIND[mark] ?? "" : ""
  return [kind, quoted].filter(Boolean).join(" ")
}

function partnerArt(mark: PartnerKey | null, logos: Partial<Record<PartnerKey, string>>) {
  if (!mark) return { src: null as string | null, kind: "" }
  const dedicated = logos[mark]
  if (dedicated) return { src: dedicated, kind: "logo" }
  if (mark !== "zenit") return { src: MARK[mark], kind: "photo" }
  return { src: null, kind: "" }
}

type PartnerGiftProps = {
  joined: boolean;
  requiresSubscription: boolean;
  multiChannel: boolean;
  title: string;
  partnerName?: string | null;
  partnerGen?: string | null;
  partnerTitle?: string | null;
  mark?: PartnerKey | null;
  image?: string | null;
  text?: string | null;
  resultsLabel: string;
  resultsAt?: string | null;
  onSubscribe: () => void;
  onCheck: () => Promise<boolean>;
  onJoin: () => void | Promise<void>;
  onClose: () => void;
};

function prizePicture(title: string, image: string | null | undefined, mark: PartnerKey | null) {
  if (image) return image;
  if (mark === "zenit") return iceZenit;
  if (/станц/i.test(title)) return station;
  if (mark) return MARK[mark];
  return station;
}

function PartnerGift({
  joined,
  requiresSubscription,
  multiChannel,
  title,
  partnerName,
  partnerGen,
  partnerTitle,
  mark = null,
  image,
  text,
  resultsLabel,
  resultsAt,
  onSubscribe,
  onCheck,
  onJoin,
  onClose,
}: PartnerGiftProps) {
  // const [step, setStep] = useState<PartnerStep>(joined ? "gift" : "subscribe");
  const [step, setStep] = useState<PartnerStep>(
    joined || !requiresSubscription ? "gift" : "subscribe",
  );
  const [closing, setClosing] = useState(false);
  const [joining, setJoining] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [error, setError] = useState("");
  const confirmed = joined || celebrating;
  const showSecretPrize = !confirmed;
  const club = partnerGen?.trim() || partnerName?.trim() || ""
  const from = club ? `Подарок от ${club}` : "Подарок от партнера"
  const channel = channelLine(mark, partnerTitle)

  const close = () => {
    if (closing) return;
    setClosing(true);
  };
  useTelegramBackButton(close);

  const check = async () => {
    if (step === "checking" || closing) return;
    setStep("checking");
    setError("");
    try {
      const ok = await onCheck();
      setStep(ok ? "gift" : "failed");
    } catch {
      setStep("failed");
    }
  };

  const join = async () => {
    if (joining || closing || confirmed) return;
    setJoining(true);
    setError("");
    try {
      await onJoin();
      setCelebrating(true);
    } catch (reason) {
      // if (reason instanceof ApiError && reason.code === "not_subscribed_partner") {
      if (
        requiresSubscription &&
        reason instanceof ApiError &&
        reason.code === "not_subscribed_partner"
      ) {
        setStep("failed");
      } else {
        setError("Не получилось принять участие");
      }
    } finally {
      setJoining(false);
    }
  };

  // const gift = step === "gift";
  const gift = !requiresSubscription || confirmed || step === "gift";
  const subLogo = partnerArt(mark, SUB_LOGO);
  const boxLogo = partnerArt(mark, BOX_LOGO);

  return createPortal(
    <div
      className={`secret partner${multiChannel && !gift ? " partner--channels" : ""}${gift && confirmed ? " secret--joined" : ""}${closing ? " secret--closing" : ""}`}
      onTransitionEnd={(event) => {
        if (
          event.target === event.currentTarget &&
          event.propertyName === "opacity" &&
          closing
        ) {
          onClose();
        }
      }}
    >
      <div className="secret__veil" />
      <div className="secret__texture" />
      <img className="secret__logo" src={logo} alt="Кинопоиск" />

      {!gift && step === "failed" && (
        <div className="partner__alert" role="alert">
          <img src={info} alt="" />
          <p>
            {formatNbsp(multiChannel
              ? "Вы не подписались на все каналы-партнеров повторите попытку еще раз"
              : "Подписка на канал клуба-партнёра пока не найдена. Проверьте подписку и попробуйте ещё раз")}
          </p>
        </div>
      )}

      {gift && (
        <div className={`secret__toast${confirmed ? " partner__toast--in" : ""}`}>
          <img src={phone} alt="" />
          <p>
            +1 Шанс на розыгрыш
            <br />
            iPhone Duo
          </p>
        </div>
      )}

      {!gift && step === "checking" ? (
        <div className="partner__check">
          <img src={refresh} alt="" />
          <h1>{multiChannel ? "Проверяем подписку…" : "Проверяем подписку..."}</h1>
        </div>
      ) : gift ? (
        <div className="secret__body">
          <div className={`partner__hero${showSecretPrize ? " partner__hero--box" : ""}`}>
            <img
              className={showSecretPrize ? "partner__box" : "secret__prize"}
              src={showSecretPrize ? secretBox : prizePicture(title, image, mark)}
              alt=""
            />
            {!multiChannel && boxLogo.src && (
              <div
                className={`partner__badge partner__badge--${boxLogo.kind}`}
                style={{ backgroundImage: `url("${boxLogo.src}")` }}
              />
            )}
          </div>
          <div className="secret__copy">
            {!confirmed && <p className="partner__from">{formatNbsp(from)}</p>}
            <h1 className="secret__title">
              {showSecretPrize ? "Секретный приз" : "Вы участвуете!"}
            </h1>
            <p className="secret__text">
              {confirmed ? (
                <>
                  {text?.trim() ? `${formatNbsp(text.trim())} ` : ""}
                  {resultsNotice(resultsAt ?? null)}
                </>
              ) : (
                formatNbsp(`Для участия нажмите кнопку ниже. ${resultsLabel}`)
              )}
            </p>
          </div>
        </div>
      ) : (
        <div className="secret__body">
          {multiChannel ? (
            <img className="partner__channels" src={subChannels} alt="" />
          ) : subLogo.src && (
            <div
              className={`partner__mark partner__mark--${subLogo.kind}`}
              style={{ backgroundImage: `url("${subLogo.src}")` }}
            />
          )}
          <div className="secret__copy">
            <h1 className="secret__title">
              {multiChannel ? <>Подпишитесь<br />на каналы партнеров</> : "Подпишитесь на канал"}
              {!multiChannel && channel && (
                <>
                  <br />
                  {formatNbsp(channel)}
                </>
              )}
            </h1>
            <p className="secret__text">
              {partnerSubscribeCopy()}
            </p>
          </div>
        </div>
      )}

      <div className="secret__footer">
        {gift ? (
          <>
            <div className={`secret__status${confirmed ? " partner__status--in" : ""}`}>
              <div className="secret__status-copy">
                <p>Вы участвуете!</p>
                <span>{resultsLabel}</span>
              </div>
              <img src={hlop} alt="" />
            </div>
            {error && <p className="secret__error">{error}</p>}
            <Button
              variant={confirmed ? "secondary" : "primary"}
              loading={joining}
              onClick={confirmed ? close : join}
            >
              {confirmed ? "Закрыть" : "Участвовать"}
            </Button>
          </>
        ) : (
          <div className="partner__actions">
            <Button onClick={onSubscribe}>Подписаться</Button>
            <Button variant="secondary" onClick={check}>
              Проверить подписку
            </Button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

export default PartnerGift;
