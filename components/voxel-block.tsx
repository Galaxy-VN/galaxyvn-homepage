import { useState, useEffect, useRef, useCallback } from "react";
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { loadGLTFModel } from '../lib/model'
import { BlockSpinner, BlockContainer } from './voxel-block-loader'

function easeOutCirc(x: number): number {
    return Math.sqrt(1 - Math.pow(x - 1, 4))
}

const VoxelBlock = () => {
    const refContainer = useRef<HTMLDivElement>(null)
    const [ loading, setLoading ] = useState(true)
    const refRenderer = useRef<THREE.WebGLRenderer | null>(null)
    const urlGalaxyGLB = '/galaxy.glb'

    const handleWindowResize = useCallback(() => {
        const renderer = refRenderer.current
        const container = refContainer.current
        if (container && renderer) {
            const scW = container.clientWidth
            const scH = container.clientHeight

            renderer.setSize(scW, scH)
        }
    }, [])

    useEffect(() => {
        const container = refContainer.current
        if (!container) {
            return
        }

        const scW = container.clientWidth
        const scH = container.clientHeight

        let renderer: THREE.WebGLRenderer
        try {
            renderer = new THREE.WebGLRenderer({
                antialias: true,
                alpha: true
            })
        } catch {
            // shortcut: no WebGL (headless/VM/blocked GPU) → skip the 3D block instead of crashing the page
            setLoading(false)
            return
        }
        renderer.setPixelRatio(window.devicePixelRatio)
        renderer.setSize(scW, scH)
        renderer.outputColorSpace = THREE.SRGBColorSpace
        container.appendChild(renderer.domElement)
        refRenderer.current = renderer
        const scene = new THREE.Scene()

        const target = new THREE.Vector3(0, 0.3, 0)
        const initialCameraPosition = new THREE.Vector3(
            20 * Math.sin(0.2 * Math.PI),
            10,
            20 * Math.cos(0.2 * Math.PI)
        )
        // 640 -> 240
        // 8   -> 6
        const scale = scH * 0.001 + 2.8
        const camera = new THREE.OrthographicCamera(
            -scale,
            scale,
            scale,
            -scale,
            0.01,
            50000
        )
        camera.position.copy(initialCameraPosition)
        camera.lookAt(target)

        // Cool ambient fill keeps the shadow side readable; the warm key light
        // and violet rim light give the low-poly planet its depth.
        const ambientLight = new THREE.AmbientLight(0xbfc4ff, 0.9)
        scene.add(ambientLight)

        const keyLight = new THREE.DirectionalLight(0xfff1e0, 2.6)
        keyLight.position.set(-5, 7, 6)
        scene.add(keyLight)

        const rimLight = new THREE.DirectionalLight(0x8a6bff, 1.6)
        rimLight.position.set(5, -3, -6)
        scene.add(rimLight)

        const controls = new OrbitControls(camera, renderer.domElement)
        controls.autoRotate = true
        controls.target.copy(target)

        let req = 0
        let frame = 0
        const animate = () => {
            req = requestAnimationFrame(animate)

            frame = frame <= 100 ? frame + 1 : frame

            if (frame <= 100) {
                const p = initialCameraPosition
                const rotSpeed = -easeOutCirc(frame / 120) * Math.PI * 20

                camera.position.y = 10
                camera.position.x =
                    p.x * Math.cos(rotSpeed) + p.z * Math.sin(rotSpeed)
                camera.position.z =
                    p.z * Math.cos(rotSpeed) - p.x * Math.sin(rotSpeed)
                camera.lookAt(target)
            } else {
                controls.update()
            }

            renderer.render(scene, camera)
        }

        let cancelled = false

        loadGLTFModel(scene, urlGalaxyGLB, {
            receiveShadow: false,
            castShadow: false
        }).then(() => {
            if (cancelled) {
                return
            }
            animate()
            setLoading(false)
        }).catch((error: unknown) => {
            console.error('Failed to load the 3D model', error)
            if (!cancelled) {
                setLoading(false)
            }
        })

        return () => {
            cancelled = true
            cancelAnimationFrame(req)
            controls.dispose()
            renderer.domElement.remove()
            renderer.dispose()
            refRenderer.current = null
        }
    }, [])

    useEffect(() => {
        window.addEventListener('resize', handleWindowResize, false)
        return () => {
            window.removeEventListener('resize', handleWindowResize, false)
        }
    }, [handleWindowResize])

    return (
        <BlockContainer ref={refContainer}>{loading && <BlockSpinner />}</BlockContainer>
    )
}

export default VoxelBlock
