import { useEffect, useState } from "react"
import { Stage, Layer, Image, Line, Circle } from "react-konva"

function RegionEditor({ imageUrl }) {
  const [photo, setPhoto] = useState(null)
  const [points, setPoints] = useState([])
  const [regions, setRegions] = useState([])
  const [type, setType] = useState("Main wall")
  const [materials, setMaterials] = useState([])

  useEffect(() => {
    const img = new window.Image()
    img.onload = () => setPhoto(img)
    img.src = imageUrl
  }, [imageUrl])

  useEffect(() => {
  fetch("http://127.0.0.1:8000/api/materials")
    .then((response) => response.json())
    .then(setMaterials)
}, [])

  if (!photo) return <p>Loading...</p>

  const scale = 700 / photo.width
  const flat = (list) => list.flatMap((p) => [p.x, p.y])

  function handleClick(event) {
    const pos = event.target.getStage().getPointerPosition()
    setPoints([...points, { x: pos.x / scale, y: pos.y / scale }])
  }

  function saveRegion() {
    if (points.length < 3) return
    setRegions([...regions, { id: Date.now(), type, points }])
    setPoints([])
  }

  function chooseMaterial(regionId, materialId) {
  setRegions(regions.map((r) =>
    r.id === regionId ? { ...r, materialId: Number(materialId) } : r
  ))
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

      <Stage width={700} height={photo.height * scale}
             scaleX={scale} scaleY={scale} onClick={handleClick}>
        <Layer>
          <Image image={photo} />
          {regions.map((r) => (
            <Line key={r.id} points={flat(r.points)} closed
                  fill={materials.find((m) => m.id === r.materialId)?.color || "rgba(0,0,255,0.3)"} />
          ))}
          <Line points={flat(points)} closed={points.length > 2}
                stroke="red" strokeWidth={2 / scale} />
          {points.map((p, i) => (
            <Circle key={i} x={p.x} y={p.y} radius={5 / scale} fill="red" />
          ))}
        </Layer>
      </Stage>

      <ul>
  {regions.map((r) => (
    <li key={r.id}>
      {r.type}
      {r.type !== "Window" && (
        <select value={r.materialId || ""}
                onChange={(e) => chooseMaterial(r.id, e.target.value)}>
          <option value="">Choose material</option>
          {materials.filter((m) => m.for.includes(r.type)).map((m) => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </select>
      )}
      <button onClick={() => setRegions(regions.filter((x) => x.id !== r.id))}>
        Delete
      </button>
    </li>
  ))}
</ul>
    </div>
  )
}

export default RegionEditor