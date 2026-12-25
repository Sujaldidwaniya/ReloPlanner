from fastapi import FastAPI,File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image
from pydantic import BaseModel, Field
from math import dist

from app.calc import polygon_area, line_length



import shutil
import uuid
from pathlib import Path

app=FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)

@app.get("/")
def hello():
    return {"output":"backend running"}

@app.post("/api/projects/upload")
def upload_photo(file: UploadFile=File(...)):
    if file.content_type not in ["image/png","image/jpeg"]:
        raise HTTPException(status_code=400,detail="only png and jpg file allows")


    try:
        with Image.open(file.file) as img:
            img.load()
            width,height=img.size
    except:
        raise HTTPException(status_code=400,detail="Image is damaged or unreadable")

    if width<600 or height <400:
        raise HTTPException(status_code=400,detail="Image resolution is low") 

    file.file.seek(0)
    

    extension=".png" if file.content_type =="image/png" else ".jpg"
    new_name=uuid.uuid4().hex + extension

    with open(UPLOAD_DIR/new_name ,"wb") as saved_file:
        shutil.copyfileobj(file.file,saved_file)

    return {"filename":new_name}


SURFACES = ["Main wall", "Balcony", "Pillar"]

MATERIALS = [
    {"id": 1, "name": "Exterior paint", "color": "rgba(230,200,150,0.6)",
     "unit": "litre", "rate": 350, "labour_rate": 20, "for": SURFACES},

    {"id": 2, "name": "Stone cladding", "color": "rgba(120,110,100,0.7)",
     "unit": "sq ft", "rate": 180, "labour_rate": 50, "for": SURFACES},

    {"id": 3, "name": "Glass railing", "color": "rgba(150,210,230,0.5)",
     "unit": "running ft", "rate": 1200, "labour_rate": 200, "for": ["Railing"]},

    {"id": 4, "name": "Texture finish", "color": "rgba(190,190,180,0.7)",
    "unit": "sq ft", "rate": 90, "labour_rate": 30, "for": SURFACES},

    {"id": 5, "name": "Metal railing", "color": "rgba(80,80,90,0.7)",
    "unit": "running ft", "rate": 700, "labour_rate": 150, "for": ["Railing"]},
]

@app.get("/api/materials")
def get_materials():
    return MATERIALS

class Point(BaseModel):
    x: float
    y: float


class Region(BaseModel):
    id: int
    type: str
    points: list[Point]

class MeasureRequest(BaseModel):
    reference: list[Point] = Field(min_length=2, max_length=2)
    feet: float = Field(gt=0)
    regions: list[Region]


@app.post("/api/measure")
def measure(data: MeasureRequest):
    a, b = [(p.x, p.y) for p in data.reference]
    if a == b:
        raise HTTPException(status_code=400, detail="Reference points are the same")
    scale = data.feet / dist(a, b)

    results = {}
    for r in data.regions:
        pts = [(p.x, p.y) for p in r.points]
        if r.type == "Railing":
            results[r.id] = f"{line_length(pts) * scale:.1f} running ft"
        else:
            results[r.id] = f"{polygon_area(pts) * scale**2:.1f} sq ft"
    return results

