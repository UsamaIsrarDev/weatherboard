import { useEffect, useMemo, useRef, useState } from "react";
import { CitySearch } from "./components/CitySearch";
import type { SelectedCity } from "./components/CitySearch";
import { WeatherPanel } from "./components/WeatherPanel";
import { FavouritesPanel } from "./components/FavouritesPanel";
import { OfflineBanner } from "./components/OfflineBanner";
import { ReminderPanel } from "./components/ReminderPanel";
import { useWeather } from "./hooks/useWeather";
import type { CityCoords } from "./hooks/useWeather";
import { useFavourites } from "./hooks/useFavourites";
import { useOnlineStatus } from "./hooks/useOnlineStatus";
import { useLastCity } from "./hooks/useLastCity";
import "./App.css";

function App() {
  const isOnline = useOnlineStatus();
  const { lastCity, saveLastCity } = useLastCity();

  // Initialise selectedCity lazily from the saved last city
  const [selectedCity, setSelectedCity] = useState<SelectedCity | null>(
    () => lastCity,
  );
  const [limitMessage, setLimitMessage] = useState<string | null>(null);

  const { favourites, add, remove, isFavourite, persistent } = useFavourites();

  // Memoised so the object identity only changes when a new city is selected.
  // A fresh object on every render would make useWeather's effect re-run on
  // every render and cause an endless fetch/abort loop.
  const cityCoords = useMemo<CityCoords | null>(
    () =>
      selectedCity
        ? {
            name: selectedCity.name,
            lat: selectedCity.lat,
            lon: selectedCity.lon,
          }
        : null,
    [selectedCity],
  );

  const { status, data, error, retry } = useWeather(cityCoords);

  // When the browser goes back online and the weather status is 'error', call retry() once.
  const wasOnlineRef = useRef(isOnline);

  useEffect(() => {
    const wasOffline = !wasOnlineRef.current;
    wasOnlineRef.current = isOnline;

    if (isOnline && wasOffline && status === "error") {
      retry();
    }
  }, [isOnline, status, retry]);

  function handleSelect(city: SelectedCity) {
    setSelectedCity(city);
    saveLastCity(city);
    setLimitMessage(null);
  }

  const isSaved = selectedCity
    ? isFavourite(selectedCity.lat, selectedCity.lon)
    : false;

  function handleSave() {
    if (!selectedCity) return;
    if (isSaved) return;

    const result = add(selectedCity);
    if (!result.ok) {
      if (result.reason === "limit") {
        setLimitMessage(
          "You can save up to 5 cities. Remove one to add another.",
        );
      }
    } else {
      setLimitMessage(null);
    }
  }

  function handleRemove(id: string) {
    remove(id);
    setLimitMessage(null);
  }

  return (
    <main className="app-shell">
      <OfflineBanner
        isOffline={!isOnline}
        cityName={selectedCity?.name}
        observedTimestamp={
          status === "success" && data ? data.current.timestamp : null
        }
        utcOffsetSeconds={
          status === "success" && data ? data.utcOffsetSeconds : null
        }
      />

      <header className="app-header">
        <h1 className="app-title">Weather Board</h1>
        <p className="app-subtitle">Search for a city to see the weather.</p>
      </header>

      <section className="app-search" aria-label="City search">
        <CitySearch onSelect={handleSelect} />
      </section>

      <div
        className={`app-main-layout container${
          selectedCity ? " app-main-layout--with-weather" : ""
        }`}
      >
        <aside className="app-sidebar" aria-label="Favourites and reminders">
          <FavouritesPanel
            favourites={favourites}
            onSelect={handleSelect}
            onRemove={handleRemove}
            persistent={persistent}
          />
          <ReminderPanel currentCity={selectedCity} />
        </aside>

        {selectedCity && (
          <section
            className="app-weather"
            aria-label={`Weather for ${selectedCity.name}`}
            aria-live="polite"
          >
            <div className="app-weather__header">
              <div className="app-weather__title-row">
                <h2 className="app-weather__city">
                  {selectedCity.name}
                  <span className="app-weather__country">
                    {selectedCity.country}
                  </span>
                </h2>

                <button
                  type="button"
                  className={`btn app-fav-star-btn${
                    isSaved ? " app-fav-star-btn--saved" : ""
                  }`}
                  aria-pressed={isSaved}
                  aria-label={
                    isSaved
                      ? `${selectedCity.name} is saved to favourites`
                      : `Save ${selectedCity.name} to favourites`
                  }
                  onClick={handleSave}
                >
                  <span aria-hidden="true" className="app-fav-star-icon">
                    {isSaved ? "★" : "☆"}
                  </span>
                  <span>{isSaved ? "Saved" : "Save"}</span>
                </button>
              </div>

              {limitMessage && (
                <p
                  className="app-weather__limit-msg banner banner-warn"
                  role="status"
                >
                  {limitMessage}
                </p>
              )}
            </div>

            <WeatherPanel
              status={status}
              data={data}
              error={error}
              cityName={selectedCity.name}
              onRetry={retry}
            />
          </section>
        )}
      </div>
    </main>
  );
}

export default App;
