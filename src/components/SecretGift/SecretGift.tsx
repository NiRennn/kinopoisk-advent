import { useState } from "react";
import { useTelegramBackButton } from "../../utils/telegramBack";
import { createPortal } from "react-dom";
import "./SecretGift.scss";
import Button from "../Button/Button";
import logo from "../../assets/icons/kinopoisk.svg";
import station from "../../assets/images/cells/ice-yandex1.png";
import phone from "../../assets/images/cells/ice-iphone1.png";
import hlop from "../../assets/icons/hlop.svg";
import { joinedCopy, prizeCase } from "../../advent/format";
// import { alreadyCopy } from "../../advent/format";
import { formatNbsp } from "../../utils/typography";
import secretBox from "../../assets/images/cells/ice-prize1.png";

type SecretGiftProps = {
  joined: boolean;
  title: string;
  titleAcc?: string | null;
  titleGen?: string | null;
  text: string;
  image?: string | null;
  resultsLabel: string;
  resultsAt?: string | null;
  onJoin: () => void | Promise<void>;
  onClose: () => void;
};

function SecretGift({ joined, title, titleGen, image, resultsLabel, resultsAt, onJoin, onClose }: SecretGiftProps) {
  const [closing, setClosing] = useState(false);
  const [joining, setJoining] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [error, setError] = useState("");
  const showBox = !joined && !celebrating;
  const matchMaximum = !showBox && /\/match-maximum[^/?#]*\.webp(?:$|[?#])/i.test(image ?? "");

  const close = () => {
    if (closing || joining) return;
    setClosing(true);
  };
  useTelegramBackButton(close);

  const handleAction = async () => {
    if (closing || joining) return;
    if (!joined && !celebrating) {
      setJoining(true);
      setError("");
      try {
        await onJoin();
        setCelebrating(true);
      } catch {
        setError("Не получилось принять участие");
      } finally {
        setJoining(false);
      }
      return;
    }
    close();
  };

  return createPortal(
    <div
      className={`secret${!showBox ? " secret--joined" : ""}${closing ? " secret--closing" : ""}`}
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

      <div className="secret__toast">
        <img src={phone} alt="" />
        <p>
          +1 Шанс на розыгрыш
          <br />
          iPhone Duo
        </p>
      </div>

      <div className="secret__body">
        <div className={`secret__hero${showBox ? " secret__hero--box" : ""}${matchMaximum ? " secret__hero--match" : ""}`}>
          <img className={showBox ? "secret__box" : "secret__prize"} src={showBox ? secretBox : image || station} alt="" />
        </div>
        <div className="secret__copy">
          <h1 className="secret__title">
            {showBox ? (
              <>
                Что скрывает
                <br />
                сегодняшний день?
              </>
            ) : (
              "Вы участвуете!"
            )}
            {/* ) : (
              "Вы уже участвуете"
            )} */}
          </h1>
          <p className="secret__text">
            {showBox
              ? formatNbsp("Новая ячейка — новый розыгрыш! Нажмите «Участвовать», чтобы узнать, какой подарок мы приготовили сегодня, и получить шанс его выиграть.")
              : joinedCopy(prizeCase(title, titleGen), resultsAt ?? null)}
            {/* : alreadyCopy(resultsAt ?? null) */}
          </p>
        </div>
      </div>

      <div className="secret__footer">
        <div className="secret__status">
          <div className="secret__status-copy">
            <p>Вы участвуете!</p>
            <span>{resultsLabel}</span>
          </div>
          <img src={hlop} alt="" />
        </div>
        {error && <p className="secret__error">{error}</p>}
        <Button
          variant={joined || celebrating ? "secondary" : "primary"}
          loading={joining}
          onClick={handleAction}
        >
          {joined || celebrating ? "Вернуться в календарь" : "Участвовать"}
        </Button>
      </div>
    </div>,
    document.body,
  );
}

export default SecretGift;
