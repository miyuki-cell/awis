import { formatPercent } from '../lib/metadata';
import type { ProbabilityMap } from '../types/awis';

interface ProbabilityBarsProps {
  probability: ProbabilityMap;
}

export function ProbabilityBars({ probability }: ProbabilityBarsProps) {
  const controlPct = Math.max(0, Math.min(100, probability.control * 100));
  const infectedPct = Math.max(0, Math.min(100, probability.infected * 100));

  return (
    <div className="prob-block" aria-label="Model output probabilities">
      <div className="prob-row">
        <span className="prob-label" style={{ color: '#145c5a' }}>
          Control
        </span>
        <div className="prob-track" role="progressbar" aria-valuenow={Math.round(controlPct)} aria-valuemin={0} aria-valuemax={100}>
          <div className="prob-fill control" style={{ width: `${controlPct}%` }} />
        </div>
        <span className="prob-value">{formatPercent(probability.control)}</span>
      </div>
      <div className="prob-row">
        <span className="prob-label" style={{ color: '#a42c28' }}>
          Infected
        </span>
        <div className="prob-track" role="progressbar" aria-valuenow={Math.round(infectedPct)} aria-valuemin={0} aria-valuemax={100}>
          <div className="prob-fill infected" style={{ width: `${infectedPct}%` }} />
        </div>
        <span className="prob-value">{formatPercent(probability.infected)}</span>
      </div>
    </div>
  );
}
