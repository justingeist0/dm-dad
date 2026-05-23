# DM Dad — Browser Launcher

Opens your 4 AdsPower browser profiles full screen, ready for DM Dad to run.

---

## Requirements

- **AdsPower** installed and running (already logged in)
- **Node.js** installed — download at https://nodejs.org (use the LTS version)

---

## Setup (one time)

### Step 1 — Install Node.js

Go to https://nodejs.org and download the **LTS** installer. Run it with all default options.

To verify it worked, open Command Prompt and type:
```
node --version
```
You should see something like `v20.x.x`.

---

### Step 2 — Add your AdsPower Profile IDs

Open `profiles.json` in Notepad (or any text editor).

You'll see 4 slots like this:
```json
{
  "profiles": [
    { "id": "YOUR_PROFILE_ID_1", "platform": "reddit" },
    { "id": "YOUR_PROFILE_ID_2", "platform": "reddit" },
    { "id": "YOUR_PROFILE_ID_3", "platform": "reddit" },
    { "id": "YOUR_PROFILE_ID_4", "platform": "reddit" }
  ]
}
```

Replace each `YOUR_PROFILE_ID_X` with your actual AdsPower profile IDs.

**How to find your AdsPower profile ID:**
1. Open AdsPower
2. Find the profile in the list
3. The ID is the short code shown under the profile name (example: `k19b74ca`)

If any of your profiles are for Reddit instead of X, change `"platform": "x"` to `"platform": "reddit"` for that profile.

---

### Step 3 — Run it

**Double-click `start.bat`**

The first time you run it, it will install the needed packages automatically (takes ~30 seconds). After that it opens instantly.

---

## What it does

1. Connects to AdsPower on your computer
2. Opens all 4 browser profiles at the same time
3. Maximizes each window to full screen
4. Navigates to X.com (or Reddit) in each browser
5. Refreshes the page so DM Dad activates

You can close the black command window once all browsers are open — the browsers stay open.

---

## Troubleshooting

**"Cannot reach AdsPower"**
→ AdsPower is not running. Open AdsPower first, wait for it to fully load, then run `start.bat` again.

**"No profiles found"**
→ You haven't filled in `profiles.json` yet. Open it and add your profile IDs.

**A browser opens but goes to the wrong page**
→ Check that the `"platform"` field in `profiles.json` matches what that profile uses (`"x"` or `"reddit"`).

**Node.js not found / 'node' is not recognized**
→ Node.js is not installed or needs a restart. Install it from https://nodejs.org, restart your computer, then try again.

---

## Files in this folder

| File | What it is |
|------|-----------|
| `open-browsers.js` | The main script (do not edit) |
| `profiles.json` | **Your profile IDs go here** |
| `package.json` | Dependency config (do not edit) |
| `start.bat` | Double-click this to run |
| `README.md` | This guide |
