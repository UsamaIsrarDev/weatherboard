import "./OfflineBanner.css";

export interface OfflineBannerProps {
  isOffline: boolean;
  cityName?: string | null;
  observedTimestamp?: number | null;
  utcOffsetSeconds?: number | null;
}

function formatObservationTime(
  utcSeconds: number,
  utcOffsetSeconds: number,
): string {
  const localDate = new Date((utcSeconds + utcOffsetSeconds) * 1000);
  try {
    return localDate.toLocaleString([], {
      timeZone: "UTC",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    const hours = String(localDate.getUTCHours()).padStart(2, "0");
    const minutes = String(localDate.getUTCMinutes()).padStart(2, "0");
    return `${hours}:${minutes}`;
  }
}

export function OfflineBanner({
  isOffline,
  cityName,
  observedTimestamp,
  utcOffsetSeconds,
}: OfflineBannerProps) {
  if (!isOffline) return null;

  const hasObservedTime =
    typeof observedTimestamp === "number" &&
    typeof utcOffsetSeconds === "number" &&
    Number.isFinite(observedTimestamp) &&
    Number.isFinite(utcOffsetSeconds);

  const observedTime = hasObservedTime
    ? formatObservationTime(observedTimestamp, utcOffsetSeconds)
    : null;

  // Only claim we are showing saved weather when weather is actually on screen.
  let message: string;
  if (observedTime && cityName) {
    message = `You're offline. Showing the last saved weather for ${cityName}.`;
  } else if (cityName) {
    message = `You're offline. Weather for ${cityName} will load once you're back online.`;
  } else {
    message = "You're offline. Searching for new cities needs a connection.";
  }

  return (
    <aside
      className="offline-banner banner banner-warn"
      role="status"
      aria-live="polite"
    >
      <div className="offline-banner__body">
        <p className="offline-banner__message">{message}</p>
        {observedTime && (
          <p className="offline-banner__observed">
            Observed at {observedTime} (city local time).
          </p>
        )}
      </div>
    </aside>
  );
}
