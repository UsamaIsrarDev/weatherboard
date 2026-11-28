// src/api/index.ts - single import point for all API calls
export { searchCities } from './searchCities';
export type { SearchCitiesResult, SearchOptions } from './searchCities';

export { getWeather } from './getWeather';
export type { GetWeatherResult } from './getWeather';

export { fetchOpenMeteo } from './openMeteo';
export type { OpenMeteoResult } from './openMeteo';

export { groupSlotsToDays } from './forecastUtils';
