# Free Deployment Guide — CLASHFORGE: ASTRA & CYBER

CLASHFORGE is a 100% static client-side web application (`base: './'` in `vite.config.ts`), meaning it runs completely free on static hosts without servers, databases, or API keys.

---

## Option 1: GitHub Pages (Automated via GitHub Actions)

This repository includes `.github/workflows/deploy.yml`.

1. Push this project to a GitHub repository (`main` branch).
2. In your GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **GitHub Actions**.
4. Push any commit to `main` (or manually run the **Deploy to GitHub Pages** workflow under **Actions**).
5. Your game will be live at `https://<your-username>.github.io/<repo-name>/`.
6. Challenge links (`?c=v1...`) work automatically on repository subpaths because Vite uses relative asset paths (`base: './'`).

---

## Option 2: itch.io (HTML5 ZIP Upload)

1. Install dependencies and build the static production bundle:
   ```bash
   npm install
   npm run build
   ```
2. Open the `dist/` folder and compress **its contents** (so `index.html` is at the root of the ZIP archive, not nested inside a `dist/` subfolder):
   - **Windows PowerShell**:
     ```powershell
     Compress-Archive -Path dist\* -DestinationPath clashforge-itch.zip -Force
     ```
   - **macOS / Linux**:
     ```bash
     cd dist && zip -r ../clashforge-itch.zip .
     ```
3. On itch.io, create a new project:
   - Set **Kind of project** to **HTML**.
   - Upload `clashforge-itch.zip`.
   - Check **"This file will be played in the browser"**.
   - Recommended viewport dimensions: **1280 x 720** (enable fullscreen button).
4. Save and publish for free!
