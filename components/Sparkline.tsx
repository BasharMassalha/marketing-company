type Props = {
  values: number[];
  width?: number;
  height?: number;
  stroke?: string;
  fill?: string;
  className?: string;
};

export function Sparkline({
  values,
  width = 120,
  height = 36,
  stroke = "currentColor",
  fill = "transparent",
  className,
}: Props) {
  const nums = values.filter((v) => Number.isFinite(v));
  if (nums.length < 2) {
    return <svg width={width} height={height} className={className} aria-hidden />;
  }

  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const range = max - min || 1;
  const pad = 2;
  const innerH = height - pad * 2;
  const step = (width - pad * 2) / (nums.length - 1);

  const points = nums.map((v, i) => {
    const x = pad + i * step;
    const y = pad + innerH - ((v - min) / range) * innerH;
    return `${x},${y}`;
  });

  const line = points.join(" ");
  const area = `${pad},${height - pad} ${line} ${pad + (nums.length - 1) * step},${height - pad}`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={className}
      aria-hidden
    >
      {fill !== "transparent" ? (
        <polygon points={area} fill={fill} opacity={0.35} />
      ) : null}
      <polyline
        points={line}
        fill="none"
        stroke={stroke}
        strokeWidth={1.75}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
