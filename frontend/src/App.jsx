import { useState } from "react"
import RegionEditor from "./RegionEditor"

function App() {
  const [image, setImage] = useState(null)
  const [message,setmessage]=useState("")
  

  async function handleFile(event) {
    const file = event.target.files[0]
    if (!file) return
    setImage(URL.createObjectURL(file))

    const formData = new FormData()
    formData.append("file", file)


    try{
      const response =await fetch("http://127.0.0.1:8000/api/projects/upload",{
        method:"POST",
        body:formData,
      })
      const data= await response.json()
      setmessage(response.ok? "Saved as" + data.filename: data.detail)
    }
    catch {
      setmessage("can't reach to the backend")
    }
  }

  return (
    <div>
      <h1>Upload your house photo</h1>
      <input type="file" accept="image/png, image/jpeg" onChange={handleFile} />
      <p>{message}</p>
      {image && <RegionEditor key={image} imageUrl={image} />}
    </div>
  )
  
}

export default App

