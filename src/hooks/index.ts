// src/hooks/index.ts
export { useCitySearch } from './useCitySearch';
export type { CitySearchState, SearchStatus } from './useCitySearch';

export { useWeather } from './useWeather';
export type { WeatherState, WeatherStatus, WeatherData, CityCoords } from './useWeather';

export { useFavourites, MAX_FAVOURITES } from './useFavourites';
export type { Favourite, AddResult, AddFavouriteInput, UseFavouritesReturn } from './useFavourites';

export { useOnlineStatus } from './useOnlineStatus';
export { useLastCity, parseAndValidateLastCity } from './useLastCity';

export { useReminder } from './useReminder';
export type { ReminderSupport, ReminderPermission, UseReminderReturn } from './useReminder';
