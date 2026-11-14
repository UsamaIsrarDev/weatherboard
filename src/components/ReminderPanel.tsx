import { useRef, useState } from "react";
import type { ReminderCity } from "../lib/reminderSettings";
import { useReminder } from "../hooks/useReminder";
import "./ReminderPanel.css";

export interface ReminderPanelProps {
  currentCity: ReminderCity | null;
}

export function ReminderPanel({ currentCity }: ReminderPanelProps) {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const {
    support,
    permission,
    settings,
    enable,
    disable,
    saveSettings,
    sendTest,
    error,
  } = useReminder(currentCity);

  const [timeOverride, setTimeOverride] = useState<string | null>(null);
  const [timeError, setTimeError] = useState<string | null>(null);
  const [stagedCityOverride, setStagedCityOverride] = useState<
    ReminderCity | null | undefined
  >(undefined);
  const [saved, setSaved] = useState(false);

  const activeTime = timeOverride ?? settings.time ?? "08:00";
  const activeCity =
    stagedCityOverride !== undefined ? stagedCityOverride : settings.city;

  const isUnsupported =
    !support.notifications ||
    !support.serviceWorker ||
    permission === "unsupported";

  const isBlocked = permission === "denied";

  function handleNotNow() {
    if (detailsRef.current) {
      detailsRef.current.open = false;
    }
  }

  function handleTimeBlur() {
    if (!activeTime || !/^([01]\d|2[0-3]):[0-5]\d$/.test(activeTime)) {
      setTimeError("Pick a reminder time");
    } else {
      setTimeError(null);
    }
  }

  function handleTimeChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value;
    setTimeOverride(val);
    if (timeError && /^([01]\d|2[0-3]):[0-5]\d$/.test(val)) {
      setTimeError(null);
    }
  }

  function handleUseCurrentCity() {
    if (!currentCity) return;
    setStagedCityOverride({
      name: currentCity.name,
      country: currentCity.country,
      lat: currentCity.lat,
      lon: currentCity.lon,
    });
  }

  async function handleSave() {
    if (!activeTime || !/^([01]\d|2[0-3]):[0-5]\d$/.test(activeTime)) {
      setTimeError("Pick a reminder time");
      return;
    }
    setTimeError(null);
    await saveSettings({
      ...settings,
      time: activeTime,
      city: activeCity,
    });
    setTimeOverride(null);
    setStagedCityOverride(undefined);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  const isDifferentCity = Boolean(
    currentCity &&
      (!activeCity ||
        activeCity.name !== currentCity.name ||
        activeCity.lat !== currentCity.lat ||
        activeCity.lon !== currentCity.lon),
  );

  return (
    <details ref={detailsRef} className="reminder-panel card">
      <summary className="reminder-panel__summary">Daily reminder</summary>

      <div className="reminder-panel__content">
        {isUnsupported ? (
          <p className="reminder-panel__unsupported">
            Reminders are not supported in this browser.
          </p>
        ) : isBlocked ? (
          <p className="reminder-panel__blocked">
            Notifications are blocked for this site. You can allow them in your
            browser's site settings; the rest of the app keeps working.
          </p>
        ) : !settings.enabled ? (
          <div className="reminder-panel__explain-card">
            <p className="reminder-panel__explain-text">
              Get a weather summary every morning. WeatherBoard needs
              notification permission to show it. We only ask after you press
              Continue, and you can turn it off any time.
            </p>
            {error && (
              <p className="reminder-panel__error" role="alert">
                {error}
              </p>
            )}
            <div className="reminder-panel__actions">
              <button
                type="button"
                className="btn btn-primary reminder-panel__btn"
                onClick={enable}
              >
                Continue
              </button>
              <button
                type="button"
                className="btn btn-ghost reminder-panel__btn"
                onClick={handleNotNow}
              >
                Not now
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="reminder-panel__field">
              <label
                htmlFor="reminder-time-input"
                className="reminder-panel__label"
              >
                Reminder time
              </label>
              <input
                id="reminder-time-input"
                type="time"
                className="input reminder-panel__time-input"
                value={activeTime}
                onChange={handleTimeChange}
                onBlur={handleTimeBlur}
                aria-invalid={Boolean(timeError)}
                aria-describedby={timeError ? "reminder-time-error" : undefined}
              />
              {timeError && (
                <p
                  id="reminder-time-error"
                  className="reminder-panel__error"
                  role="alert"
                >
                  {timeError}
                </p>
              )}
            </div>

            <div className="reminder-panel__city-section">
              <div className="reminder-panel__city-info">
                <span className="reminder-panel__city-label">
                  Reminder city:
                </span>
                <strong className="reminder-panel__city-name">
                  {activeCity
                    ? `${activeCity.name}, ${activeCity.country}`
                    : "None selected"}
                </strong>
              </div>

              {isDifferentCity && currentCity && (
                <button
                  type="button"
                  className="btn btn-ghost reminder-panel__use-city-btn"
                  onClick={handleUseCurrentCity}
                >
                  Use {currentCity.name}
                </button>
              )}
            </div>

            {error && (
              <p className="reminder-panel__error" role="alert">
                {error}
              </p>
            )}

            {saved && (
              <p className="reminder-panel__saved-msg" role="status">
                Settings saved.
              </p>
            )}

            <div className="reminder-panel__actions">
              <button
                type="button"
                className="btn btn-primary reminder-panel__btn"
                onClick={handleSave}
              >
                Save
              </button>
              <button
                type="button"
                className="btn btn-ghost reminder-panel__btn"
                onClick={sendTest}
              >
                Send test notification
              </button>
              <button
                type="button"
                className="btn btn-ghost reminder-panel__btn"
                onClick={disable}
              >
                Turn off
              </button>
            </div>

            <p className="reminder-panel__note">
              {support.periodicSync
                ? "Reminders can arrive even when the app is closed (Chrome/Edge, installed app). The exact time is chosen by the browser and may be delayed."
                : "Reminders only appear while WeatherBoard is open in this browser."}
            </p>
          </>
        )}
      </div>
    </details>
  );
}
