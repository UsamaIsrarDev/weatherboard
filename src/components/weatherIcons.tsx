/**
 * weatherIcons.tsx
 *
 * Maps the internal WeatherCondition enum to inline SVG icons.
 * No remote images are loaded — works offline.
 *
 * Each exported component accepts { size?: number } and renders a
 * self-contained SVG that scales to `size`px (default 48).
 */
import type { WeatherCondition } from '../types';

// ─── Individual SVG icons ──────────────────────────────────────────────────

interface IconProps { size?: number; className?: string }

// Sun
export function IconSun({ size = 48, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none"
      aria-hidden="true" className={className}
      xmlns="http://www.w3.org/2000/svg">
      <circle cx="24" cy="24" r="9" fill="#FBBF24" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
        <line key={deg}
          x1="24" y1="8" x2="24" y2="4"
          stroke="#FBBF24" strokeWidth="2.5" strokeLinecap="round"
          transform={`rotate(${deg} 24 24)`} />
      ))}
    </svg>
  );
}

// Moon (crescent)
export function IconMoon({ size = 48, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none"
      aria-hidden="true" className={className}
      xmlns="http://www.w3.org/2000/svg">
      <path
        d="M28 10a14 14 0 1 0 0 28 10 10 0 1 1 0-28z"
        fill="#94A3B8" />
    </svg>
  );
}

// Sun + cloud
export function IconPartlyCloudy({ size = 48, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none"
      aria-hidden="true" className={className}
      xmlns="http://www.w3.org/2000/svg">
      <circle cx="18" cy="20" r="8" fill="#FBBF24" />
      <rect x="10" y="27" width="28" height="12" rx="6" fill="#CBD5E1" />
      <ellipse cx="22" cy="27" rx="8" ry="6" fill="#E2E8F0" />
    </svg>
  );
}

// Cloud only
export function IconCloudy({ size = 48, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none"
      aria-hidden="true" className={className}
      xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="20" cy="22" rx="10" ry="8" fill="#CBD5E1" />
      <rect x="8" y="26" width="32" height="13" rx="6.5" fill="#94A3B8" />
    </svg>
  );
}

// Rain
export function IconRain({ size = 48, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none"
      aria-hidden="true" className={className}
      xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="20" cy="18" rx="10" ry="8" fill="#CBD5E1" />
      <rect x="8" y="22" width="32" height="10" rx="5" fill="#94A3B8" />
      {/* rain drops */}
      {[14, 20, 26, 32].map((x, i) => (
        <line key={x}
          x1={x} y1="35" x2={x - 2} y2="43"
          stroke="#60A5FA" strokeWidth="2.5" strokeLinecap="round"
          style={{ opacity: 0.7 + i * 0.08 }} />
      ))}
    </svg>
  );
}

// Drizzle
export function IconDrizzle({ size = 48, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none"
      aria-hidden="true" className={className}
      xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="20" cy="18" rx="10" ry="8" fill="#CBD5E1" />
      <rect x="8" y="22" width="32" height="10" rx="5" fill="#94A3B8" />
      {[12, 18, 24, 30, 36].map((x) => (
        <circle key={x} cx={x} cy="39" r="1.5" fill="#93C5FD" />
      ))}
    </svg>
  );
}

// Thunderstorm
export function IconThunderstorm({ size = 48, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none"
      aria-hidden="true" className={className}
      xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="20" cy="16" rx="11" ry="8" fill="#64748B" />
      <rect x="6" y="20" width="36" height="11" rx="5.5" fill="#475569" />
      {/* lightning bolt */}
      <path d="M26 30 L20 38 L24 38 L18 46 L30 36 L25 36 Z"
        fill="#FCD34D" />
    </svg>
  );
}

// Snow
export function IconSnow({ size = 48, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none"
      aria-hidden="true" className={className}
      xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="20" cy="18" rx="10" ry="8" fill="#CBD5E1" />
      <rect x="8" y="22" width="32" height="10" rx="5" fill="#94A3B8" />
      {/* snowflakes */}
      {[14, 24, 34].map((x) => (
        <g key={x}>
          <line x1={x} y1="34" x2={x} y2="44" stroke="#BAE6FD" strokeWidth="2" strokeLinecap="round" />
          <line x1={x - 4} y1="37" x2={x + 4} y2="41" stroke="#BAE6FD" strokeWidth="2" strokeLinecap="round" />
          <line x1={x + 4} y1="37" x2={x - 4} y2="41" stroke="#BAE6FD" strokeWidth="2" strokeLinecap="round" />
        </g>
      ))}
    </svg>
  );
}

// Mist / Fog
export function IconMist({ size = 48, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none"
      aria-hidden="true" className={className}
      xmlns="http://www.w3.org/2000/svg">
      {[16, 24, 32].map((y) => (
        <rect key={y} x="8" y={y} width="32" height="4" rx="2" fill="#CBD5E1" opacity="0.8" />
      ))}
    </svg>
  );
}

// ─── Condition → component lookup ─────────────────────────────────────────────

export interface WeatherIconProps {
  condition: WeatherCondition;
  isDay?: boolean;
  size?: number;
  className?: string;
}

export function WeatherIcon({ condition, isDay = true, size = 48, className }: WeatherIconProps) {
  switch (condition) {
    case 'clear':
      return isDay ? <IconSun size={size} className={className} /> : <IconMoon size={size} className={className} />;
    case 'clouds':
      return isDay ? <IconPartlyCloudy size={size} className={className} /> : <IconCloudy size={size} className={className} />;
    case 'rain':
      return <IconRain size={size} className={className} />;
    case 'drizzle':
      return <IconDrizzle size={size} className={className} />;
    case 'thunderstorm':
      return <IconThunderstorm size={size} className={className} />;
    case 'snow':
      return <IconSnow size={size} className={className} />;
    case 'mist':
      return <IconMist size={size} className={className} />;
    default:
      return <IconCloudy size={size} className={className} />;
  }
}

/** Screen-reader label for a condition */
export function conditionLabel(condition: WeatherCondition, isDay = true): string {
  const labels: Record<WeatherCondition, string> = {
    clear: isDay ? 'Clear sky' : 'Clear night',
    clouds: 'Cloudy',
    rain: 'Rain',
    drizzle: 'Drizzle',
    thunderstorm: 'Thunderstorm',
    snow: 'Snow',
    mist: 'Mist or fog',
    unknown: 'Unknown conditions',
  };
  return labels[condition];
}
