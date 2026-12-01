import { useState } from "react";
import { useTelegramBackButton } from "../../utils/telegramBack";
import { createPortal } from "react-dom";
import "./Onboarding.scss";
import cubes from "../../assets/images/cubes.png";
import logo from "../../assets/icons/kinopoisk.svg";
import Button from "../Button/Button";
import { formatNbsp } from "../../utils/typography";
import { openAppLink } from "../../utils/openAppLink";

const PRAVILA_KEY = "kp-advent-onboarding-pravila";

function pravilaSeen() {
  try {
    return localStorage.getItem(PRAVILA_KEY) === "1";
  } catch {
    return false;
  }
}

function markPravilaSeen() {
  try {
    localStorage.setItem(PRAVILA_KEY, "1");
  } catch {
    // Storage can be unavailable in private mode.
  }
}

type OnboardingProps = {
  onClose: () => void;
};

function Onboarding({ onClose }: OnboardingProps) {
  const [closing, setClosing] = useState(false);
  const [hidePravila] = useState(pravilaSeen);

  const close = () => {
    if (closing) return;
    setClosing(true);
  };
  useTelegramBackButton(close);

  const openCalendar = () => {
    markPravilaSeen();
    close();
  };

  return createPortal(
    <div
      className={`onboarding${closing ? " onboarding--closing" : ""}`}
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
      <div className="onboarding__veil" />
      <div className="onboarding__mask" />

      <img className="onboarding__logo" src={logo} alt="Кинопоиск" />

      <div className="onboarding__body">
        <img className="onboarding__cubes" src={cubes} alt="" />
        <div className="onboarding__copy">
          <h1 className="onboarding__title">
            Месяц подарков
          </h1>
          <p className="onboarding__text">
            {formatNbsp("Вспоминайте главные спортивные моменты года и участвуйте в розыгрышах каждый день. Каждое участие в новой ячейке добавляет шанс выиграть iPhone Duo 31 декабря.")}
          </p>
        </div>
      </div>


      <Button variant="primary" onClick={openCalendar}>Открыть календарь</Button>
      {!hidePravila && (
        <span className="onboarding__pravila">Нажимая «Открыть календарь», вы соглашаетесь с <a href="https://yandex.ru/legal/advent_kinopoisk/ru/" onClick={(event) => { event.preventDefault(); openAppLink(event.currentTarget.href); }}>правилами розыгрыша </a> и подтверждаете ознакомление с&nbsp;<a href="https://yandex.ru/legal/confidential/ru/" onClick={(event) => { event.preventDefault(); openAppLink(event.currentTarget.href); }}>политикой конфиденциальности</a></span>
      )}
    </div>,
    document.body,
  );
}

export default Onboarding;
