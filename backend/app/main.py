from fastapi import FastAPI,File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image
from pydantic import BaseModel, Field
from math import dist
from app.database import save_project,list_project,get_project
from fastapi.staticfiles import StaticFiles
from app.redesign import make_preview
from fastapi.responses import FileResponse
from app.report import make_report

from app.calc import polygon_area, line_length,estimate_item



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
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")
GENERATED_DIR = Path("generated")
GENERATED_DIR.mkdir(exist_ok=True)
app.mount("/generated", StaticFiles(directory="generated"), name="generated")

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
     "unit": "litre", "rate": 350, "labour_rate": 20, "for": SURFACES,
     "coats": 2, "coverage": 100},

    {"id": 2, "name": "Stone cladding", "color": "rgba(120,110,100,0.7)",
     "unit": "sq ft", "rate": 180, "labour_rate": 50, "for": SURFACES},

    {"id": 3, "name": "Glass railing", "color": "rgba(150,210,230,0.5)",
     "unit": "running ft", "rate": 1200, "labour_rate": 200, "for": ["Railing"],
     "waste": 0},

    {"id": 4, "name": "Texture finish", "color": "rgba(190,190,180,0.7)",
     "unit": "sq ft", "rate": 90, "labour_rate": 30, "for": SURFACES},
     
    {"id": 5, "name": "Metal railing", "color": "rgba(80,80,90,0.7)",
     "unit": "running ft", "rate": 700, "labour_rate": 150, "for": ["Railing"],
     "waste": 0},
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
    materialId: int | None = None

class MeasureRequest(BaseModel):
    reference: list[Point] = Field(min_length=2, max_length=2)
    feet: float = Field(gt=0)
    regions: list[Region]

def get_scale(data):
    a, b = [(p.x, p.y) for p in data.reference]
    if a == b:
        raise HTTPException(status_code=400, detail="Reference points are the same")
    return data.feet / dist(a, b)

def is_inside(point, polygon):
    x, y = point
    inside = False
    for i in range(len(polygon)):
        x1, y1 = polygon[i - 1]
        x2, y2 = polygon[i]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            inside = not inside
    return inside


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

@app.post("/api/estimate")
def estimate(data: MeasureRequest):
    scale = get_scale(data)
    windows = [[(p.x, p.y) for p in r.points]
               for r in data.regions if r.type == "Window"]
    items = []

    for r in data.regions:
        m = next((m for m in MATERIALS if m["id"] == r.materialId), None)
        if m is None:
            continue

        pts = [(p.x, p.y) for p in r.points]
        if r.type == "Railing":
            size = line_length(pts) * scale
        else:
            area = polygon_area(pts)
            for w in windows:
                center = (sum(x for x, y in w) / len(w),
                          sum(y for x, y in w) / len(w))
                if is_inside(center, pts):
                    area -= polygon_area(w)
            size = max(area, 0) * scale**2

        items.append({"id": r.id, "section": r.type, "material": m["name"],
                      "unit": m["unit"], **estimate_item(size, m)})

    return {"items": items, "grand_total": sum(i["total"] for i in items)}



class Projectrequest(MeasureRequest):
    name:str =Field(min_length=1)
    image:str

@app.post("/api/projects")
def create_project(project:Projectrequest):
    data=project.model_dump()
    data["estimate"]=estimate(project)
    return {"id":save_project(project.name,data)}

@app.get("/api/projects")
def all_projects():
    return list_project()

@app.get("/api/projects/{project_id}")
def one_project(project_id:int):
    project=get_project(project_id)
    if project is None:
        raise HTTPException(status_code=404,details="Project not found")
    return project

class PreviewRequest(BaseModel):
    image: str
    regions: list[Region]


@app.post("/api/preview")
def preview(data: PreviewRequest):
    photo_path = UPLOAD_DIR / Path(data.image).name
    if not photo_path.is_file():
        raise HTTPException(status_code=404, detail="Photo not found")

    new_name = uuid.uuid4().hex + ".jpg"
    regions = [r.model_dump() for r in data.regions]
    make_preview(photo_path, regions, MATERIALS, GENERATED_DIR / new_name)
    return {"filename": new_name}


REPORT_DIR = Path("reports")
REPORT_DIR.mkdir(exist_ok=True)


@app.get("/api/projects/{project_id}/report")
def download_report(project_id: int):
    project = get_project(project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")

    photo_path = UPLOAD_DIR / Path(project["image"]).name
    if not photo_path.is_file():
        raise HTTPException(status_code=404, detail="Photo not found")

    preview_path = REPORT_DIR / f"preview_{project_id}.jpg"
    make_preview(photo_path, project["regions"], MATERIALS, preview_path)

    pdf_path = REPORT_DIR / f"report_{project_id}.pdf"
    make_report(project, photo_path, preview_path, str(pdf_path))
    return FileResponse(pdf_path, media_type="application/pdf", filename=pdf_path.name)

