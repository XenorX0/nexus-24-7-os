export function calculateBreakEven({ priceUsd, fixedCostUsd, feePercent }) {
  const p = Math.max(0, Number(priceUsd) || 0);
  const f = Math.max(0, Number(fixedCostUsd) || 0);
  const fee = Math.min(99, Math.max(0, Number(feePercent) || 0));
  const netPerUnit = p * (1 - fee / 100);
  const unitsToBreakEven = netPerUnit > 0 ? Math.ceil(f / netPerUnit) : 0;
  const netAt100 = netPerUnit * 100 - f;
  return { netPerUnit, unitsToBreakEven, netAt100 };
}
