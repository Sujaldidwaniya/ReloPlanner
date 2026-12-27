# RenoPlanner: Exterior House Renovation and Cost Estimation

A web app where a homeowner uploads a house photo, marks its parts, tries materials, sees a preview, gets an approximate cost and downloads a PDF report.

## Features

- Upload a JPG or PNG with file type, readability and size checks (minimum 600 × 400)
- Mark regions by clicking corners; drag corners, change type or delete
- Seven materials with categories, prices and coverage
- Before and After colour preview
- Size, quantity, wastage, material cost and labour cost
- Editable rate, labour rate, coverage, coats and wastage
- Save, open and delete projects
- PDF report

## Technology

| Part | Used |
|---|---|
| Frontend | React (Vite), Konva, plain CSS |
| Backend | Python, FastAPI, Pydantic, Uvicorn |
| Images | Pillow |
| Database | SQLite |
| PDF | ReportLab |

## Architecture

```mermaid
flowchart LR
    U[User] --> R[React frontend]
    R -->|HTTP requests| F[FastAPI backend]
    F --> C[Calculations]
    F --> P[Pillow preview]
    F --> D[(SQLite)]
    F --> S[Image folders]
    F --> L[ReportLab PDF]
```

## User workflow

```mermaid
flowchart TD
    A[Dashboard] --> B[Upload photo]
    B --> C[Mark regions and reference]
    C --> D[Apply materials]
    D --> E[Preview]
    E --> F[Estimate]
    F --> G[Save project]
    G --> H[Download PDF]
```

## How to run

Backend (Windows):

```
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```

Frontend, in a second terminal:

```
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. API documentation is at http://127.0.0.1:8000/docs.

## Main API endpoints

| Method | Address | Purpose |
|---|---|---|
| POST | /api/projects/upload | Upload and check a photo |
| GET | /api/materials | Material catalogue |
| POST | /api/measure | Sizes |
| POST | /api/estimate | Quantities and costs |
| POST | /api/preview | Redesigned image |
| POST | /api/projects | Save a project |
| GET | /api/projects | List projects |
| GET | /api/projects/{id} | Open a project |
| DELETE | /api/projects/{id} | Delete a project |
| GET | /api/projects/{id}/report | Download the PDF |

## Area estimation

A single photo has no real units, so the user marks a reference (such as a door) and enters its width. The default of 3 ft is an assumption.

- Scale = real feet ÷ pixels
- Area = polygon area in pixels (shoelace formula) × scale²
- Railing length = line length in pixels × scale
- A window whose centre lies inside a region is subtracted from it

## Quantity and cost

- Quantity = size × coats ÷ coverage × (1 + wastage)
- Material cost = quantity × material rate
- Labour cost = size × labour rate
- Grand total = sum of all regions

Example: 74 sq ft of paint (2 coats, 100 sq ft per litre, 10% wastage) needs 1.628 litres. At ₹350 per litre and ₹20 per sq ft labour, the total is ₹570 + ₹1,480 = ₹2,050.

Default wastage is 10%, and 0% for railings. All rates are sample values, not market quotations.

## AI use

The app does not use AI segmentation or AI image generation. Regions are marked by hand, and the preview is a colour overlay using masks.

I used an AI assistant to guide the development and to write much of the code.

## Assumptions and limitations

- Sizes are estimates; camera angle and depth cause errors
- Doors and other openings are not subtracted, only windows
- Overlapping regions other than windows are counted twice
- The preview shows colours, not real textures
- Quantities are not rounded up to whole packs
- Saving an opened project creates a new copy
- Unsaved work is lost on refresh
- Uploaded photos have no access control
- Deleting a project keeps its photo file
- No checks for dark or blurred photos, and no file size limit
- The report is advisory, not a construction quotation or structural document

## Future improvements

AI-assisted region selection, image generation, perspective correction, design versions, category totals, user accounts and drag-and-drop upload.
