import * as T from 'three'
import parts from './parts.json' with {type:'json'}

// Blender parts are stored in metres around their joint or stand origin.
export function part(name){
 const [positions,faces]=parts[name]
 const mesh=new T.BufferGeometry()
 mesh.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 mesh.setIndex(faces)
 mesh.computeVertexNormals()
 return mesh
}
