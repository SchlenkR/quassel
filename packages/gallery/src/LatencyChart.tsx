export function LatencyChart({ text }: { text: string }) {
  const values = text.trim().split("\n").map((row) => {
    const [version, ms] = row.split(",");
    return { version, ms: Number(ms) };
  });
  const [before, after] = values;
  if (!after || !before.ms || !Number.isFinite(after.ms)) return null;
  return (
    <figure className="showcase-chart">
      <figcaption>
        Median search time
        <span>{Math.round(100 * (after.ms / before.ms - 1))}%</span>
      </figcaption>
      {values.map(({ version, ms }) => (
        <div className="showcase-measure" key={version}>
          <span>v{version}</span>
          <div><div style={{ width: (100 * ms / before.ms) + "%" }} /></div>
          <strong>{ms} ms</strong>
        </div>
      ))}
    </figure>
  );
}
