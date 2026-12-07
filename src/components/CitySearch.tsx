/**
 * CitySearch - accessible combobox for city autocomplete.
 *
 * ARIA pattern: combobox → listbox → option
 * https://www.w3.org/WAI/ARIA/apg/patterns/combobox/
 *
 * Keyboard:
 *   ArrowDown / ArrowUp  - move active option
 *   Enter                - confirm active or first option
 *   Escape               - close listbox, return focus to input
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useCitySearch } from "../hooks/useCitySearch";
import type { City } from "../types";
import "./CitySearch.css";

// Types

export interface SelectedCity {
  name: string;
  country: string;
  countryCode: string;
  lat: number;
  lon: number;
}

interface Props {
  onSelect: (city: SelectedCity) => void;
}

// Component

export function CitySearch({ onSelect }: Props) {
  // What the input shows.
  const [inputValue, setInputValue] = useState("");
  // What we actually search for. Only the user's typing changes this, never a
  // selection. Otherwise picking "Karachi" would put "Karachi, Pakistan" in the
  // input and trigger a second search that finds nothing.
  const [searchQuery, setSearchQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [validationMsg, setValidationMsg] = useState("");

  const { results, status, error, retry } = useCitySearch(searchQuery);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const listboxId = useId();
  const optionIdPrefix = useId();

  const optionId = (i: number) => `${optionIdPrefix}-opt-${i}`;

  // Open the listbox whenever there is something to show. This reacts to the
  // search result changing, so it runs while rendering (not in an effect) to
  // avoid a cascading re-render. The guard makes it converge in one pass.
  const [prevStatus, setPrevStatus] = useState(status);
  const [prevResults, setPrevResults] = useState(results);
  if (status !== prevStatus || results !== prevResults) {
    setPrevStatus(status);
    setPrevResults(results);
    if (status === "loading" || status === "error" || results.length > 0) {
      setIsOpen(true);
      setActiveIndex(-1);
    } else {
      setIsOpen(false);
    }
  }

  // Scroll active option into view
  useEffect(() => {
    if (activeIndex < 0) return;
    const el = listRef.current?.querySelector<HTMLElement>(
      `[id="${optionIdPrefix}-opt-${activeIndex}"]`,
    );
    el?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, optionIdPrefix]);

  // Handlers

  function handleInput(value: string) {
    setInputValue(value);
    setSearchQuery(value);
    setValidationMsg(""); // clear blur validation while typing
  }

  function handleBlur() {
    // Small delay so a click on an option fires before we close
    setTimeout(() => {
      setIsOpen(false);
      setActiveIndex(-1);
      if (!inputValue.trim()) {
        setValidationMsg("Enter a city name to search.");
      }
    }, 150);
  }

  function handleFocus() {
    setValidationMsg("");
    if (results.length > 0 || status === "loading" || status === "error") {
      setIsOpen(true);
    }
  }

  function commitSelection(city: City) {
    setInputValue(`${city.name}, ${city.country}`);
    setSearchQuery(""); // stop searching: the user has chosen
    setIsOpen(false);
    setActiveIndex(-1);
    setValidationMsg("");
    onSelect({
      name: city.name,
      country: city.country,
      countryCode: city.countryCode,
      lat: city.coordinates.lat,
      lon: city.coordinates.lon,
    });
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!isOpen) return;

    switch (e.key) {
      case "ArrowDown": {
        e.preventDefault();
        setActiveIndex((i) => Math.min(i + 1, results.length - 1));
        break;
      }
      case "ArrowUp": {
        e.preventDefault();
        setActiveIndex((i) => Math.max(i - 1, 0));
        break;
      }
      case "Enter": {
        e.preventDefault();
        const target = results[activeIndex] ?? results[0];
        if (target) commitSelection(target);
        break;
      }
      case "Escape": {
        e.preventDefault();
        setIsOpen(false);
        setActiveIndex(-1);
        inputRef.current?.focus();
        break;
      }
    }
  }

  // Render

  const showList = isOpen && (results.length > 0 || status === "error");
  const activedescendant = activeIndex >= 0 ? optionId(activeIndex) : undefined;

  return (
    <div className="cs-root">
      {/* Input */}
      <div className="cs-input-wrap">
        <input
          ref={inputRef}
          className="input cs-input"
          type="search"
          autoComplete="off"
          spellCheck={false}
          placeholder="Search for a city…"
          value={inputValue}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listboxId}
          aria-activedescendant={activedescendant}
          aria-autocomplete="list"
          aria-label="City search"
          onChange={(e) => handleInput(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          onFocus={handleFocus}
        />

        {/* Loading spinner - visually inside the input */}
        {status === "loading" && (
          <span className="cs-spinner" aria-hidden="true" />
        )}
      </div>

      {/* Blur validation message */}
      {validationMsg && (
        <p className="cs-validation" role="alert">
          {validationMsg}
        </p>
      )}

      {/* Listbox */}
      {showList && (
        <ul
          ref={listRef}
          id={listboxId}
          className="cs-listbox"
          role="listbox"
          aria-label="City suggestions"
        >
          {/* Error state */}
          {status === "error" && error && (
            <li className="cs-listbox__status cs-listbox__error" role="alert">
              <span className="cs-error-message">{error.message}</span>
              <span className="cs-error-hint">{error.retryHint}</span>
              <button
                type="button"
                className="btn btn-ghost cs-retry-btn"
                onClick={() => {
                  retry();
                  inputRef.current?.focus();
                }}
              >
                Retry
              </button>
            </li>
          )}

          {/* Results */}
          {status !== "error" &&
            results.map((city, i) => (
              <li
                key={city.id}
                id={optionId(i)}
                className={`cs-option${i === activeIndex ? " cs-option--active" : ""}`}
                role="option"
                aria-selected={i === activeIndex}
                // mousedown fires before blur - keeps the input focused
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => commitSelection(city)}
              >
                <span className="cs-option__name">{city.name}</span>
                <span className="cs-option__meta">
                  {city.region && `${city.region}, `}
                  {city.country}
                </span>
              </li>
            ))}
        </ul>
      )}

      {/* No-results inline note (not inside listbox - no selectable options) */}
      {isOpen && status === "success" && results.length === 0 && (
        <p className="cs-no-results" role="status">
          No cities found. Try a different spelling or nearby city.
        </p>
      )}
    </div>
  );
}