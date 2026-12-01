# Cupertino ADU & Senior Housing Explorer

An educational civic planning tool designed to help Cupertino homeowners and seniors explore backyard cottage (ADU) concepts. It combines deterministic **Cupertino Municipal Code § 19.112** and **California ADU law (AB 956)** checks, an interactive 2D yard placement sandbox, an offline rent and payback estimator, multilingual accessibility (**English, Mandarin, and Hindi**), and a live address lookup powered by public City of Cupertino GIS data.

> **Important:** This tool is for learning and early planning only. It is not legal, architectural, financial, or permitting advice, and it does not determine whether a parcel will receive a permit. Confirm your property’s rules and plans with the City of Cupertino Planning Division.

## Try the app

**Live demo:** **Live demo:** [https://cup-adu.vercel.app](https://cup-adu.vercel.app)

The parcel lookup uses a Vercel serverless function, so it works on the deployed site. You can open `index.html` directly to try the rest of the app, but address lookup needs the deployed `/api/parcel` endpoint and will not work from a `file://` page.

## Why we built this (Cupertino impact)

- **Supports aging in place & local workforce housing:** Helps Cupertino seniors evaluate backyard cottages for caregiver living or supplemental retirement income while expanding attainable housing options for local teachers and staff.
- **Built specifically for Cupertino rules:** Accounts for local zoning overlays (*Standard R-1*, *Fairgrove Eichler Design Overlay*, *Residential Hillside*, *Monta Vista*), Cupertino's `< 750 sq. ft.` development impact-fee exemption, `800 sq. ft.` coverage exemptions, and `AB 956` dual-ADU scenarios.
- **Accessible & zero-hallucination:** Built with large, senior-friendly typography in **English, Mandarin (`中文`), and Hindi (`हिन्दी`)**, a direct Zillow home-size lookup link, a printable planner summary, and a deterministic TF-IDF Q&A helper that never relies on generative AI guesswork.

## What it does

- Lets you enter lot dimensions, main-house footprint, zoning type, and an ADU idea, or try sample Cupertino homes (*Rancho Rinconada*, *Fairgrove Eichler*, *Monta Vista Hillside*).
- Shows a simplified lot-coverage estimate and a draggable, bird’s-eye yard sketch checking 4-foot side/rear setbacks and 6-foot main-house separation.
- Provides an illustrative monthly rent prediction and estimated construction-cost payback period (`$450/sq. ft.` Cupertino benchmark). The rent model is an estimate, not a quote or guarantee.
- Answers common questions with a fixed offline Q&A library using TF-IDF and cosine similarity to match source-linked answers without calling any generative AI service.
- Looks up an exact Cupertino street address through `/api/parcel`, which queries public City of Cupertino GIS layers for a matching address and parcel.
- Offers English, Mandarin, and Hindi text, plus a one-click print/save planner summary for City Planning appointments.

## Project files

```text
index.html       Page layout, styling, translations, calculations, sandbox, rent estimate, and offline Q&A
api/parcel.js    Vercel serverless function for the public City GIS parcel lookup
train_model.py   Optional Python script that trains the illustrative rent model
```

The page’s zoning checks are deterministic calculations written in JavaScript. The yard diagram is a simplified sketch, not a scaled architectural plan. The rent model is separate from the zoning checks.

## Run it

### Open the page

Double-click `index.html` to open the app in Chrome. Presets, manual inputs, the yard sketch, rent estimate, Q&A, and print view run in the browser. The address lookup needs the Vercel deployment described below.

### Deploy with Vercel

1. Push this project to a GitHub repository.
2. Import that repository into Vercel.
3. Deploy it with the project root as the working directory. Vercel recognizes `api/parcel.js` as a serverless function.
4. Open the deployed site and test the address lookup there.

The lookup function uses public ArcGIS REST endpoints and does not require an API key. It can return no match if the address is not found or a GIS service is unavailable. The app does not invent parcel dimensions when lookup fails. When a parcel is found, its area is used to estimate rectangular width and depth; those are approximations, so verify the actual parcel dimensions.

## Rent estimate and training script

`train_model.py` uses NumPy and scikit-learn (`StandardScaler` + `Ridge(alpha=1.0)`) to fit a regularized multiple linear regression across 15 published November 2026 Cupertino (`95014`) small-unit neighborhood rent averages from Apartments.com and Rent.com, used as an empirical proxy for backyard ADU rents (since private ADU lease contracts are not publicly recorded). Standardizing features before Ridge regularization ensures positive, economically consistent weights across square footage (`+$1.59/sq. ft.`), bedrooms (`+$273.59/bedroom`), and Cupertino submarket tiers (`+$136.16/tier`), achieving `R² = 0.948` on the benchmark dataset. Square-footage pairings and submarket tiers are benchmark assumptions, and actual rents vary by finishes, yard privacy, and site conditions.

To run the optional training script, install Python 3, then install its two packages and run it:

```bash
python3 -m pip install numpy scikit-learn
python3 train_model.py
```

The page uses the learned coefficients copied into its JavaScript prediction code, so the rent estimate works without Python or an internet connection. Retraining the script does not automatically update `index.html`; the coefficients would need to be copied over intentionally and kept in the same feature order.


## Data, assumptions, and limits

- Parcel address and geometry data come from public City of Cupertino GIS services through `api/parcel.js`. The app itself does not save an address to a database.
- A successful parcel lookup supplies a parcel area and may supply zoning/neighborhood context. It does **not** verify the main-house footprint; enter that value yourself.
- Estimated parcel width and depth are derived from the parcel area using a simple rectangular-shape assumption. They are not a survey.
- The coverage calculation, setback lines, house footprint, ADU footprints, and draggable placement check simplify the real review process. They do not check every code, fire, utility, tree, easement, drainage, or site constraint.
- The Q&A library contains fixed, source-linked text. Similarity is a text-matching score, not a confidence probability or a legal eligibility decision. If no answer matches strongly, it directs the user to Cupertino Planning.
- Rental values and payback are illustrative estimates. Actual rent and construction costs vary by design, site, financing, timing, and other factors.
- Laws and City guidance can change. Confirm current rules and parcel-specific requirements with the City before relying on an estimate.

## Helpful official references

- [City of Cupertino ADU information](https://www.cupertino.gov/Your-City/Departments/Community-Development/Planning/Residential-Planning/Accessory-Dwelling-Units)
- [City of Cupertino ADU development standards](https://www.cupertino.gov/Your-City/Departments/Community-Development/Planning/Residential-Planning/Accessory-Dwelling-Units/Development-Standards)
- [City of Cupertino pre-approved ADU plans](https://www.cupertino.gov/Your-City/Departments/Community-Development/Planning/Residential-Planning/Accessory-Dwelling-Units/Pre-Approved-Plans)
- [California Government Code § 66317](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?sectionNum=66317.&lawCode=GOV)

## About this project

The codebase is intentionally kept lightweight, transparent, and auditable so residents, planners, and reviewers can trace every calculation, rule, and data assumption. This project is an educational planning aid and learning demo, not an official City of Cupertino tool.
