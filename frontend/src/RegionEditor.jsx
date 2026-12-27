import { useEffect, useState } from "react"
import { Stage, Layer, Image, Line, Circle } from "react-konva"

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"
const TYPES = ["Main wall", "Window", "Balcony", "Pillar", "Railing", "Parapet wall", "Gate area", "Roof edge"]

function RegionEditor({ imageUrl, filename, saved, step, setStep }) {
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
  const [rates, setRates] = useState(saved?.rates || {})
  const [selected, setSelected] = useState(null)
  const [category, setCategory] = useState("All")

  useEffect(() => {
    const img = new window.Image()
    img.onload = () => setPhoto(img)
    img.src = imageUrl
  }, [imageUrl])

  useEffect(() => {
    fetch(API + "/api/materials").then((r) => r.json()).then(setMaterials)
  }, [])

  if (!photo) return <p>Loading...</p>

  const stageWidth = Math.min(1040, window.innerWidth - 110)   
  const scale = stageWidth / photo.width                       
  const flat = (list) => list.flatMap((p) => [p.x, p.y])
  const materialOf = (r) => materials.find((m) => m.id === r.materialId)
  const current = regions.find((r) => r.id === selected)
  const categories = ["All", ...new Set(materials.map((m) => m.category))]

  function clearResults() {
    setSizes({}); setResult(null); setPreview(""); setProjectId(null)
  }

  function handleClick(event) {
    if (step !== 3 || event.target.name() === "corner") return
    const pos = event.target.getStage().getPointerPosition()
    setPoints([...points, { x: pos.x / scale, y: pos.y / scale }])
  }

  function saveRegion() {
    if (points.length < (type === "Railing" ? 2 : 3)) return alert("Click more corners")
    setRegions([...regions, { id: Date.now(), type, points }])
    setPoints([])
    clearResults()
  }

  function updateRegion(id, changes) {
    setRegions(regions.map((r) => (r.id === id ? { ...r, ...changes } : r)))
    clearResults()
  }

  function movePoint(region, index, event) {
    const moved = { x: event.target.x(), y: event.target.y() }
    updateRegion(region.id, { points: region.points.map((p, i) => (i === index ? moved : p)) })
  }

  function changeType(region, newType) {
    if (newType !== "Railing" && region.points.length < 3) return alert("This shape needs 3 corners")
    updateRegion(region.id, { type: newType, materialId: undefined })
  }

  function saveReference() {
    if (points.length !== 2) return alert("Click exactly 2 points")
    setReference(points)
    setPoints([])
    clearResults()
  }

  function changeRate(id, field, value) {
    const item = { ...rates[id] }
    if (value === "") delete item[field]
    else item[field] = Number(value)
    setRates({ ...rates, [id]: item })
    clearResults()
  }

  async function post(path, body) {
    const response = await fetch(API + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
    if (!response.ok) {
      console.log(await response.text())
      return alert("Request failed. Check the Console.")
    }
    return response.json()
  }

  function projectData() {
    if (reference.length !== 2) return alert("Set the reference on screen 3")
    if (Number(feet) <= 0) return alert("Enter the width in feet")
    if (regions.length === 0) return alert("Save at least one region")
    return { reference, feet: Number(feet), regions, rates }
  }

  async function calculate(path, save) {
    const body = projectData()
    if (!body) return
    const data = await post(path, body)
    if (data) save(data)
  }

  async function makePreview() {
    if (!regions.some((r) => r.materialId)) return alert("Apply a material first")
    const data = await post("/api/preview", { image: filename, regions })
    if (data) setPreview(API + "/generated/" + data.filename)
  }

  async function saveProject() {
    if (!name.trim()) return alert("Type a project name")
    const body = projectData()
    if (!body) return
    const data = await post("/api/projects", { ...body, name, image: filename })
    if (data) setProjectId(data.id)
  }

  const selectedList = (
    <ul>
      {regions.filter((r) => r.type !== "Window").map((r) => (
        <li key={r.id}>{r.type}: {materialOf(r)?.name || "no material"}</li>
      ))}
    </ul>
  )

  const comparison = preview ? (
    <div style={{ display: "flex", gap: 10 }}>
      <div><h3>Before</h3><img src={imageUrl} alt="Before" width="340" /></div>
      <div><h3>After (concept)</h3><img src={preview} alt="After" width="340" /></div>
    </div>
  ) : (
    <button onClick={makePreview}>Generate preview</button>
  )

  const table = result && (
    <div style={{ overflowX: "auto" }}>
      <table border="1" cellPadding="4" style={{ borderCollapse: "collapse", fontSize: 13 }}>
        <thead>
          <tr>
            {["Section", "Material", "Area / length", "Quantity", "Wastage", "Coverage",
              "Material rate", "Labour rate", "Material cost", "Labour cost", "Total"]
              .map((h) => <th key={h}>{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {result.items.map((i) => (
            <tr key={i.id}>
              <td>{i.section}</td><td>{i.material}</td>
              <td>{i.size} {i.unit === "running ft" ? "ft" : "sq ft"}</td>
              <td>{i.quantity} {i.unit}</td><td>{Math.round(i.waste * 100)}%</td>
              <td>{i.coverage}</td><td>₹{i.rate}</td><td>₹{i.labour_rate}</td>
              <td>₹{i.material_cost}</td><td>₹{i.labour_cost}</td><td>₹{i.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>Grand total: ₹{result.grand_total}</h3>
    </div>
  )

  return (
    <div>
      {step === 3 && (
        <div>
          <h2>Building Region Identification</h2>
          <p>Click the corners, then Save region. For the reference, click both edges of a door.</p>
          <select value={type} onChange={(e) => setType(e.target.value)}>
            {TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
          <button onClick={saveRegion}>Save region</button>
          <button onClick={() => setPoints(points.slice(0, -1))}>Undo point</button>
          <button onClick={saveReference}>Set reference</button>
          <input type="number" value={feet}
                 onChange={(e) => { setFeet(e.target.value); clearResults() }} /> ft
        </div>
      )}
      {step === 4 && (
        <div>
          <h2>Material Selection</h2>
          <p>Click a shape on the photo, then apply a material. Selected: <b>{current?.type || "none"}</b></p>
          {regions.filter((r) => r.type !== "Window").map((r, i) => (
  <button key={r.id} onClick={() => setSelected(r.id)}>
    {r.id === selected ? "✓ " : ""}{i + 1}. {r.type}
  </button>
))}
{regions.length === 0 && <p>No shapes yet. Click Back, draw a wall and press Save region.</p>}
        </div>
      )}

      {(step === 3 || step === 4) && (
        <Stage width={stageWidth} height={photo.height * scale} scaleX={scale} scaleY={scale} onClick={handleClick}>
          <Layer>
            <Image image={photo} />
            {regions.map((r) => (
              <Line key={r.id} points={flat(r.points)} closed={r.type !== "Railing"}
                    onClick={() => setSelected(r.id)}
                    fill={materialOf(r)?.color || "rgba(0,0,255,0.3)"}
                    stroke={r.id === selected ? "yellow" : "blue"}
                    strokeWidth={(r.type === "Railing" || r.id === selected ? 6 : 2) / scale} />
            ))}
            {step === 3 && regions.map((r) => r.points.map((p, i) => (
              <Circle key={r.id + "-" + i} name="corner" x={p.x} y={p.y} radius={6 / scale}
                      fill="white" stroke="blue" strokeWidth={2 / scale}
                      draggable onDragEnd={(e) => movePoint(r, i, e)} />
            )))}
            <Line points={flat(reference)} stroke="lime" strokeWidth={3 / scale} />
            <Line points={flat(points)} stroke="red" strokeWidth={2 / scale} />
            {points.map((p, i) => <Circle key={i} x={p.x} y={p.y} radius={5 / scale} fill="red" />)}
          </Layer>
        </Stage>
      )}

      {step === 3 && (
        <div>
          <ul>
            {regions.map((r) => (
              <li key={r.id}>
                <select value={r.type} onChange={(e) => changeType(r, e.target.value)}>
                  {TYPES.map((t) => <option key={t}>{t}</option>)}
                </select>
                {sizes[r.id]}
                <button onClick={() => { setRegions(regions.filter((x) => x.id !== r.id)); clearResults() }}>
                  Delete
                </button>
              </li>
            ))}
          </ul>
          <button onClick={() => calculate("/api/measure", setSizes)}>Calculate sizes</button>
          <button onClick={() => setStep(4)}>Continue</button>
        </div>
      )}

      {step === 4 && (
        <div>
          {categories.map((c) => (
            <button key={c} disabled={c === category} onClick={() => setCategory(c)}>{c}</button>
          ))}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
            {materials.filter((m) => category === "All" || m.category === category).map((m) => (
              <div key={m.id} style={{ border: "1px solid #ccc", borderRadius: 8, padding: 10 }}>
                <div style={{ height: 40, background: m.color }} />
                <b>{m.name}</b>
                <p>{m.category}: {m.description}</p>
                <p>₹{m.rate} per {m.unit}</p>
                <p>Coverage: {m.coverage || 1} {m.unit === "running ft" ? "ft" : "sq ft"} per {m.unit}</p>
                <button disabled={!current || !m.for.includes(current.type)}
                        onClick={() => updateRegion(current.id, { materialId: m.id })}>
                  Apply Material
                </button>
              </div>
            ))}
          </div>
          <button onClick={() => setStep(5)}>Continue</button>
        </div>
      )}

      {step === 5 && (
        <div>
          <h2>Renovation Preview</h2>
          {comparison}
          <h3>Selected materials</h3>
          {selectedList}
          <button onClick={() => setStep(4)}>Change materials</button>
          <button onClick={() => setStep(6)}>Continue</button>
        </div>
      )}

      {step === 6 && (
        <div>
          <h2>Estimation</h2>
          {materials.filter((m) => regions.some((r) => r.materialId === m.id)).map((m) => (
            <div key={m.id}>
              <b>{m.name}: </b>
              {["rate", "labour_rate", "coverage", "coats", "waste"].map((field) => (
                <label key={field}>
                  {field}
                  <input type="number" min="0" step="any" style={{ width: 70 }}
                         placeholder={m[field] ?? (field === "waste" ? 0.1 : 1)}
                         value={rates[m.id]?.[field] ?? ""}
                         onChange={(e) => changeRate(m.id, field, e.target.value)} />
                </label>
              ))}
            </div>
          ))}
          <button onClick={() => calculate("/api/estimate", setResult)}>Estimate cost</button>
          {table}
          <button onClick={() => setStep(7)}>Continue</button>
        </div>
      )}

      {step === 7 && (
        <div>
          <h2>Final Report</h2>
          <p>Project: {name || "not named"} | Reference: {feet} ft | Regions: {regions.length}</p>
          {comparison}
          <h3>Selected materials</h3>
          {selectedList}
          <h3>Areas, quantities and costs</h3>
          {table || <p>Go to screen 6 and click Estimate cost.</p>}
          <input placeholder="Project name" value={name} onChange={(e) => setName(e.target.value)} />
          <button onClick={saveProject}>Save project</button>
          {projectId ? (
            <a href={API + "/api/projects/" + projectId + "/report"}><button>Download PDF</button></a>
          ) : (
            <p>Save the project to enable Download PDF.</p>
          )}
        </div>
      )}
    </div>
  )
}

export default RegionEditor