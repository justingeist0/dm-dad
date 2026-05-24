/**
 * DM Dad — Open AdsPower Browsers
 *
 * Daily cycle (runs on repeat, once every 24 hours):
 *   For each profile in profiles.json:
 *     → Open the browser
 *     → Keep it open for MIN_OPEN_DURATION_MINUTES–MAX_OPEN_DURATION_MINUTES (random)
 *     → Close it
 *     → Wait PAUSE_BETWEEN_MINUTES before opening the next one
 *   Then sleep 24 hours and repeat.
 *
 * Edit profiles.json with your profile IDs, then run: node open-browsers.js
 * 
 * You can install with this command:
 * npm install
 * 
 * Then run with this command:
 * node open-browsers.js
 */

const { Builder } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');
const fs = require('fs');
const path = require('path');

// ─── Config ──────────────────────────────────────────────────────────────────
const MIN_OPEN_DURATION_MINUTES = 20;  // Minimum time each browser stays open
const MAX_OPEN_DURATION_MINUTES = 30;  // Maximum time each browser stays open
const PAUSE_BETWEEN_MINUTES  = .30;  // Wait time between closing one and opening the next

const PROFILES_FILE    = path.join(__dirname, 'profiles.json');
const ADSPOWER_API     = 'http://local.adspower.com:50325';
// const GRIDPANEL_REBOOT = 'https://gridpanel.net/api/reboot?token=NTgxMjgsZTIwODBkMTAtMWU2Yy00YmI2LWFjZmQtYTE5YTM4YTM3Y2M2';
const GRIDPANEL_REBOOT = '';
// Extra URL to call between browsers (leave blank to skip)
// e.g. 'https://gridpanel.net/api/reboot?token=YOUR_TOKEN_HERE'
// ─────────────────────────────────────────────────────────────────────────────

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function mins(n) {
    return n * 60 * 1000;
}

function timestamp() {
    return new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function loadProfiles() {
    if (!fs.existsSync(PROFILES_FILE)) {
        console.error('❌ profiles.json not found. Make sure it is in the same folder as this script.');
        process.exit(1);
    }
    const data = JSON.parse(fs.readFileSync(PROFILES_FILE, 'utf8'));
    const profiles = Array.isArray(data) ? data : data.profiles;
    if (!profiles || profiles.length === 0) {
        console.error('❌ No profiles found in profiles.json');
        process.exit(1);
    }
    return profiles;
}

async function startAdsPowerProfile(profileId) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
        const res = await fetch(`${ADSPOWER_API}/api/v2/browser-profile/start`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ profile_id: profileId }),
            signal: controller.signal
        });
        clearTimeout(timeout);
        const json = await res.json();
        if (json.code !== 0) throw new Error(json.msg || json.message || 'AdsPower returned an error');
        return json.data;
    } catch (err) {
        clearTimeout(timeout);
        if (err.message.includes('ECONNREFUSED') || err.message.includes('fetch failed')) {
            throw new Error(
                'Cannot reach AdsPower (port 50325). Is AdsPower running?\n' +
                '  → Open AdsPower, make sure it is logged in, then try again.'
            );
        }
        throw err;
    }
}

async function stopAdsPowerProfile(profileId) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(
        `${ADSPOWER_API}/api/v1/browser/stop?user_id=${profileId}`,
        { signal: controller.signal }
    );
    clearTimeout(timeout);
    const json = await res.json();
    if (json.code !== 0 && !(json.msg || '').includes('not open')) {
        throw new Error(`AdsPower failed to stop ${profileId}: ${json.msg}`);
    }
}

async function openProfile(profile) {
    const profileId = typeof profile === 'string' ? profile : profile.id;
    const platform  = (typeof profile === 'object' && profile.platform) ? profile.platform : 'x';

    console.log(`\n[${timestamp()}] 🌀 Opening ${profileId}  (${platform})`);

    const adsPowerData = await startAdsPowerProfile(profileId);
    const driver = await new Builder()
        .forBrowser('chrome')
        .setChromeService(new chrome.ServiceBuilder(adsPowerData.webdriver))
        .setChromeOptions(new chrome.Options().debuggerAddress(adsPowerData.ws.selenium))
        .build();

    // Maximize
    try {
        await driver.manage().window().maximize();
    } catch (e) {
        console.warn(`  ⚠️  Could not maximize ${profileId}:`, e.message);
    }

    // Find the right tab or navigate to it
    const allHandles = await driver.getAllWindowHandles();
    let found = false;
    for (const handle of allHandles) {
        await driver.switchTo().window(handle);
        const url = await driver.getCurrentUrl();
        const isMatch =
            (platform === 'x'      && (url.includes('x.com') || url.includes('twitter.com'))) ||
            (platform === 'reddit' && url.includes('reddit.com'));
        if (isMatch) { found = true; break; }
    }
    if (!found) {
        await driver.switchTo().window(allHandles[0]);
        await driver.get(platform === 'reddit' ? 'https://www.reddit.com' : 'https://x.com');
    }

    // Refresh so the DM Dad extension activates
    await sleep(3000);
    await driver.navigate().refresh();
    console.log(`[${timestamp()}] ✅ ${profileId} is open and full screen`);

    return { driver, profileId };
}

async function closeProfile({ driver, profileId }) {
    try { await driver.quit(); } catch (e) { /* already closed */ }
    await stopAdsPowerProfile(profileId);
    console.log(`[${timestamp()}] 🔒 ${profileId} closed`);
}

async function callRebootUrl(url, label) {
    const MAX_ATTEMPTS = 5;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try {
            console.log(`[${timestamp()}] 🔄 ${label} reboot (attempt ${attempt}/${MAX_ATTEMPTS})...`);
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 30000);
            const res = await fetch(url, { signal: controller.signal });
            clearTimeout(timeout);
            const text = await res.text();
            let success = res.ok;
            try {
                const json = JSON.parse(text);
                if ('success' in json) success = json.success === true;
                else if ('status' in json) success = json.status === 'ok' || json.status === 'success';
            } catch (_) { /* not JSON — fall back to HTTP status */ }
            if (success) {
                console.log(`[${timestamp()}] ✅ ${label} reboot confirmed`);
                return;
            }
            throw new Error(`non-success response: ${text.slice(0, 200)}`);
        } catch (err) {
            console.warn(`[${timestamp()}] ⚠️  ${label} reboot attempt ${attempt} failed: ${err.message}`);
            if (attempt < MAX_ATTEMPTS) await sleep(10000);
        }
    }
    throw new Error(`${label} reboot failed after ${MAX_ATTEMPTS} attempts`);
}

async function rebootGridPanel() {
    if (GRIDPANEL_REBOOT) {
        await callRebootUrl(GRIDPANEL_REBOOT, 'GridPanel');
    }
}

let currentSession = null;

async function runDailyCycle(startIndex = 0) {
    const profiles = loadProfiles();
    console.log(`\n${'='.repeat(55)}`);
    console.log(`[${timestamp()}] 📅 Starting daily cycle — ${profiles.length} profile(s)${startIndex > 0 ? `, starting at index ${startIndex}` : ''}`);
    console.log('='.repeat(55));

    for (let i = startIndex; i < profiles.length; i++) {
        const profile = profiles[i];
        const id = typeof profile === 'string' ? profile : profile.id;

        console.log(`[${timestamp()}] 📋 Profile index ${i}: ${id}`);

        let session = null;
        try {
            session = await openProfile(profile);
        } catch (err) {
            console.error(`[${timestamp()}] ❌ Failed to open ${id}: ${err.message}`);
        }

        if (session) {
            currentSession = session;
            const openDuration = Math.floor(Math.random() * (MAX_OPEN_DURATION_MINUTES - MIN_OPEN_DURATION_MINUTES + 1)) + MIN_OPEN_DURATION_MINUTES;
            console.log(`[${timestamp()}] ⏳ Keeping ${id} open for ${openDuration} minute(s)...`);
            await sleep(mins(openDuration));
            await closeProfile(session);
            currentSession = null;
            await rebootGridPanel();
        }

        // Pause between profiles (skip after the last one)
        if (i < profiles.length - 1) {
            console.log(`[${timestamp()}] 💤 Waiting ${PAUSE_BETWEEN_MINUTES} minute(s) before next profile...`);
            await sleep(mins(PAUSE_BETWEEN_MINUTES));
        }
    }

    console.log(`\n[${timestamp()}] ✅ Daily cycle complete`);
}

async function main() {
    const startIndex = parseInt(process.argv[2] ?? '0', 10) || 0;

    console.log('='.repeat(55));
    console.log('  DM Dad — AdsPower Browser Launcher');
    console.log('='.repeat(55));
    console.log(`  Open duration  : ${MIN_OPEN_DURATION_MINUTES}–${MAX_OPEN_DURATION_MINUTES} min per profile (random)`);
    console.log(`  Pause between  : ${PAUSE_BETWEEN_MINUTES} min`);
    if (startIndex > 0) console.log(`  Start index    : ${startIndex}`);
    console.log(`  Pattern        : profile 1 → pause → profile 2 → pause → ... → wait 24h → repeat`);
    console.log('='.repeat(55) + '\n');

    process.on('SIGINT', async () => {
        console.log('\n\n🛑 Shutting down...');
        if (currentSession) await closeProfile(currentSession).catch(() => {});
        process.exit(0);
    });

    let firstCycle = true;
    while (true) {
        const cycleStart = Date.now();
        await runDailyCycle(firstCycle ? startIndex : 0);
        firstCycle = false;

        const nextRun = new Date(cycleStart + 24 * 60 * 60 * 1000);
        const remaining = nextRun.getTime() - Date.now();
        console.log(`[${timestamp()}] 🗓️  Next cycle: ${nextRun.toLocaleString()}\n`);
        if (remaining > 0) await sleep(remaining);
    }
}

main().catch(err => {
    console.error('\n❌ Fatal error:', err.message);
    process.exit(1);
});
