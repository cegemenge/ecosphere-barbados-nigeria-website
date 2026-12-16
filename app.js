const amountInput = document.querySelector('#amount');
const currencyInput = document.querySelector('#currency');
const rateInput = document.querySelector('#rate');
const symbol = document.querySelector('#currency-symbol');
const hint = document.querySelector('#currency-hint');
const payout = document.querySelector('#payout');
const breakdown = document.querySelector('#breakdown');
const grossOutput = document.querySelector('#gross');
const feeOutput = document.querySelector('#fee');
const feeLabel = document.querySelector('#fee-label');
const quoteButton = document.querySelector('#quote-button');

const formatNumber = value => new Intl.NumberFormat('en-NG', {
  maximumFractionDigits: 2
}).format(value);

const formatNaira = value => `₦${formatNumber(value)}`;
const formatUsd = value => `US$${formatNumber(value)}`;

function disableQuote() {
  quoteButton.href = '#';
  quoteButton.setAttribute('aria-disabled', 'true');
  quoteButton.classList.add('quote-disabled');
}

function updateEstimate() {
  const amount = Number(amountInput.value);
  const rate = Number(rateInput.value);
  const currency = currencyInput.value;
  const feePercent = 0.04;

  symbol.textContent = currency === 'USD' ? '$' : 'Bds$';
  hint.textContent = `${currency} cash · ${feePercent * 100}% service fee`;
  feeLabel.textContent = `Service fee (${feePercent * 100}%, in USD)`;

  if (!Number.isFinite(amount) || amount <= 0) {
    payout.textContent = 'Enter your cash amount';
    payout.classList.add('muted');
    breakdown.hidden = true;
    disableQuote();
    return;
  }

  if (!Number.isFinite(rate) || rate <= 0) {
    payout.textContent = 'Enter the CBN rate';
    payout.classList.add('muted');
    breakdown.hidden = true;
    disableQuote();
    return;
  }

  const usdEquivalent = currency === 'BBD' ? amount / 2 : amount;
  const gross = usdEquivalent * rate;
  const feeUsd = usdEquivalent * feePercent;
  const feeNgn = feeUsd * rate;
  const net = gross - feeNgn;

  payout.textContent = formatNaira(net);
  payout.classList.remove('muted');
  grossOutput.textContent = formatNaira(gross);
  feeOutput.textContent = `− ${formatUsd(feeUsd)}`;
  breakdown.hidden = false;

  const message = [
    'Hello, I used the ECOSPHERE website payout estimator.',
    `Cash amount: ${formatNumber(amount)} ${currency}`,
    `USD/NGN CBN NFEM rate entered: ${formatNaira(rate)} per US$1`,
    `Estimated amount before fee: ${formatNaira(gross)}`,
    `Service fee (${feePercent * 100}%): ${formatUsd(feeUsd)}`,
    `Estimated fee equivalent at entered rate: ${formatNaira(feeNgn)}`,
    `Estimated naira payout: ${formatNaira(net)}`,
    'Please confirm the current CBN rate, availability and payout instructions.'
  ].join('\n');

  quoteButton.href = `https://wa.me/12462617204?text=${encodeURIComponent(message)}`;
  quoteButton.setAttribute('aria-disabled', 'false');
  quoteButton.classList.remove('quote-disabled');
}

amountInput.addEventListener('input', updateEstimate);
currencyInput.addEventListener('change', updateEstimate);
rateInput.addEventListener('input', updateEstimate);
document.querySelector('#year').textContent = new Date().getFullYear();

quoteButton.addEventListener('click', event => {
  if (quoteButton.getAttribute('aria-disabled') === 'true') event.preventDefault();
});

updateEstimate();


// Load the latest official CBN NFEM data for the converter and payout estimator.
const liveCard = document.createElement('section');
liveCard.className = 'cbn-converter';
liveCard.setAttribute('aria-label', 'CBN dollar to naira converter');
liveCard.innerHTML = '<div class="cbn-converter-head"><div><span class="cbn-kicker">CBN · NFEM OFFICIAL RATE</span><p id="cbn-rate-date">Loading latest published rate…</p></div><a href="https://www.cbn.gov.ng/rates/ExchRateByCurrency.html" target="_blank" rel="noreferrer">CBN source ↗</a></div><div class="cbn-rate-summary"><span>1 US dollar</span><strong id="cbn-rate-display">Loading…</strong><span>Nigerian naira</span></div><div class="cbn-chart-heading">Recent CBN rate trend</div><svg id="cbn-rate-chart" class="cbn-rate-chart" viewBox="0 0 500 120" role="img" aria-label="Recent CBN NFEM weighted average rates"><polyline id="cbn-rate-line" points="" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" /></svg><div class="cbn-converter-fields"><label>US dollars<input id="cbn-usd-input" type="number" min="0" step="0.01" value="1" inputmode="decimal" /></label><span class="cbn-equals">=</span><label>Converted amount<input id="cbn-ngn-output" type="text" readonly value="Loading…" /></label></div><p class="cbn-converter-note">Uses the latest rate published by CBN. Your payout estimate below also uses this rate.</p>';
const calculatorCard = document.querySelector('.calculator-card');
if (calculatorCard) calculatorCard.insertBefore(liveCard, calculatorCard.firstChild);
const cbnRateDisplay = document.querySelector('#cbn-rate-display');
const cbnRateDate = document.querySelector('#cbn-rate-date');
const cbnUsdInput = document.querySelector('#cbn-usd-input');
const cbnNgnOutput = document.querySelector('#cbn-ngn-output');
const cbnRateLine = document.querySelector('#cbn-rate-line');
let cbnRate = 0;
function updateCbnConversion() {
  const dollars = Number(cbnUsdInput.value);
  cbnNgnOutput.value = cbnRate > 0 && Number.isFinite(dollars) ? formatNaira(dollars * cbnRate) : '';
}
cbnUsdInput.addEventListener('input', updateCbnConversion);
fetch('https://www.cbn.gov.ng/api/GetAllNFEM_Rates', { cache: 'no-store' })
  .then(response => { if (!response.ok) throw new Error('CBN rate feed unavailable'); return response.json(); })
  .then(rows => {
    if (!Array.isArray(rows) || !rows.length) throw new Error('No CBN rate data');
    const latest = rows[0];
    cbnRate = Number(latest.weightedAvgRate);
    if (!Number.isFinite(cbnRate) || cbnRate <= 0) throw new Error('Invalid CBN rate');
    cbnRateDisplay.textContent = formatNaira(cbnRate);
    cbnRateDate.textContent = 'CBN published ' + String(latest.ratedate).replaceAll('-', ' ') + ' · NFEM weighted average';
    rateInput.value = cbnRate.toFixed(2);
    rateInput.readOnly = true;
    updateCbnConversion();
    updateEstimate();
    const recent = rows.slice(0, 10).reverse().map(row => Number(row.weightedAvgRate)).filter(Number.isFinite);
    if (recent.length > 1) {
      const low = Math.min(...recent);
      const high = Math.max(...recent);
      const span = high - low || 1;
      const points = recent.map((value, index) => {
        const x = 12 + index * (476 / (recent.length - 1));
        const y = 104 - ((value - low) / span) * 84;
        return x + ',' + y;
      }).join(' ');
      cbnRateLine.setAttribute('points', points);
    }
  })
  .catch(() => {
    cbnRateDisplay.textContent = 'Rate unavailable';
    cbnRateDate.textContent = 'Open the CBN source or enter the rate below.';
    rateInput.readOnly = false;
  });
