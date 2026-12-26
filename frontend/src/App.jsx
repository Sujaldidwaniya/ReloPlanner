import { useState } from "react"
import RegionEditor from "./RegionEditor"

const API = "http://127.0.0.1:8000"

function App() {
  const [image, setImage] = useState(null)          // photo address
  const [message, setMessage] = useState("")        // upload message
  const [filename, setFilename] = useState("")      // photo's saved name
  const [projects, setProjects] = useState([])      // list of saved houses
  const [saved, setSaved] = useState(null)          // the opened house

  async function handleFile(event) {
    const file = event.target.files[0]
    if (!file) return
    setSaved(null)                                  // this is a new house
    setFilename("")
    setImage(URL.createObjectURL(file))

    const formData = new FormData()
    formData.append("file", file)
    try {
      const response = await fetch(API + "/api/projects/upload", { method: "POST", body: formData })
      const data = await response.json()
      if (response.ok) setFilename(data.filename)
      setMessage(response.ok ? "Uploaded" : data.detail)
    } catch {
      setMessage("Cannot reach the backend")
    }
  }

  async function showProjects() {
    const response = await fetch(API + "/api/projects")          // ask for the list
    setProjects(await response.json())
  }

  async function openProject(id) {
    const response = await fetch(API + "/api/projects/" + id)    // ask for one house
    if (!response.ok) return alert("Project not found")
    const data = await response.json()
    setSaved(data)                                  // keep its details
    setFilename(data.image)
    setImage(API + "/uploads/" + data.image)        // show its photo
    setMessage("Opened " + data.name)
  }

  return (
    <div>
      <h1>Upload your house photo</h1>
      <input type="file" accept="image/png, image/jpeg" onChange={handleFile} />
      <button onClick={showProjects}>Show saved projects</button>
      {projects.map((p) => (
        <button key={p.id} onClick={() => openProject(p.id)}>{p.id}. {p.name}</button>
      ))}
      <p>{message}</p>
      {image && (
        <RegionEditor key={saved ? saved.id : image} imageUrl={image}
                      filename={filename} saved={saved} />
      )}
    </div>
  )
}

export default App