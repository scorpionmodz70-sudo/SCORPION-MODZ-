const generateBtn = document.getElementById('generateBtn');
const keyInput = document.getElementById('keyInput');
const copyBtn = document.getElementById('copyBtn');
const expiryNote = document.getElementById('expiryNote');

async function fetchGlobalKey() {
  try {
    const r = await fetch('/api/global-key');
    if (!r.ok) return;
    const j = await r.json();
    expiryNote.textContent = "Global key expires: " + new Date(j.expires_at).toLocaleString();
  } catch (e) {
    console.error(e);
  }
}

generateBtn.addEventListener('click', async () => {
  generateBtn.disabled = true;
  generateBtn.textContent = 'Generating...';
  try {
    const r = await fetch('/api/generate-user', { method: 'POST' });
    if (!r.ok) {
      const j = await r.json().catch(()=>({}));
      alert('Could not generate key: ' + (j.error || r.status));
      return;
    }
    const j = await r.json();
    keyInput.value = j.key;
    expiryNote.textContent = "Your key expires: " + new Date(j.expires_at).toLocaleString();
  } catch (e) {
    console.error(e);
    alert('Network error');
  } finally {
    generateBtn.disabled = false;
    generateBtn.textContent = 'Generate SCORPION MODZ KEY';
  }
});

copyBtn.addEventListener('click', async () => {
  const val = keyInput.value;
  if (!val) return;
  try {
    await navigator.clipboard.writeText(val);
    copyBtn.textContent = 'Copied';
    setTimeout(()=>copyBtn.textContent = 'Copy Key', 1500);
  } catch (e) {
    alert('Copy failed');
  }
});

// initial load
fetchGlobalKey();
setInterval(fetchGlobalKey, 60_000); // refresh info every minute