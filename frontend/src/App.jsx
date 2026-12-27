import { useEffect, useState } from "react"
import RegionEditor from "./RegionEditor"

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"
const PATHS = ["dashboard", "upload", "regions", "materials", "preview", "estimate", "report"]
const stepFromUrl = () => Math.max(PATHS.indexOf(window.location.hash.slice(2)), 0) + 1

const PAGES = {
  2: ["Upload your house", "Start with a clear front photo.", "Choose a JPG or PNG, then press Continue."],
  3: ["Mark your house", "Show the app where each part is.", "Click both edges of a door and press Set reference. Then click the corners of a wall and press Save region."],
  4: ["Choose materials", "Try paint, stone, tiles and more.", "Pick a shape, then press Apply Material."],
  5: ["See the new look", "Compare before and after.", "Press Generate preview."],
  6: ["Know the cost", "Sizes, quantities and prices.", "Change rates if needed, then press Estimate cost."],
  7: ["Get your report", "Save and share your project.", "Type a name, press Save project, then Download PDF."],
}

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
    const onChange = () => { setCurrentStep(stepFromUrl()); window.scrollTo(0, 0) }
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
    if (image && !window.confirm("Start a new project? Unsaved work will be lost.")) return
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
      setMessage(response.ok ? "Image is good. Press Continue." : data.detail)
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

  async function deleteProject(id) {
    if (!window.confirm("Delete this project?")) return
    const response = await fetch(API + "/api/projects/" + id, { method: "DELETE" })
    if (!response.ok) return alert("Delete failed")
    setProjects(projects.filter((p) => p.id !== id))
  }

  return (
    <div>
      <header>
        <div className="logo" onClick={() => setStep(1)}>Reno<span>Planner</span></div>
        <button onClick={newProject}>Create Project</button>
      </header>

      {step === 1 && (
        <main>
          <section className="banner">
            <div className="banner-text">
              <h1>Picture your house, refreshed.</h1>
              <p>Upload a photo, try materials on your walls and see an approximate cost.</p>
            </div>
          </section>

          <section className="steps">
            <div><b>1. Upload</b><p>Add a front photo of your house.</p></div>
            <div><b>2. Design</b><p>Mark areas, choose materials and preview.</p></div>
            <div><b>3. Report</b><p>Check the cost and download a PDF.</p></div>
          </section>

          <section className="card">
            <h2>Your saved projects</h2>
            <p>{message || (projects.length === 0 ? "No saved projects yet." : "Open a project to continue.")}</p>
            {projects.map((p) => (
              <div className="project" key={p.id}>
                <b>{p.name}</b>
                <div>
                  <button onClick={() => openProject(p.id)}>Open</button>
                  <button className="outline" onClick={() => deleteProject(p.id)}>Delete</button>
                </div>
              </div>
            ))}
          </section>
        </main>
      )}

      {step > 1 && (
        <div className="intro">
          <small>Step {step - 1} of 6</small>
          <h1>{PAGES[step][0]}</h1>
          <p>{PAGES[step][1]}</p>
          <div className="todo"><b>What to do:</b> {PAGES[step][2]}</div>
          <button className="outline" onClick={() => setStep(step - 1)}>Back</button>
        </div>
      )}

      {step === 2 && (
        <div className="card">
          <input type="file" accept="image/png, image/jpeg" onChange={handleFile} />
          <p>{message || "Minimum size 600 × 400."}</p>
          {image && <img src={image} alt="Your house" />}
          <br />
          <button onClick={() => setStep(3)} disabled={!filename}>Continue</button>
        </div>
      )}

      {filename && image && (
        <div className="card editor" style={{ display: step >= 3 ? "block" : "none" }}>
          <RegionEditor key={saved ? saved.id : image} imageUrl={image} filename={filename}
                        saved={saved} step={step} setStep={setStep} />
        </div>
      )}
    </div>
  )
}

export default App