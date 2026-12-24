import { useState, type MouseEvent } from 'react';
import type { CardIndexEntry } from '../core/types.ts';
import { ManaPips } from './ManaPips.tsx';

interface CardChipProps {
  name: string;
  cardIndex: Record<string, CardIndexEntry>;
}

export function CardChip({ name, cardIndex }: CardChipProps) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const entry = cardIndex[name] ?? cardIndex[name.split(' // ')[0]];

  const handleMove = (e: MouseEvent<HTMLSpanElement>) => {
    const pad = 16;
    const width = 288;
    const height = entry?.imageUri ? 440 : 210;
    const x = Math.min(window.innerWidth - width - pad, e.clientX + pad);
    const y = Math.min(window.innerHeight - height - pad, Math.max(pad, e.clientY - 24));
    setPos({ x: Math.max(pad, x), y });
  };

  return (
    <span
      className="card-chip-wrapper"
      onMouseEnter={handleMove}
      onMouseMove={handleMove}
      onMouseLeave={() => setPos(null)}
    >
      <span className="card-chip" tabIndex={entry ? 0 : -1}>
        <span>{name}</span>
        {entry?.manaCost && <ManaPips manaCost={entry.manaCost.split(' // ')[0]} />}
      </span>
      {pos && entry && (
        <div
          className="card-popover"
          style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
          role="tooltip"
        >
          <div className="card-popover-header">
            <span className="card-popover-name">{name}</span>
            <ManaPips manaCost={entry.manaCost.split(' // ')[0]} />
          </div>
          <div className="card-popover-type">{entry.typeLine}</div>
          <div className="card-popover-oracle">{entry.oracleText}</div>
          {entry.imageUri && (
            <img
              className="card-popover-img"
              src={entry.imageUri}
              alt={name}
              loading="lazy"
            />
          )}
        </div>
      )}
    </span>
  );
}
