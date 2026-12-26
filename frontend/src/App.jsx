import { useEffect, useState } from "react"
import RegionEditor from "./RegionEditor"

const API = "http://127.0.0.1:8000"
const PATHS = ["dashboard", "upload", "regions", "materials", "preview", "estimate", "report"]

const stepFromUrl = () => Math.max(PATHS.indexOf(window.location.hash.slice(2)), 0) + 1

function App() {
  const [step, setCurrentStep] = useState(stepFromUrl)
  const [image, setImage] = useState(null)
  const [filename, setFilename] = useState("")
  const [saved, setSaved] = useState(null)
  const [message, setMessage] = useState("")
  const [projects, setProjects] = useState([])

  function setStep(number) {
    window.location.hash = "/" + PATHS[number - 1]
  }

  useEffect(() => {
    const onChange = () => setCurrentStep(stepFromUrl())
    window.addEventListener("hashchange", onChange)
    return () => window.removeEventListener("hashchange", onChange)
  }, [])

  useEffect(() => {
    if (step >= 3 && !filename) setStep(1)
  }, [step, filename])

  useEffect(() => {
    if (step !== 1) return
    fetch(API + "/api/projects")
      .then((response) => response.json())
      .then(setProjects)
      .catch(() => setMessage("Cannot reach the backend"))
  }, [step])

  function newProject() {
    setImage(null)
    setFilename("")
    setSaved(null)
    setMessage("")
    setStep(2)
  }

  async function handleFile(event) {
    const file = event.target.files[0]
    if (!file) return
    setSaved(null)
    setFilename("")
    setMessage("Checking image...")
    setImage(URL.createObjectURL(file))

    const formData = new FormData()
    formData.append("file", file)
    try {
      const response = await fetch(API + "/api/projects/upload", { method: "POST", body: formData })
      const data = await response.json()
      if (response.ok) setFilename(data.filename)
      setMessage(response.ok ? "Image is good. Click Continue." : data.detail)
    } catch {
      setMessage("Cannot reach the backend")
    }
  }

  async function openProject(id) {
    const response = await fetch(API + "/api/projects/" + id)
    if (!response.ok) return alert("Project not found")
    const data = await response.json()
    setSaved(data)
    setFilename(data.image)
    setImage(API + "/uploads/" + data.image)
    setStep(3)
  }

  return (
    <div>
      <h1>Exterior Renovation Planner</h1>
      {step > 1 && <button onClick={() => setStep(1)}>Dashboard</button>}
      {step > 2 && <button onClick={() => setStep(step - 1)}>Back</button>}

      {step === 1 && (
        <div>
          <h2>Dashboard</h2>
          <p>See how your house could look and what it may cost.</p>
          <p>Upload a photo, mark the areas, choose materials, then download your report.</p>
          <button onClick={newProject}>Create New Project</button>
          <h3>Saved projects</h3>
          <p>{message}</p>
          {projects.length === 0 && <p>No saved projects yet.</p>}
          {projects.map((p) => (
            <button key={p.id} onClick={() => openProject(p.id)}>{p.id}. {p.name}</button>
          ))}
        </div>
      )}

      {step === 2 && (
        <div>
          <h2>Upload House Image</h2>
          <p>JPG or PNG, at least 600 × 400. Use a clear front photo.</p>
          <input type="file" accept="image/png, image/jpeg" onChange={handleFile} />
          <p>{message}</p>
          {image && <img src={image} alt="Your house" width="500" />}
          <br />
          <button onClick={() => setStep(3)} disabled={!filename}>Continue</button>
        </div>
      )}

      {filename && image && (
        <div style={{ display: step >= 3 ? "block" : "none" }}>
          <RegionEditor key={saved ? saved.id : image} imageUrl={image} filename={filename}
                        saved={saved} step={step} setStep={setStep} />
        </div>
      )}
    </div>
  )
}

export default App