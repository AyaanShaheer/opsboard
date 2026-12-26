import { useId, useMemo, useState } from 'react';
import type { StatusCount, TrendPoint } from '../types';
import { STATUS_COLUMNS } from '../lib/constants';
import { formatShortDate, parseDateOnly } from '../lib/format';

interface ChartPoint {
  x: number;
  y: number;
}

const CHART_WIDTH = 740;
const CHART_HEIGHT = 256;
const PADDING = { top: 18, right: 20, bottom: 34, left: 36 };

function smoothPath(points: ChartPoint[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let path = `M ${points[0].x} ${points[0].y}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const p0 = points[index - 1] ?? points[index];
    const p1 = points[index];
    const p2 = points[index + 1];
    const p3 = points[index + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    path += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return path;
}

function weekdayShort(date: string): string {
  return new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(parseDateOnly(date));
}

function weekdayLong(date: string): string {
  return new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'short', day: 'numeric' }).format(
    parseDateOnly(date),
  );
}

export function TrendChart({ data }: { data: TrendPoint[] }) {
  const rawId = useId();
  const gradientId = `trend-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const lastIndex = data.length - 1;
  const activeIndex = Math.min(Math.max(hoveredIndex ?? lastIndex, 0), Math.max(lastIndex, 0));
  const active = data[activeIndex];

  const model = useMemo(() => {
    const plotWidth = CHART_WIDTH - PADDING.left - PADDING.right;
    const plotHeight = CHART_HEIGHT - PADDING.top - PADDING.bottom;
    const rawMax = Math.max(4, ...data.flatMap((point) => [point.created, point.completed]));
    const niceMax = Math.ceil(rawMax / 4) * 4;
    const step = data.length > 1 ? plotWidth / (data.length - 1) : 0;

    const createdPoints = data.map((point, index) => ({
      x: PADDING.left + index * step,
      y: PADDING.top + plotHeight - (point.created / niceMax) * plotHeight,
    }));
    const completedPoints = data.map((point, index) => ({
      x: PADDING.left + index * step,
      y: PADDING.top + plotHeight - (point.completed / niceMax) * plotHeight,
    }));

    const createdLine = smoothPath(createdPoints);
    const completedLine = smoothPath(completedPoints);
    const baseline = PADDING.top + plotHeight;
    const createdArea = createdPoints.length
      ? `${createdLine} L ${createdPoints[createdPoints.length - 1].x} ${baseline} L ${createdPoints[0].x} ${baseline} Z`
      : '';

    const previousPoints = (index: number, points: ChartPoint[]) => {
      if (index <= 0) return points[0] ?? { x: PADDING.left, y: baseline };
      return points[index - 1];
    };

    return {
      plotWidth,
      plotHeight,
      niceMax,
      baseline,
      step,
      createdPoints,
      completedPoints,
      createdLine,
      completedLine,
      createdArea,
      previousPoints,
      ticks: [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
        value: Math.round(niceMax * ratio),
        y: PADDING.top + plotHeight - ratio * plotHeight,
      })),
    };
  }, [data]);

  if (data.length === 0) {
    return <div className="chart-empty">No delivery history yet.</div>;
  }

  const activeX = model.createdPoints[activeIndex]?.x ?? PADDING.left;
  const activeCreated = model.createdPoints[activeIndex];
  const activeCompleted = model.completedPoints[activeIndex];

  return (
    <div className="trend-chart">
      <div className="chart-topline">
        <div className="chart-legend" aria-hidden="true">
          <span className="chart-legend-item">
            <span className="chart-swatch chart-swatch-created" />
            Created
          </span>
          <span className="chart-legend-item">
            <span className="chart-swatch chart-swatch-completed" />
            Completed
          </span>
        </div>
        {active ? (
          <div className="chart-focus" aria-live="polite">
            <strong>{hoveredIndex === null ? 'Today' : weekdayLong(active.date)}</strong>
            <span>
              <span className="chart-swatch chart-swatch-created" />
              {active.created} created
            </span>
            <span>
              <span className="chart-swatch chart-swatch-completed" />
              {active.completed} completed
            </span>
          </div>
        ) : null}
      </div>

      <div className="trend-canvas">
        <svg
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          role="img"
          aria-label={`Tasks created and completed over the last ${data.length} days`}
          onMouseLeave={() => setHoveredIndex(null)}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.26" />
              <stop offset="100%" stopColor="#b8f24a" stopOpacity="0" />
            </linearGradient>
          </defs>

          {model.ticks.map((tick) => (
            <g key={tick.value}>
              <line
                x1={PADDING.left}
                x2={CHART_WIDTH - PADDING.right}
                y1={tick.y}
                y2={tick.y}
                className="chart-grid-line"
              />
              <text x={PADDING.left - 10} y={tick.y + 4} textAnchor="end" className="chart-axis-label">
                {tick.value}
              </text>
            </g>
          ))}

          {data.map((point, index) => {
            const x = model.createdPoints[index]?.x ?? PADDING.left;
            return (
              <text
                key={point.date}
                x={x}
                y={CHART_HEIGHT - 9}
                textAnchor="middle"
                className={`chart-axis-label chart-x-label ${index === activeIndex ? 'is-active' : ''}`}
              >
                {weekdayShort(point.date)}
              </text>
            );
          })}

          <path d={model.createdArea} fill={`url(#${gradientId})`} />
          <path d={model.createdLine} className="chart-line chart-line-created" />
          <path d={model.completedLine} className="chart-line chart-line-completed" />

          <line
            x1={activeX}
            x2={activeX}
            y1={PADDING.top}
            y2={model.baseline}
            className="chart-focus-line"
          />

          {activeCompleted ? (
            <circle cx={activeCompleted.x} cy={activeCompleted.y} r={4.5} className="chart-dot-completed" />
          ) : null}
          {activeCreated ? (
            <circle cx={activeCreated.x} cy={activeCreated.y} r={5} className="chart-dot-created" />
          ) : null}

          {data.map((point, index) => {
            const x = model.createdPoints[index]?.x ?? PADDING.left;
            const left =
              index === 0
                ? PADDING.left
                : ((model.createdPoints[index - 1]?.x ?? PADDING.left) + x) / 2;
            const right =
              index === data.length - 1
                ? CHART_WIDTH - PADDING.right
                : (x + (model.createdPoints[index + 1]?.x ?? x)) / 2;
            return (
              <rect
                key={point.date}
                x={left}
                y={PADDING.top}
                width={Math.max(0, right - left)}
                height={model.plotHeight + 12}
                fill="transparent"
                onMouseEnter={() => setHoveredIndex(index)}
              >
                <title>{`${weekdayLong(point.date)}: ${point.created} created, ${point.completed} completed`}</title>
              </rect>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

export function DonutChart({
  segments,
  centerValue,
  centerLabel,
  size = 188,
}: {
  segments: DonutSegment[];
  centerValue: string;
  centerLabel: string;
  size?: number;
}) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const radius = 68;
  const strokeWidth = 15;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <div className="donut-chart" style={{ width: size, height: size }}>
      <svg viewBox="0 0 180 180" role="img" aria-label={segments.map((segment) => `${segment.label}: ${segment.value}`).join(', ')}>
        <circle cx="90" cy="90" r={radius} fill="none" stroke="rgba(148, 163, 184, 0.1)" strokeWidth={strokeWidth} />
        <g transform="rotate(-90 90 90)">
          {total > 0
            ? segments.map((segment) => {
                if (segment.value <= 0) return null;
                const fraction = segment.value / total;
                const length = fraction * circumference;
                const gap = length > 6 ? 3 : 0;
                const dash = Math.max(length - gap, 0.5);
                const offset = -cumulative * circumference;
                cumulative += fraction;
                return (
                  <circle
                    key={segment.label}
                    cx="90"
                    cy="90"
                    r={radius}
                    fill="none"
                    stroke={segment.color}
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${dash} ${circumference - dash}`}
                    strokeDashoffset={offset}
                    strokeLinecap="butt"
                  />
                );
              })
            : null}
        </g>
      </svg>
      <div className="donut-center">
        <strong>{centerValue}</strong>
        <span>{centerLabel}</span>
      </div>
    </div>
  );
}

export function StatusDonut({
  statusCounts,
  completionRate,
}: {
  statusCounts: StatusCount[];
  completionRate: number;
}) {
  const total = statusCounts.reduce((sum, entry) => sum + entry.count, 0);
  const segments = STATUS_COLUMNS.map((status) => ({
    label: status.label,
    value: statusCounts.find((entry) => entry.status === status.id)?.count ?? 0,
    color: status.color,
  }));

  return (
    <div className="status-donut">
      <DonutChart
        segments={segments}
        centerValue={`${completionRate}%`}
        centerLabel="complete"
        size={184}
      />
      <ul className="donut-legend">
        {segments.map((segment) => {
          const percent = total > 0 ? Math.round((segment.value / total) * 100) : 0;
          return (
            <li key={segment.label}>
              <span className="donut-legend-dot" style={{ backgroundColor: segment.color }} aria-hidden="true" />
              <span className="donut-legend-label">{segment.label}</span>
              <span className="donut-legend-count">{segment.value}</span>
              <span className="donut-legend-percent">{percent}%</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// Re-exported for activity and tooltip formatting without pulling format helpers into every chart.
export function shortDateLabel(date: string): string {
  return formatShortDate(date);
}
