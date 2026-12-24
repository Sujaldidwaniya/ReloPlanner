from fastapi import FastAPI

app=FastAPI()

@app.get("/")
def hello():
    return {"output":"backend running"}