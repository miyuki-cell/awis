import type { SignalType } from '../types/awis';

export interface TrajectoryPoint {
  day: number;
  value: number;
}

interface SignalTrajectoryChartProps {
  signal: SignalType;
  points: TrajectoryPoint[];
  selectedDay: number;
  onSelectDay: (day: number) => void;
  loading: boolean;
}

export function SignalTrajectoryChart({
  signal,
  points,
  selectedDay,
  onSelectDay,
  loading,
}: SignalTrajectoryChartProps) {
  const width = 540;
  const height = 165;
  const padLeft = 42;
  const padRight = 16;
  const padTop = 16;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxDay = 30;
  const values = points.map((p) => p.value);
  const rawMax = values.length > 0 ? Math.max(...values, 1.5) : 3.0;
  const yMax = Math.ceil(rawMax * 1.15 * 2) / 2;
  const yMin = 0;

  const xOf = (day: number) => padLeft + (day / maxDay) * plotW;
  const yOf = (val: number) => padTop + plotH - ((val - yMin) / (yMax - yMin || 1)) * plotH;

  const strokeColor = signal === 'VOC' ? '#171714' : '#1f4f7a';
  const sorted = [...points].sort((a, b) => a.day - b.day);
  const linePath = sorted
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${xOf(pt.day).toFixed(1)} ${yOf(pt.value).toFixed(1)}`)
    .join(' ');

  const yTicks = [0, yMax * 0.25, yMax * 0.5, yMax * 0.75, yMax];
  const xTicks = [0, 3, 6, 9, 12, 15, 18, 21, 24, 27, 30];

  const day3X = xOf(3);
  const selectedX = xOf(selectedDay);
  const selectedPoint = sorted.find((p) => p.day === selectedDay) ?? null;

  return (
    <div className="chart-wrap">
      <div className="chart-header">
        <span>
          <strong style={{ color: '#141411' }}>{signal}</strong> Longitudinal Trajectory (Days 0–30,
          normalized to Day 0)
        </span>
        <span className="mono" style={{ fontSize: 10.5, color: '#707068' }}>
          {loading ? 'Loading series…' : `${sorted.length} points`}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label={`${signal} trajectory from Day 0 to Day 30`}
      >
        {/* Day 3 model highlight band */}
        <rect
          x={day3X - 7}
          y={padTop}
          width={14}
          height={plotH}
          fill="#fff8d1"
          stroke="#e5ca45"
          strokeWidth={0.75}
        />

        {/* Horizontal gridlines */}
        {yTicks.map((tick) => {
          const y = yOf(tick);
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke={tick === 1 ? '#cbcBC4' : '#ecece6'}
                strokeDasharray={tick === 1 ? '3 3' : undefined}
                strokeWidth={1}
              />
              <text
                x={padLeft - 6}
                y={y + 3}
                textAnchor="end"
                fontSize={9.5}
                fontFamily="IBM Plex Mono, monospace"
                fill="#707068"
              >
                {tick.toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* Axes */}
        <line
          x1={padLeft}
          x2={padLeft}
          y1={padTop}
          y2={padTop + plotH}
          stroke="#b8b8b0"
          strokeWidth={1}
        />
        <line
          x1={padLeft}
          x2={width - padRight}
          y1={padTop + plotH}
          y2={padTop + plotH}
          stroke="#b8b8b0"
          strokeWidth={1}
        />

        {/* Active day vertical cursor */}
        <line
          x1={selectedX}
          x2={selectedX}
          y1={padTop}
          y2={padTop + plotH}
          stroke={selectedDay === 3 ? '#d4a600' : '#171714'}
          strokeWidth={1}
          strokeDasharray="2 2"
        />

        {/* Trajectory line */}
        {sorted.length > 1 && (
          <path d={linePath} fill="none" stroke={strokeColor} strokeWidth={2} />
        )}

        {/* Day points */}
        {sorted.map((pt) => {
          const isSelected = pt.day === selectedDay;
          const isDay3 = pt.day === 3;
          return (
            <g
              key={pt.day}
              style={{ cursor: 'pointer' }}
              onClick={() => onSelectDay(pt.day)}
            >
              <circle cx={xOf(pt.day)} cy={yOf(pt.value)} r={10} fill="transparent" />
              <rect
                x={xOf(pt.day) - (isSelected ? 4.5 : 3)}
                y={yOf(pt.value) - (isSelected ? 4.5 : 3)}
                width={isSelected ? 9 : 6}
                height={isSelected ? 9 : 6}
                fill={isSelected ? '#f2c200' : isDay3 ? '#fff8d1' : '#ffffff'}
                stroke={isSelected ? '#171714' : strokeColor}
                strokeWidth={isSelected ? 1.75 : 1.5}
              />
            </g>
          );
        })}

        {/* Day 3 annotation */}
        <text
          x={day3X}
          y={padTop - 4}
          textAnchor="middle"
          fontSize={8.5}
          fontFamily="IBM Plex Mono, monospace"
          fontWeight={600}
          fill="#7a6000"
        >
          D3 ML
        </text>

        {/* X ticks */}
        {xTicks.map((d) => (
          <text
            key={d}
            x={xOf(d)}
            y={height - 8}
            textAnchor="middle"
            fontSize={9.5}
            fontFamily="IBM Plex Mono, monospace"
            fontWeight={d === selectedDay ? 700 : 400}
            fill={d === selectedDay ? '#141411' : '#707068'}
          >
            {d}
          </text>
        ))}

        {/* Value callout near selected point */}
        {selectedPoint && (
          <text
            x={Math.min(width - padRight - 4, Math.max(padLeft + 4, selectedX))}
            y={Math.max(padTop + 10, yOf(selectedPoint.value) - 10)}
            textAnchor={selectedX > width - 90 ? 'end' : selectedX < padLeft + 40 ? 'start' : 'middle'}
            fontSize={9.5}
            fontFamily="IBM Plex Mono, monospace"
            fontWeight={600}
            fill="#141411"
          >
            {selectedPoint.value.toFixed(3)}
          </text>
        )}
      </svg>
    </div>
  );
}
