export const fmtUnits = (v: bigint | string | number | undefined | null, decimals = 18, maxFrac = 4): string => {
  if (v === undefined || v === null) return "—";
  const n = BigInt(v);
  const base = 10n ** BigInt(decimals);
  const whole = n / base;
  const frac = n % base;
  if (frac === 0n) return whole.toString();
  const fracStr = frac.toString().padStart(decimals, "0").slice(0, maxFrac).replace(/0+$/, "");
  return fracStr ? `${whole}.${fracStr}` : whole.toString();
};

export const fmtEther = (v: bigint | string | number | undefined | null, maxFrac = 4) => `${fmtUnits(v, 18, maxFrac)} tBNB`;
export const fmtUsd = (v: bigint | string | number | undefined | null, maxFrac = 4) => `${fmtUnits(v, 18, maxFrac)} test USD`;
export const shortAddr = (a?: string | null, n = 4) => (a ? `${a.slice(0, 2 + n)}…${a.slice(-n)}` : "—");
export const fmtTime = (ts?: number | string | null) => (ts ? new Date(Number(ts) * 1000).toUTCString() : "—");
export const timeLeft = (ts?: number | null) => {
  if (!ts) return "—";
  const d = ts - Math.floor(Date.now() / 1000);
  if (d <= 0) return "closed";
  const h = Math.floor(d / 3600);
  const m = Math.floor((d % 3600) / 60);
  const s = d % 60;
  return h > 0 ? `${h}h ${m}m` : m > 0 ? `${m}m ${s}s` : `${s}s`;
};
