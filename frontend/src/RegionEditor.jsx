import { useEffect, useState } from "react"
import { Stage, Layer, Image, Line, Circle } from "react-konva"

const API = "http://127.0.0.1:8000"

function RegionEditor({ imageUrl,filename,saved }) {
  const [photo, setPhoto] = useState(null)
  const [points, setPoints] = useState([])
  const [regions, setRegions] = useState(saved?.regions || [])
  const [type, setType] = useState("Main wall")
  const [materials, setMaterials] = useState([])
  const [reference, setReference] = useState(saved?.reference || [])
  const [feet, setFeet] = useState(saved?.feet || 3)
  const [sizes, setSizes] = useState({})
  const [result, setResult] = useState(saved?.estimate || null)
  const [name, setName] = useState(saved?.name || "")
  const [preview, setPreview] = useState("")
  const [projectId, setProjectId] = useState(saved?.id || null)

  useEffect(() => {
    const img = new window.Image()
    img.onload = () => setPhoto(img)
    img.src = imageUrl
  }, [imageUrl])

  useEffect(() => {
    fetch(API + "/api/materials")
      .then((response) => response.json())
      .then(setMaterials)
  }, [])

  if (!photo) return <p>Loading...</p>

  const scale = 700 / photo.width
  const flat = (list) => list.flatMap((p) => [p.x, p.y])
  const colorOf = (r) => materials.find((m) => m.id === r.materialId)?.color

  function clearResults() {
    setSizes({})
    setResult(null)
    setPreview("")
    setProjectId(null)
  }

  function handleClick(event) {
    const pos = event.target.getStage().getPointerPosition()
    setPoints([...points, { x: pos.x / scale, y: pos.y / scale }])
  }

  function saveRegion() {
    if (points.length < (type === "Railing" ? 2 : 3)) return
    setRegions([...regions, { id: Date.now(), type, points }])
    setPoints([])
    clearResults()
  }

  function chooseMaterial(regionId, materialId) {
    setRegions(regions.map((r) =>
      r.id === regionId ? { ...r, materialId: Number(materialId) } : r
    ))
    clearResults()
  }

  function deleteRegion(regionId) {
    setRegions(regions.filter((r) => r.id !== regionId))
    clearResults()
  }

  function saveReference() {
    if (points.length !== 2) return alert("Click exactly 2 points")
    setReference(points)
    setPoints([])
    clearResults()
  }

  async function send(path) {
    if (reference.length !== 2) return alert("First click 2 points, then press Set reference")
    if (Number(feet) <= 0) return alert("Enter the width in feet")
    if (regions.length === 0) return alert("Save at least one region")

    const response = await fetch(API + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference, feet: Number(feet), regions }),
    })
    if (!response.ok) return alert("Calculation failed. Check the backend terminal.")
    return response.json()
  }

  async function calculate() {
    const data = await send("/api/measure")
    if (data) setSizes(data)
  }

  async function estimateCost() {
    const data = await send("/api/estimate")
    if (data) setResult(data)
  }

    async function saveProject() {
    if (!name.trim()) return alert("Type a project name")
    if (!filename) return alert("Photo is not uploaded")
    if (reference.length !== 2) return alert("Set the reference first")
    if (Number(feet) <= 0) return alert("Enter the width in feet")

    const response = await fetch(API + "/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, image: filename, reference, feet: Number(feet), regions }),
    })
    if (!response.ok) {
      const error = await response.json()
      console.log(JSON.stringify(error.detail))
      return alert("Save failed. Check the Console.")
    }
    const data = await response.json()
    setProjectId(data.id)
    alert("Saved! Project id: " + data.id)
  }

async function makePreview() {
  if (!filename) return alert("Photo is not uploaded")
  if (!regions.some((r) => r.materialId)) return alert("Choose a material first")

  const response = await fetch(API + "/api/preview", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ image: filename, regions }),
  })
  if (!response.ok) return alert("Preview failed. Check the backend terminal.")
  const data = await response.json()
  setPreview(API + "/generated/" + data.filename)
}

  return (
    <div>
      <select value={type} onChange={(e) => setType(e.target.value)}>
        <option>Main wall</option>
        <option>Window</option>
        <option>Balcony</option>
        <option>Pillar</option>
        <option>Railing</option>
      </select>
      <button onClick={saveRegion}>Save region</button>
      <button onClick={() => setPoints(points.slice(0, -1))}>Undo point</button>
      <button onClick={saveReference}>Set reference</button>
      <input type="number" value={feet}
             onChange={(e) => { setFeet(e.target.value); clearResults() }} /> ft
      <button onClick={calculate}>Calculate sizes</button>
      <button onClick={estimateCost}>Estimate cost</button>
      <input placeholder="Project name" value={name}
       onChange={(e) => setName(e.target.value)} />
    <button onClick={saveProject}>Save project</button>
    <button onClick={makePreview}>Show preview</button>
    {projectId && (
  <a href={API + "/api/projects/" + projectId + "/report"}>
    <button>Download report</button>
  </a>
)}
    {preview && (
  <div style={{ display: "flex", gap: 10 }}>
    <div>
      <h3>Before</h3>
      <img src={imageUrl} alt="Before" width="340" />
    </div>
    <div>
      <h3>After (concept preview)</h3>
      <img src={preview} alt="After" width="340" />
    </div>
  </div>
)}

      <Stage width={700} height={photo.height * scale}
             scaleX={scale} scaleY={scale} onClick={handleClick}>
        <Layer>
          <Image image={photo} />
          {regions.map((r) => (
            <Line key={r.id} points={flat(r.points)} closed={r.type !== "Railing"}
                  fill={colorOf(r) || "rgba(0,0,255,0.3)"}
                  stroke={r.type === "Railing" ? colorOf(r) || "blue" : "blue"}
                  strokeWidth={(r.type === "Railing" ? 6 : 2) / scale} />
          ))}
          <Line points={flat(reference)} stroke="lime" strokeWidth={3 / scale} />
          <Line points={flat(points)} stroke="red" strokeWidth={2 / scale} />
          {points.map((p, i) => (
            <Circle key={i} x={p.x} y={p.y} radius={5 / scale} fill="red" />
          ))}
        </Layer>
      </Stage>

      <ul>
        {regions.map((r) => (
          <li key={r.id}>
            {r.type} {sizes[r.id]}
            {r.type !== "Window" && (
              <select value={r.materialId || ""}
                      onChange={(e) => chooseMaterial(r.id, e.target.value)}>
                <option value="">Choose material</option>
                {materials.filter((m) => m.for.includes(r.type)).map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            )}
            <button onClick={() => deleteRegion(r.id)}>Delete</button>
          </li>
        ))}
      </ul>

      {result && (
        <div>
          <h2>Cost estimate</h2>
          {result.items.map((i) => (
            <p key={i.id}>
              {i.section}, {i.material}: size {i.size}, quantity {i.quantity} {i.unit},
              material ₹{i.material_cost} + labour ₹{i.labour_cost} = ₹{i.total}
            </p>
          ))}
          <h3>Grand total: ₹{result.grand_total}</h3>
        </div>
      )}
    </div>
  )
}

export default RegionEditor