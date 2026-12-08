# Pigeon Count 🐦

A small, anonymous phone survey that asks people three questions:

1. About how many pigeons do you see near your home each day? (0–100+)
2. How urban is your area? (1 = quiet and leafy, 10 = dense city)
3. Where do you live? (NYC borough + optional ZIP code)

Answers save to a Google Sheet. A private results page draws the charts and calculates
how strongly "how urban" and "pigeons seen" go up together (Pearson correlation, *r*).

Built for a college research project on why pigeons do so well in New York City.

| Survey (phone) | Results page |
|---|---|
| <img src="docs/survey.png" width="260"> | <img src="docs/results.png" width="520"> |

*Screenshots use made-up sample data.*

## How it works

```
Phone (front end)  →  Apps Script (back end)  →  Google Sheet  →  Results page (charts)
   Index.html            Code.gs                 1 row per answer     Results.html
```

- **Front end** = what people see and tap: `src/Index.html` (HTML, CSS, JavaScript).
  It keeps the Submit button locked until all three questions are answered, then sends
  the answers as one labeled bundle (JSON), for example
  `{"pigeons": 40, "urban": 6, "borough": "Queens", "zip": "11379"}`.
- **Back end** = the part that saves answers: `src/Code.gs` (Google Apps Script).
  It checks every answer again on the server, then adds one row to the Sheet.
- **Results page** = `src/Results.html`. It reads the rows back and draws:
  a pie chart of where people live, average pigeons by borough, and an
  urban-vs-pigeons scatter plot with a trend line and *r*.

No frameworks. The only outside files are Google Fonts and a small QR-code script on the results page. All charts are plain SVG.

## Try it without setting anything up

Download the repo and double-click `src/Index.html` or `src/Results.html`.
They open in **preview mode** with fake data, and nothing is saved.

## Put it live (about 10 minutes, free)

You need a Google account.

1. **Make a Google Sheet.** Go to [sheets.new](https://sheets.new). Then **Extensions → Apps Script**.
2. **Paste in the code.**
   - Replace everything in `Code.gs` with `src/Code.gs`.
   - Click **+ → HTML**, name it exactly `Index`, and paste in `src/Index.html`.
   - Click **+ → HTML**, name it exactly `Results`, and paste in `src/Results.html`.
3. **Set your password.** In `Code.gs`, change `const RESULTS_KEY = 'CHANGE-ME';`
   to your own secret word. The results page won't open until you do.
   ⚠️ Change it only in Apps Script. Don't commit your real key back to GitHub.
4. **Create the sheet tabs.** Pick `setup` in the function menu and click **Run**.
   Allow the permissions. Google says "unsafe" because the app is yours and not reviewed by Google.
5. **Deploy.** **Deploy → New deployment → Web app**.
   Set **Execute as: Me** and **Who has access: Anyone**. Copy the URL ending in `/exec`.
   That URL is your survey. Put it in a QR code.
6. **Open your results:** `YOUR-URL?page=results&key=YOUR-SECRET-WORD`

**Changing the code later:** use **Deploy → Manage deployments → Edit → New version**.
This keeps the same URL, so printed QR codes keep working.

## Use it for a different city

The list of areas appears in three places. Change all three the same way:

- `BOROUGHS` near the top of `src/Code.gs`
- `BOROUGHS` in the `<script>` of `src/Index.html`
- `BOROUGHS` in the `<script>` of `src/Results.html`

Keep the last option as "outside the area". If you rename `Outside NYC`, search and replace it in all three files.

## Privacy

The survey doesn't collect names, emails, or exact addresses. It keeps only the three answers,
an optional ZIP code, and the time. The results page needs the secret key.
Don't upload your real response data to a public repo.

## Files

```
src/Code.gs        back end (Google Apps Script)
src/Index.html     survey page (front end)
src/Results.html   private results dashboard
docs/              screenshots
```

## License

MIT. See [LICENSE](LICENSE).
