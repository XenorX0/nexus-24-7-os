export function calculateBreakEven({ priceUsd, fixedCostUsd, feePercent }) {
  const p = Math.max(0, Number(priceUsd) || 0);
  const f = Math.max(0, Number(fixedCostUsd) || 0);
  const fee = Math.min(99, Math.max(0, Number(feePercent) || 0));
  const netPerUnit = p * (1 - fee / 100);
  const unitsToBreakEven = netPerUnit > 0 ? Math.ceil(f / netPerUnit) : 0;
  const netAt100 = netPerUnit * 100 - f;
  const marginPct = p > 0 ? Number(((netPerUnit / p) * 100).toFixed(1)) : 0;
  return { netPerUnit, unitsToBreakEven, netAt100, marginPct };
}

export function computeVaultAnalytics(ledger) {
  const rows = Array.isArray(ledger) ? ledger : [];
  let balance = 0;
  let totalInflow = 0;
  let totalReinvest = 0;
  let totalWithdrawn = 0;
  for (const row of rows) {
    const amt = Math.max(0, Number(row.amount) || 0);
    if (row.type === 'inflow') {
      balance += amt;
      totalInflow += amt;
    } else if (row.type === 'reinvest') {
      balance = Math.max(0, balance - amt);
      totalReinvest += amt;
    } else if (row.type === 'withdraw') {
      balance = Math.max(0, balance - amt);
      totalWithdrawn += amt;
    }
  }
  return {
    balance: Number(balance.toFixed(2)),
    totalInflow: Number(totalInflow.toFixed(2)),
    totalReinvest: Number(totalReinvest.toFixed(2)),
    totalWithdrawn: Number(totalWithdrawn.toFixed(2)),
    netProfit: Number((totalInflow - totalReinvest).toFixed(2)),
    txCount: rows.length
  };
}
