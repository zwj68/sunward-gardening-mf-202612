/**
 * 3-Season x 12-Day Calendar, deterministic weather forecast, and seasonal palette rules.
 */

export const DAYS_PER_SEASON = 12;

export const SEASONS = [
  { id: 'spring', label: 'SPRING', themeClass: 'theme-spring', festivalDays: [6, 12] },
  { id: 'summer', label: 'SUMMER', themeClass: 'theme-summer', festivalDays: [6, 12] },
  { id: 'autumn', label: 'AUTUMN', themeClass: 'theme-autumn', festivalDays: [6, 12] },
];

export const WEATHER_DEFS = {
  sun: { id: 'sun', label: 'CLEAR SUN', short: 'SUN', evapDelta: 12, rainGain: 0 },
  rain: { id: 'rain', label: 'GENTLE RAIN', short: 'RAIN', evapDelta: 0, rainGain: 48 },
  mist: { id: 'mist', label: 'MORNING MIST', short: 'MIST', evapDelta: 6, rainGain: 14 },
  heat: { id: 'heat', label: 'SUNBURST', short: 'HEAT', evapDelta: 22, rainGain: 0 },
};

const SEASON_WEATHER_PATTERNS = {
  spring: ['sun', 'mist', 'rain', 'sun', 'sun', 'rain', 'mist', 'sun', 'sun', 'rain', 'mist', 'sun'],
  summer: ['sun', 'heat', 'sun', 'rain', 'heat', 'sun', 'sun', 'heat', 'rain', 'sun', 'heat', 'sun'],
  autumn: ['mist', 'sun', 'rain', 'sun', 'mist', 'sun', 'rain', 'sun', 'sun', 'mist', 'rain', 'sun'],
};

export function createSeasonCalendar() {
  return {
    seasonIndex: 0,
    day: 1,
    totalDaysPlayed: 1,
    year: 1,
  };
}

export function getSeasonInfo(calendar) {
  return SEASONS[calendar.seasonIndex % SEASONS.length];
}

export function getWeatherForDay(seasonId, dayNumber) {
  const pattern = SEASON_WEATHER_PATTERNS[seasonId] ?? SEASON_WEATHER_PATTERNS.spring;
  const idx = ((dayNumber - 1) % DAYS_PER_SEASON + DAYS_PER_SEASON) % DAYS_PER_SEASON;
  return WEATHER_DEFS[pattern[idx]];
}

export function getUpcomingWeather(calendar) {
  const season = getSeasonInfo(calendar);
  if (calendar.day < DAYS_PER_SEASON) {
    return getWeatherForDay(season.id, calendar.day + 1);
  }
  const nextSeason = SEASONS[(calendar.seasonIndex + 1) % SEASONS.length];
  return getWeatherForDay(nextSeason.id, 1);
}

export function buildSeasonForecastStrip(calendar) {
  const season = getSeasonInfo(calendar);
  const items = [];
  for (let d = 1; d <= DAYS_PER_SEASON; d += 1) {
    items.push({
      day: d,
      weather: getWeatherForDay(season.id, d),
      isPast: d < calendar.day,
      isCurrent: d === calendar.day,
      isFestival: season.festivalDays.includes(d),
    });
  }
  return items;
}

export function advanceCalendarDay(calendar) {
  calendar.totalDaysPlayed += 1;
  if (calendar.day < DAYS_PER_SEASON) {
    calendar.day += 1;
  } else {
    calendar.day = 1;
    calendar.seasonIndex += 1;
    if (calendar.seasonIndex >= SEASONS.length) {
      calendar.seasonIndex = 0;
      calendar.year += 1;
    }
  }
  return getSeasonInfo(calendar);
}
