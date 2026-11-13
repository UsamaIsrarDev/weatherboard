import { useMemo, useState } from "react";
import { CitySearch } from "./components/CitySearch";
import type { SelectedCity } from "./components/CitySearch";
import { WeatherPanel } from "./components/WeatherPanel";
import { useWeather } from "./hooks/useWeather";
import type { CityCoords } from "./hooks/useWeather";
import "./App.css";

function App() {
  const [selectedCity, setSelectedCity] = useState<SelectedCity | null>(null);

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

  function handleSelect(city: SelectedCity) {
    setSelectedCity(city);
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <h1 className="app-title">WeatherBoard</h1>
        <p className="app-subtitle">Search for a city to see the weather.</p>
      </header>

      <section className="app-search" aria-label="City search">
        <CitySearch onSelect={handleSelect} />
      </section>

      {selectedCity && (
        <section
          className="app-weather container"
          aria-label={`Weather for ${selectedCity.name}`}
          aria-live="polite"
        >
          <h2 className="app-weather__city">
            {selectedCity.name}
            <span className="app-weather__country">{selectedCity.country}</span>
          </h2>
          <WeatherPanel
            status={status}
            data={data}
            error={error}
            cityName={selectedCity.name}
            onRetry={retry}
          />
        </section>
      )}
    </main>
  );
}

export default App;
