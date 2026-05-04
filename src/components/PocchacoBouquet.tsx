import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
// Note: Depending on your exact bundler (Vite, Next.js, etc.), you might need to import from 'three/addons/...' instead.
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export default function VoxelBouquet() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!mountRef.current) return;

    // --- Device-Adaptive Config ---
    const isMobile = window.innerWidth < 768 || ('ontouchstart' in window);

    const config = {
      antialias: !isMobile,
      pixelRatio: isMobile ? Math.min(window.devicePixelRatio, 1.5) : Math.min(window.devicePixelRatio, 2),
      shadowsEnabled: !isMobile,
      shadowMapSize: isMobile ? 0 : 2048,
      totalFlowers: isMobile ? 25 : 55,
      totalFillers: isMobile ? 15 : 40,
      flowerSkipChance: isMobile ? 0.3 : 0.1,
      leafSkipChance: isMobile ? 0.4 : 0.2,
      useLambertMaterial: isMobile,
      enableBottomLight: !isMobile,
    };

    // --- Core Scene Setup ---
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xfff0f5, 30, 100);

    const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 5, 45);

    const renderer = new THREE.WebGLRenderer({ antialias: config.antialias, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(config.pixelRatio);
    renderer.shadowMap.enabled = config.shadowsEnabled;
    if (config.shadowsEnabled) {
      renderer.shadowMap.type = THREE.PCFShadowMap;
    }
    
    mountRef.current.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.minDistance = 20;
    controls.maxDistance = 80;
    controls.target.set(0, 2, 0);

    // --- Lighting ---
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.65);
    scene.add(ambientLight);

    const mainLight = new THREE.DirectionalLight(0xffffff, 0.8);
    mainLight.position.set(15, 25, 15);
    mainLight.castShadow = config.shadowsEnabled;
    if (config.shadowsEnabled) {
      mainLight.shadow.mapSize.width = config.shadowMapSize;
      mainLight.shadow.mapSize.height = config.shadowMapSize;
    }
    mainLight.shadow.camera.near = 0.5;
    mainLight.shadow.camera.far = 100;
    mainLight.shadow.camera.left = -25;
    mainLight.shadow.camera.right = 25;
    mainLight.shadow.camera.top = 25;
    mainLight.shadow.camera.bottom = -25;
    mainLight.shadow.bias = -0.001;
    scene.add(mainLight);

    const fillLight = new THREE.DirectionalLight(0xffd1dc, 0.4); // Soft pink fill
    fillLight.position.set(-15, 10, -15);
    scene.add(fillLight);

    if (config.enableBottomLight) {
      const bottomLight = new THREE.DirectionalLight(0xffffff, 0.3);
      bottomLight.position.set(0, -20, 0);
      scene.add(bottomLight);
    }

    // --- Voxel Generation Engine ---
    type VoxelData = { x: number; y: number; z: number; color: THREE.Color };
    const voxelMap = new Map<string, VoxelData>();
    
    function addVoxel(x: number, y: number, z: number, colorHex: number) {
        x = Math.round(x);
        y = Math.round(y);
        z = Math.round(z);
        const key = `${x},${y},${z}`;
        voxelMap.set(key, { x, y, z, color: new THREE.Color(colorHex) });
    }

    function drawSphere(cx: number, cy: number, cz: number, radius: number, colorHex: number, skipChance = 0) {
        const baseColor = new THREE.Color(colorHex);
        const hsl = { h: 0, s: 0, l: 0 };
        baseColor.getHSL(hsl);

        for (let x = -radius; x <= radius; x++) {
            for (let y = -radius; y <= radius; y++) {
                for (let z = -radius; z <= radius; z++) {
                    const dist = Math.sqrt(x*x + y*y + z*z);
                    if (dist <= radius) {
                        if (Math.random() >= skipChance) {
                            let l = hsl.l;
                            if (dist < radius - 1) l -= 0.05; // darken inner voxels
                            const finalColor = new THREE.Color().setHSL(hsl.h, hsl.s, l);
                            addVoxel(cx+x, cy+y, cz+z, finalColor.getHex());
                        }
                    }
                }
            }
        }
    }

    function drawStem(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, colorHex: number) {
        const dist = Math.sqrt((x2-x1)**2 + (y2-y1)**2 + (z2-z1)**2);
        const steps = Math.ceil(dist);
        for(let i=0; i<=steps; i++) {
            const t = i/steps;
            const curveY = Math.sin(t * Math.PI) * 1.5;
            addVoxel(x1 + (x2-x1)*t, y1 + (y2-y1)*t - curveY, z1 + (z2-z1)*t, colorHex);
        }
    }

    // --- Designing the Elements ---
    const colors = {
        vaseMain: 0xfdfbf7,
        vaseRibbon: 0xffb6c1,
        vaseShadow: 0xeae6df,
        stem: 0x90ee90,
        stemDark: 0x8fbc8f,
        puppyWhite: 0xffffff,
        puppyBlack: 0x222222,
        puppyBlush: 0xff99a8,
        pinks: [0xffb6c1, 0xffc0cb, 0xf8c8dc, 0xff99a8, 0xffd1dc, 0xefbbcc],
        whites: [0xffffff, 0xfdfbf7, 0xfcf9f2],
        yellow: 0xffdf70
    };

    function buildVase() {
        for(let y = -22; y <= -6; y++) {
            let r = 8;
            if (y < -18) r = 8 - (-18 - y) * 0.5;
            if (y > -10) r = 8 - (y - -10) * 0.5;

            for(let x = -r; x <= r; x++) {
                for(let z = -r; z <= r; z++) {
                    const dist = Math.sqrt(x*x + z*z);
                    if (dist <= r && dist > r-2) {
                        const isRib = (Math.floor(Math.atan2(z, x) * 6) % 2 === 0);
                        addVoxel(x, y, z, isRib ? colors.vaseMain : colors.vaseShadow);
                    } else if (dist <= r-2 && y === -22) {
                        addVoxel(x, y, z, colors.vaseMain);
                    }
                }
            }
        }

        for(let y = -7; y <= -4; y++) {
            for(let x = -8; x <= 8; x++) {
                for(let z = -8; z <= 8; z++) {
                    const dist = Math.sqrt(x*x + z*z);
                    if (dist <= 7.5 && dist > 5.5) addVoxel(x, y, z, colors.vaseRibbon);
                }
            }
        }

        for(let x = -4; x <= 4; x++) {
            for(let y = -9; y <= -4; y++) {
                if (Math.abs(x) > 1 && Math.abs(x) < 5) {
                    addVoxel(x, y, 7.5, colors.vaseRibbon); 
                    if(Math.abs(x)===4 || y===-9 || y===-4) addVoxel(x, y, 8, colors.pinks[3]);
                }
            }
        }
        
        addVoxel(0, -6, 7.5, colors.pinks[3]);
        addVoxel(0, -7, 7.5, colors.pinks[3]);
        addVoxel(0, -6, 8.5, colors.pinks[3]);
        addVoxel(0, -7, 8.5, colors.pinks[3]);
    }

    function buildPuppy(px: number, py: number, pz: number) {
        for(let x=-4; x<=4; x++) {
            for(let y=-3; y<=3; y++) {
                for(let z=-3; z<=3; z++) {
                    if (Math.abs(x)===4 && Math.abs(y)===3) continue;
                    addVoxel(px+x, py+y, pz+z, colors.puppyWhite);
                }
            }
        }
        
        for(let x=-2; x<=2; x++) {
            for(let y=-2; y<=0; y++) addVoxel(px+x, py+y, pz+4, colors.puppyWhite);
        }
        
        addVoxel(px, py-0.5, pz+4.5, colors.puppyBlack); 
        addVoxel(px-2, py+1, pz+3.5, colors.puppyBlack); 
        addVoxel(px+2, py+1, pz+3.5, colors.puppyBlack); 
        
        addVoxel(px-3.5, py-1, pz+3.5, colors.puppyBlush);
        addVoxel(px+3.5, py-1, pz+3.5, colors.puppyBlush);

        for(let x=-6; x<=-4; x++) { 
            for(let y=-4; y<=1; y++) {
                for(let z=-1; z<=2; z++) addVoxel(px+x, py+y, pz+z, colors.puppyBlack);
            }
        }
        for(let x=4; x<=6; x++) { 
            for(let y=-4; y<=1; y++) {
                for(let z=-1; z<=2; z++) addVoxel(px+x, py+y, pz+z, colors.puppyBlack);
            }
        }

        for(let x=-3; x<=3; x++) {
            for(let y=-7; y<-3; y++) {
                for(let z=-2; z<=3; z++) addVoxel(px+x, py+y, pz+z, colors.puppyWhite);
            }
        }
        
        for(let x=-3; x<=-1; x++) {
            addVoxel(px+x, py-6, pz+4, colors.puppyWhite);
            addVoxel(px+x, py-6, pz+5, colors.puppyWhite);
        }
        for(let x=1; x<=3; x++) {
            addVoxel(px+x, py-6, pz+4, colors.puppyWhite);
            addVoxel(px+x, py-6, pz+5, colors.puppyWhite);
        }
    }

    function buildBouquet() {
        buildVase();

        const totalFlowers = config.totalFlowers;
        for(let i=0; i<totalFlowers; i++) {
            const phi = Math.random() * Math.PI * 2;
            const theta = Math.random() * Math.PI * 0.45;
            const r = 7 + Math.random() * 12;

            const cx = r * Math.sin(theta) * Math.cos(phi);
            const cy = r * Math.cos(theta) - 1; 
            const cz = r * Math.sin(theta) * Math.sin(phi);

            if (cx > -7 && cx < 7 && cy > -4 && cy < 10 && cz > 0) continue; 

            drawStem(0, -10, 0, cx, cy, cz, Math.random() > 0.5 ? colors.stem : colors.stemDark);
            
            if (Math.random() > 0.4) {
                const lx = cx * 0.6;
                const ly = cy * 0.6 - 5;
                const lz = cz * 0.6;
                drawSphere(lx + (Math.random()-0.5)*3, ly, lz + (Math.random()-0.5)*3, 1.5, colors.stem, config.leafSkipChance);
            }

            const isWhite = Math.random() > 0.65;
            const palette = isWhite ? colors.whites : colors.pinks;
            const col = palette[Math.floor(Math.random() * palette.length)];
            const radius = 1.5 + Math.random() * 2.5;
            
            if (Math.random() < 0.1) {
                drawSphere(cx, cy, cz, 1.5, colors.pinks[2]);
                continue;
            }

            drawSphere(cx, cy, cz, radius, col, config.flowerSkipChance);

            if (isWhite && radius > 2.5) {
                addVoxel(cx, cy+radius, cz, colors.yellow);
                addVoxel(cx+1, cy+radius-1, cz, colors.yellow);
                addVoxel(cx-1, cy+radius-1, cz, colors.yellow);
                addVoxel(cx, cy+radius-1, cz+1, colors.yellow);
                addVoxel(cx, cy+radius-1, cz-1, colors.yellow);
            }
        }

        for(let i=0; i<config.totalFillers; i++) {
            const angle = Math.random() * Math.PI * 2;
            const r = 5 + Math.random() * 12;
            const height = -2 + Math.random() * 14;
            const cx = Math.cos(angle) * r;
            const cz = Math.sin(angle) * r;

            if (cx > -6 && cx < 6 && height > -2 && height < 10 && cz > 0) continue; 

            drawStem(0, -8, 0, cx, height, cz, colors.stemDark);
            drawSphere(cx, height, cz, 0.8, colors.whites[0]);
        }

        buildPuppy(0, 4, 6);
    }

    // --- Render the Voxels ---
    buildBouquet();

    const voxelArray = Array.from(voxelMap.values());
    const count = voxelArray.length;
    
    const geometry = new THREE.BoxGeometry(0.95, 0.95, 0.95);
    const material = config.useLambertMaterial
      ? new THREE.MeshLambertMaterial({ color: 0xffffff })
      : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.1 });
    
    const instancedMesh = new THREE.InstancedMesh(geometry, material, count);
    instancedMesh.castShadow = config.shadowsEnabled;
    instancedMesh.receiveShadow = config.shadowsEnabled;

    const dummy = new THREE.Object3D();
    
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;

    for (let i = 0; i < count; i++) {
        const v = voxelArray[i];
        dummy.position.set(v.x, v.y, v.z);
        dummy.updateMatrix();
        instancedMesh.setMatrixAt(i, dummy.matrix);
        instancedMesh.setColorAt(i, v.color);

        if(v.x < minX) minX = v.x; if(v.x > maxX) maxX = v.x;
        if(v.y < minY) minY = v.y; if(v.y > maxY) maxY = v.y;
        if(v.z < minZ) minZ = v.z; if(v.z > maxZ) maxZ = v.z;
    }

    instancedMesh.instanceColor!.needsUpdate = true;
    instancedMesh.instanceMatrix.needsUpdate = true;

    const bouquetGroup = new THREE.Group();
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    const centerZ = (minZ + maxZ) / 2;
    
    instancedMesh.position.set(-centerX, -centerY, -centerZ);
    bouquetGroup.add(instancedMesh);
    bouquetGroup.position.y = 2;
    scene.add(bouquetGroup);

    // Done planting
    setLoading(false);

    // --- Animation & Resize Handling ---
    const timer = new THREE.Timer();
    timer.connect(document);
    let animationFrameId: number;

    const animate = () => {
        animationFrameId = requestAnimationFrame(animate);
        timer.update();
        const delta = timer.getDelta();
        
        bouquetGroup.rotation.y += 0.3 * delta; 
        bouquetGroup.position.y = 2 + Math.sin(timer.getElapsed() * 1.5) * 0.5;

        controls.update();
        renderer.render(scene, camera);
    };

    const handleResize = () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    };

    window.addEventListener('resize', handleResize);
    animate();

    // --- Cleanup on Unmount ---
    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
      
      if (mountRef.current && renderer.domElement.parentNode === mountRef.current) {
        mountRef.current.removeChild(renderer.domElement);
      }
      
      timer.disconnect();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      controls.dispose();
    };
  }, []);

  return (
    <div className="relative w-screen h-screen bg-[#fff0f5] overflow-hidden flex justify-center items-center font-sans">
      {loading && (
        <div className="absolute text-[#ff99a8] font-bold text-xl pointer-events-none transition-opacity duration-500 z-10">
          Planting Voxel Flowers...
        </div>
      )}
      
      {/* Container for Three.js Canvas */}
      <div ref={mountRef} className="w-full h-full block" />
      
      <div className="absolute bottom-5 w-full text-center text-[#ff99a8] text-sm pointer-events-none opacity-80 z-10">
        Drag to rotate manually &bull; Scroll to zoom
      </div>
    </div>
  );
}