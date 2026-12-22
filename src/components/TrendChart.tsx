interface TrendPoint {
  value: number;
  label: string;
}

interface TrendChartProps {
  title: string;
  points: TrendPoint[];
  referenceValue: number;
  referenceLabel: string;
  unit: string;
  lineColor?: string;
}

export function TrendChart({
  title,
  points,
  referenceValue,
  referenceLabel,
  unit,
  lineColor = '#006A61',
}: TrendChartProps) {
  const safePoints = points.length >= 2 ? points : [...points, ...points];
  const values = [...safePoints.map((p) => p.value), referenceValue];
  const minVal = Math.min(...values) - 8;
  const maxVal = Math.max(...values) + 8;
  const range = Math.max(maxVal - minVal, 10);

  const width = 300;
  const height = 64;
  const padX = 12;
  const padY = 10;

  const coords = safePoints.map((point, index) => {
    const x = padX + (index / Math.max(safePoints.length - 1, 1)) * (width - padX * 2);
    const y = padY + ((maxVal - point.value) / range) * (height - padY * 2);
    return { x, y, ...point };
  });

  const refY = padY + ((maxVal - referenceValue) / range) * (height - padY * 2);
  const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');

  return (
    <div className="bg-surface-container-low rounded-md p-gutter-md">
      <div className="flex items-center justify-between gap-2 mb-2">
        <p className="font-label text-label-sm text-on-surface-variant">{title}</p>
        <p className="font-mono text-label-sm text-outline tabular-nums">{referenceLabel}</p>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-16 overflow-visible"
        role="img"
        aria-label={`${title} showing ${safePoints.length} readings`}
      >
        <line
          x1="0"
          y1={refY}
          x2={width}
          y2={refY}
          stroke="#C2C7D1"
          strokeDasharray="4 4"
          strokeWidth="1"
        />
        <polyline
          fill="none"
          stroke={lineColor}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polylinePoints}
        />
        {coords.map((c, idx) => {
          const isLast = idx === coords.length - 1;
          const fill = idx < 2 ? '#00355F' : lineColor;
          return (
            <circle
              key={`${c.label}-${idx}`}
              cx={c.x}
              cy={c.y}
              r={isLast ? 5 : 4}
              fill={fill}
              stroke={isLast ? '#FFFFFF' : 'none'}
              strokeWidth={isLast ? 2 : 0}
            >
              <title>{`${c.label}: ${c.value} ${unit}`}</title>
            </circle>
          );
        })}
      </svg>
    </div>
  );
}
