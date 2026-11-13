/**
 * WeatherPanel — displays current conditions + 5-day forecast.
 *
 * States:
 *  loading  → shimmer skeleton
 *  error    → banner with AppError message, retryHint, and Retry button
 *  success  → current card + 5 day forecast row
 */
import type { WeatherData } from '../hooks/useWeather';
import type { AppError } from '../types';
import { WeatherIcon, conditionLabel } from './weatherIcons';
import './WeatherPanel.css';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function round1(n: number): string {
  return n.toFixed(1);
}

/** Format m/s wind with one decimal. */
function fmtWind(ms: number): string {
  return `${round1(ms)} m/s`;
}

/** Format temperature with no decimal, keeping the sign. */
function fmtTemp(c: number): string {
  const rounded = Math.round(c);
  return `${rounded > 0 ? '' : ''}${rounded}°C`;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ─── Loading skeleton ─────────────────────────────────────────────────────────

function WeatherSkeleton() {
  return (
    <div className="wp-skeleton" aria-busy="true" aria-label="Loading weather…">
      <div className="wp-skeleton__current">
        <div className="skeleton wp-skeleton__icon" />
        <div className="wp-skeleton__meta">
          <div className="skeleton wp-skeleton__temp" />
          <div className="skeleton wp-skeleton__desc" />
        </div>
      </div>
      <div className="wp-skeleton__details">
        {[1, 2, 3].map((i) => (
          <div key={i} className="skeleton wp-skeleton__detail-pill" />
        ))}
      </div>
      <div className="wp-skeleton__forecast">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="wp-skeleton__day">
            <div className="skeleton wp-skeleton__day-label" />
            <div className="skeleton wp-skeleton__day-icon" />
            <div className="skeleton wp-skeleton__day-temp" />
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Error state ──────────────────────────────────────────────────────────────

interface ErrorViewProps {
  error: AppError;
  onRetry: () => void;
}

function ErrorView({ error, onRetry }: ErrorViewProps) {
  return (
    <div className="banner banner-error wp-error" role="alert">
      <p className="banner__message">⚠ {error.message}</p>
      {error.retryHint && <p className="banner__hint">{error.retryHint}</p>}
      <button
        type="button"
        className="btn btn-ghost wp-retry-btn"
        onClick={onRetry}
      >
        Retry
      </button>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

interface Props {
  status: 'idle' | 'loading' | 'success' | 'error';
  data: WeatherData | null;
  error: AppError | null;
  cityName: string;
  onRetry: () => void;
}

export function WeatherPanel({ status, data, error, cityName, onRetry }: Props) {
  if (status === 'idle') return null;
  if (status === 'loading') return <WeatherSkeleton />;
  if (status === 'error' && error) return <ErrorView error={error} onRetry={onRetry} />;
  if (!data) return null;

  const { current, days, source } = data;

  return (
    <article className="wp-panel" aria-label={`Weather for ${cityName}`}>
      {/* ── Fallback notice ─────────────────────────────────────────────── */}
      {source === 'open-meteo' && (
        <p className="wp-fallback-notice">
          <span aria-hidden="true">ℹ</span>{' '}
          Data provided by Open-Meteo (OpenWeatherMap unavailable)
        </p>
      )}

      {/* ── Current conditions ───────────────────────────────────────────── */}
      <section className="wp-current" aria-label="Current conditions">
        <div className="wp-current__icon-wrap">
          <WeatherIcon
            condition={current.condition}
            isDay={current.isDay}
            size={72}
            className="wp-current__icon"
          />
          <span className="sr-only">{conditionLabel(current.condition, current.isDay)}</span>
        </div>

        <div className="wp-current__info">
          <p className="wp-current__temp">{fmtTemp(current.tempC)}</p>
          <p className="wp-current__desc">{capitalize(current.description)}</p>
          <p className="wp-current__feels">Feels like {fmtTemp(current.feelsLikeC)}</p>
        </div>
      </section>

      {/* ── Detail pills ─────────────────────────────────────────────────── */}
      <ul className="wp-details" aria-label="Weather details">
        <li className="wp-detail-pill">
          <span className="wp-detail-pill__label">Humidity</span>
          <span className="wp-detail-pill__value">{current.humidity}%</span>
        </li>
        <li className="wp-detail-pill">
          <span className="wp-detail-pill__label">Wind</span>
          <span className="wp-detail-pill__value">{fmtWind(current.windSpeedMs)}</span>
        </li>
      </ul>

      {/* ── 5-day forecast ───────────────────────────────────────────────── */}
      {days.length > 0 && (
        <section className="wp-forecast" aria-label="5-day forecast">
          <h2 className="wp-forecast__heading">5-day forecast</h2>
          <ol className="wp-forecast__list">
            {days.map((day) => (
              <li key={day.date} className="wp-day-card">
                <span className="wp-day-card__label">{day.label}</span>
                <WeatherIcon
                  condition={day.condition}
                  isDay={true}
                  size={32}
                  className="wp-day-card__icon"
                />
                <span className="sr-only">{conditionLabel(day.condition)}</span>
                <span className="wp-day-card__temps">
                  <span className="wp-day-card__max">{Math.round(day.maxTempC)}°</span>
                  <span className="wp-day-card__min">{Math.round(day.minTempC)}°</span>
                </span>
                {day.precipMm > 0.1 && (
                  <span className="wp-day-card__precip" title="Precipitation">
                    <span aria-hidden="true">💧</span>{day.precipMm.toFixed(1)} mm
                  </span>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
    </article>
  );
}
