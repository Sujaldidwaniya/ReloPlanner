from fastapi import FastAPI,File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image
from pydantic import BaseModel, Field
from math import dist
from app.database import save_project,list_project,get_project,delete_project
from fastapi.staticfiles import StaticFiles
from app.redesign import make_preview
from fastapi.responses import FileResponse
from app.report import make_report
import os

from app.calc import polygon_area, line_length,estimate_item




import shutil
import uuid
from pathlib import Path

app=FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", os.getenv("FRONTEND_URL", "")],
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


SURFACES = ["Main wall", "Balcony", "Pillar", "Parapet wall", "Gate area", "Roof edge"]


def material(id, name, category, description, unit, rate, labour, color, used_on=SURFACES, **extra):
    return {"id": id, "name": name, "category": category, "description": description,
            "unit": unit, "rate": rate, "labour_rate": labour, "color": color,
            "for": used_on, **extra}


MATERIALS = [
    material(1, "Exterior paint", "Paint", "Weatherproof wall paint", "litre", 350, 20,
             "rgba(230,200,150,0.6)", coats=2, coverage=100),
    material(2, "Stone cladding", "Stone cladding", "Natural-look stone", "sq ft", 180, 50,
             "rgba(120,110,100,0.7)"),
    material(3, "Glass railing", "Glass railing", "Tempered glass", "running ft", 1200, 200,
             "rgba(150,210,230,0.5)", ["Railing"], waste=0),
    material(4, "Texture finish", "Texture finish", "Textured exterior coat", "sq ft", 90, 30,
             "rgba(190,190,180,0.7)"),
    material(5, "Metal railing", "Metal railing", "Metal safety railing", "running ft", 700, 150,
             "rgba(80,80,90,0.7)", ["Railing"], waste=0),
    material(6, "Wall tiles", "Tiles", "Exterior wall tiles", "sq ft", 120, 40,
             "rgba(180,110,80,0.7)"),
    material(7, "Decorative panels", "Panels", "Exterior panels", "sq ft", 220, 60,
             "rgba(130,90,60,0.7)"),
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

class Rate(BaseModel):
    rate: float | None = Field(None, ge=0)
    labour_rate: float | None = Field(None, ge=0)
    coverage: float | None = Field(None, gt=0)
    coats: int | None = Field(None, ge=1)
    waste: float | None = Field(None, ge=0, le=1)

class MeasureRequest(BaseModel):
    reference: list[Point] = Field(min_length=2, max_length=2)
    feet: float = Field(gt=0)
    regions: list[Region]
    rates: dict[int, Rate] = {}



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
        if m["id"] in data.rates:
            m = {**m, **data.rates[m["id"]].model_dump(exclude_none=True)}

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


@app.delete("/api/projects/{project_id}")     
def remove_project(project_id: int):
    if delete_project(project_id) == 0:       
        raise HTTPException(status_code=404, detail="Project not found")
    return {"deleted": project_id}           