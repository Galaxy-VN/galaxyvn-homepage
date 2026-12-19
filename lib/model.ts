import * as THREE from 'three'
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

type LoadGLTFOptions = {
    receiveShadow: boolean
    castShadow: boolean
}

export function loadGLTFModel(
    scene: THREE.Scene,
    glbPath: string,
    options: LoadGLTFOptions = { receiveShadow: true, castShadow: true }
): Promise<THREE.Group> {
    const { receiveShadow, castShadow } = options
    return new Promise((resolve, reject) => {
        const loader = new GLTFLoader()

        loader.load(
            glbPath,
            gltf => {
                const obj = gltf.scene
                obj.name = 'galaxy'
                obj.position.x = 0
                obj.position.y = 0
                obj.receiveShadow = receiveShadow
                obj.castShadow = castShadow
                scene.add(obj)

                obj.traverse(function (child) {
                    if (child instanceof THREE.Mesh) {
                        child.castShadow = castShadow
                        child.receiveShadow = receiveShadow
                    }
                })

                resolve(obj)
            },
            undefined,
            function (error) {
                reject(error)
            }
        )
    })
}
