import { useState } from "react";
import { CitySearch } from "./components/CitySearch";
import type { SelectedCity } from "./components/CitySearch";
import "./App.css";

function App() {
  const [selectedCity, setSelectedCity] = useState<SelectedCity | null>(null);

  return (
    <main className="app-shell">
      <header className="app-header">
        <h1 className="app-title">WeatherBoard</h1>
        <p className="app-subtitle">Search for a city to see the weather.</p>
      </header>

      <section className="app-search" aria-label="City search">
        <CitySearch onSelect={setSelectedCity} />
      </section>

      {selectedCity && (
        <section className="app-selected" aria-live="polite" aria-atomic="true">
          <p className="app-selected__label">Selected city</p>
          <p className="app-selected__city">
            {selectedCity.name},{" "}
            <span className="app-selected__country">{selectedCity.country}</span>
          </p>
          <p className="app-selected__coords">
            {selectedCity.lat.toFixed(4)}°,&nbsp;
            {selectedCity.lon.toFixed(4)}°
          </p>
        </section>
      )}
    </main>
  );
}

export default App;
