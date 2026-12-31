export function Palette({ colors }: { colors: { hex: string }[] }) {
  return (
    <div className="palette" role="img" aria-label={colors.map((c) => c.hex).join(", ")}>
      {colors.map((c, i) => (
        <span key={i} style={{ background: c.hex }} title={c.hex} />
      ))}
    </div>
  );
}
