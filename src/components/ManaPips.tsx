export function ManaPips({ manaCost }: { manaCost: string }) {
  if (!manaCost) return null;
  const tokens = manaCost.match(/\{[^}]+\}/g) ?? [];
  if (tokens.length === 0) return null;

  return (
    <span className="mana-pips" aria-label={`Mana cost ${manaCost}`}>
      {tokens.map((raw, idx) => {
        const sym = raw.slice(1, -1).toUpperCase();
        const colorClass = ['W', 'U', 'B', 'R', 'G', 'C'].includes(sym) ? `mana-pip-${sym}` : '';
        return (
          <span key={`${sym}-${idx}`} className={`mana-pip ${colorClass}`}>
            {sym}
          </span>
        );
      })}
    </span>
  );
}

export function ColorIdentityPips({ colors }: { colors: string[] }) {
  const list = colors.length > 0 ? colors : ['C'];
  return (
    <span className="mana-pips" aria-label={`Color identity ${list.join('')}`}>
      {list.map((c) => (
        <span key={c} className={`mana-pip mana-pip-${c}`}>
          {c}
        </span>
      ))}
    </span>
  );
}
