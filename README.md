# Cupertino ADU Explorer (`cup-adu`)

**1st Place Winner — Artificiathon 2026 (Monta Vista AI)**  
*Evaluated by Cupertino Vice Mayor Liang Chao & Planning Commissioner Santosh Rao*

**Live Application:** [cup-adu.vercel.app](https://vercel.app)

---

## Overview

**Cupertino ADU Explorer (`cup-adu`)** is a trilingual AI and civic-tech web application built for **Artificiathon 2026 (Monta Vista AI)**. The platform combines empirical machine learning, deterministic municipal zoning logic, and grounded multilingual NLP to help Cupertino seniors and families evaluate Accessory Dwelling Unit (ADU) feasibility and rental economics in under 60 seconds—at **`$0` cost to the City**.

### Policy & Community Context
* **State Housing Mandates (RHNA):** Cupertino must plan for **4,588 new housing units by 2031**, with ADUs already accounting for **>50%** of residential building permits. Unlocking ADU adoption across just **4% of Cupertino's ~12,500 detached single-family parcels** would add roughly **500 naturally affordable units** (>10% of the City's RHNA obligation).
* **Supporting Aging in Place:** Over **80% of Cupertino residents aged 65+** own their homes, yet complex municipal zoning codes and uncertain construction payback deter ADU adoption.
* **Closing the Language Gap:** **62.6% of Cupertino households** speak a non-English language at home, whereas official ADU guidelines are scattered across technical, English-only PDFs.

---

## Key Features & AI / Technical Architecture

### 1. Regularized ML Rent & Payback Estimator (`95014`)
* Forecasts monthly rental income and construction payback timelines using a supervised regression pipeline trained on verified Cupertino (`95014`) small-unit rental benchmarks (`416–1,050 sq ft`).
* **Model & Validation:** Standardized features (`StandardScaler`) paired with L2 regularization (`Ridge(alpha=1.0)`) to resolve multicollinearity between square footage and bedroom count, achieving **`R² = 0.948`** in-sample and **Leave-One-Out Cross-Validation `LOOCV R² = 0.914`** (**`$146.53/month`** Mean Absolute Error).

### 2. Zero-Hallucination Trilingual Retrieval Q&A (`EN` / `中文` / `हिन्दी`)
* Provides native UI localization and interactive Q&A in **English**, **Mandarin (`中文`)**, and **Hindi (`हिन्दी`)**.
* **Grounded NLP Design:** Uses an offline **TF-IDF cosine-similarity retriever** indexed strictly against official `.gov` municipal and state housing guidelines—eliminating generative LLM hallucinations on statutory zoning rules.

### 3. Live Cupertino ArcGIS Parcel Proxy (`/api/parcel.js`)
* Queries the City of Cupertino's public ArcGIS REST services to automatically retrieve real **APNs**, **lot square footage**, and zoning overlays—including **Fairgrove Eichler**, **Residential Hillside**, and **R1** districts.
* **Privacy-First Architecture:** Built as a stateless serverless proxy on Vercel (bypassing browser CORS restrictions) with **zero resident addresses or personal data stored**.

### 4. Deterministic Zoning Engine & 2D Setback Sandbox
* Evaluates site eligibility and lot coverage against **Cupertino Municipal Code § 19.112** and **California AB 956** (including two-detached-ADU scenarios).
* Includes an interactive **HTML5 Canvas 2D backyard sandbox** with real-time visual validation for **4-foot side and rear setbacks**.

### 5. Personalized 5-Step Permitting Action Plan
* Generates a printable permitting checklist connecting homeowners directly to Cupertino's **Pre-Approved ADU Plans** and Planning Division submission workflows.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Machine Learning & NLP** | Python (`scikit-learn`: `StandardScaler`, `Ridge`, `LeaveOneOut`), Offline TF-IDF Retriever (`EN / ZH / HI`) |
| **Geospatial & Backend** | Node.js on Vercel (`/api/parcel.js` stateless CORS proxy), City of Cupertino Public ArcGIS REST Services |
| **Policy & Rules Logic** | Deterministic rules engine grounded in Cupertino Muni Code § 19.112 & California AB 956 |
| **Frontend & Deployment** | HTML5, CSS3, Vanilla JavaScript, HTML5 Canvas, Vercel ([cup-adu.vercel.app](https://vercel.app)) |

---

## Repository Structure

```text
├── api/
│   └── parcel.js          # Stateless serverless proxy for Cupertino ArcGIS parcel & zoning layers
├── public/                # Frontend UI, 2D setback canvas, EN/ZH/HI localization & .gov TF-IDF corpus
├── ml/                    # Training & LOOCV validation scripts for the 95014 Ridge rent model
└── README.md
```

---

## Local Development

```bash
git clone https://github.com<your-username>/cup-adu.git
cd cup-adu
npm install -g vercel
vercel dev
```

Open `http://localhost:3000` in your browser and test with any Cupertino street address or built-in parcel preset.

---

## Roadmap

* **Municipal Alignment:** Incorporate rubric feedback from Cupertino Planning Commissioner Santosh Rao to prepare for community-level ADU outreach.
* **Senior Community Testing:** Conduct usability sessions with older adults at the **Cupertino Senior Center**.
* **Expanded GIS & Language Coverage:** Add **Korean, Japanese, and Tamil** localization alongside exact irregular parcel boundary polygons (`geometry.rings`) and protected-tree GIS overlays.

---

## Team

* **Kushal** — Co-Creator | ML Rent Pipeline (`Ridge`), Housing Policy Research (`§ 19.112` / `AB 956`), & Stateless ArcGIS Integration
* **Gopi** — Co-Creator | Statutory Rules Engine & Trilingual Localization (`EN / ZH / HI`)
* **Arjun** — Co-Creator | Interactive 2D Setback Sandbox & Frontend UX

---

## Disclaimer

*Cupertino ADU Explorer (`cup-adu`) is an independent student AI and civic-tech project created for educational and preliminary feasibility purposes. Residents should confirm final site requirements with the [City of Cupertino Planning Division](https://cupertino.gov).*

