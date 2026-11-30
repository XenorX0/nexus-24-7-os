import { state, persistAccountData } from '../core/state.js';
import { computeVaultAnalytics } from '../tools/math-engine.js';
import { $, esc, fmtUsd, nowTime, downloadFile, showToast } from '../core/utils.js';

export function renderVault() {
  const stats = computeVaultAnalytics(state.vaultLedger);
  let runningBal = 0;
  const pts = state.vaultLedger.map((tx, i) => {
    const a = Number(tx.amount) || 0;
    runningBal = tx.type === 'inflow' ? runningBal + a : Math.max(0, runningBal - a);
    return { label: `#${i + 1}`, val: Number(runningBal.toFixed(2)) };
  });

  $('kpiVaultBalance').textContent = fmtUsd(stats.balance);
  $('kpiTotalRevenue').textContent = fmtUsd(stats.totalInflow);
  $('kpiTotalTokens').textContent = state.realTokens.toLocaleString();
  $('toggleBankLockBtn').textContent = state.bankLock ? '銀行鎖：開' : '銀行鎖：關';

  if (!state.vaultLedger.length) {
    $('vaultLedgerList').innerHTML = '<div class="py-6 text-center opacity-50 font-mono">尚無真實交易（$0.00）</div>';
    $('chartEmptyNotice').classList.remove('hidden');
    $('chartWrap').classList.add('hidden');
  } else {
    $('chartEmptyNotice').classList.add('hidden');
    $('chartWrap').classList.remove('hidden');
    $('vaultLedgerList').innerHTML = [...state.vaultLedger].reverse().map(tx =>
      `<div class="py-2 flex justify-between"><div><div>${esc(tx.source)}</div><div class="text-[10px] font-mono opacity-50">${tx.time} · ${tx.type}</div></div><div class="font-mono font-bold">${tx.type === 'inflow' ? '+' : '-'}${fmtUsd(tx.amount)}</div></div>`
    ).join('');
    if (window.Chart) {
      if (!state.chart) {
        state.chart = new window.Chart($('revenueChart'), {
          type: 'line',
          data: {
            labels: pts.map(p => p.label),
            datasets: [{ data: pts.map(p => p.val), borderColor: '#FFF', backgroundColor: 'rgba(255,255,255,0.12)', fill: true, tension: 0.3 }]
          },
          options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
        });
      } else {
        state.chart.data.labels = pts.map(p => p.label);
        state.chart.data.datasets[0].data = pts.map(p => p.val);
        state.chart.update('none');
      }
    }
  }
}

export function initVaultUI() {
  $('toggleBankLockBtn').addEventListener('click', () => {
    state.bankLock = !state.bankLock;
    renderVault();
    showToast(state.bankLock ? '已鎖定外部銀行提領（資金留存 AI 金庫）' : '已解除銀行提領鎖');
  });
  $('vaultTxForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const type = $('txType').value;
    const amount = parseFloat($('txAmount').value);
    const source = $('txSource').value.trim();
    if (!Number.isFinite(amount) || amount <= 0 || !source) return;
    if (type === 'withdraw' && state.bankLock) {
      showToast('銀行鎖開啟中，請先解除鎖定');
      return;
    }
    state.vaultLedger.push({ time: nowTime(), type, amount, source });
    $('txAmount').value = '';
    $('txSource').value = '';
    await persistAccountData();
    renderVault();
    showToast(`已寫入真實帳目 ${fmtUsd(amount)}`);
  });
  $('clearLedgerBtn').addEventListener('click', async () => {
    state.vaultLedger = [];
    await persistAccountData();
    renderVault();
  });
  $('exportLedgerBtn').addEventListener('click', () => {
    downloadFile('nexus-vault.json', JSON.stringify(state.vaultLedger, null, 2), 'application/json');
  });
}
