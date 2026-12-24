from fastapi import FastAPI,File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image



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
