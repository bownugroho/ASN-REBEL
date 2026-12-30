import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ArrowRight,
  Building,
  Check,
  Home,
  Lock,
  MapPin,
  RotateCcw,
  ShieldAlert,
  Shirt,
  Smile,
  User,
  X,
} from 'lucide-react';
import {
  AGENCIES,
  AGENCY_MAP,
  AGENCY_UNIFORMS,
  type AgencyId,
  BODY_SIZES,
  type BodySize,
  type CharacterProfile,
  DISPLAY_NAME_MAX,
  FACE_SHAPES,
  type FaceShape,
  formatRupiah,
  type Gender,
  HAIR_COLORS,
  HAIR_STYLES,
  type HairStyle,
  HOUSING_OPTIONS,
  isMallOutfit,
  MALL_OUTFIT_IDS,
  type OriginType,
  resolveAppearance,
  SKIN_TONES,
  UNIFORM_MAP,
  type UniformStyle,
} from '../shared/types';
import { createLowPolyCharacterRig } from '../game/characterRig3d';
import { validateCharacterDraft } from '../lib/firebase';

const POPULAR_CITIES = ['Cirebon', 'Bandung', 'Jakarta', 'Majalengka', 'Subang', 'Kuningan'];

type CreatorTab = 'badan' | 'wajah' | 'pakaian';

export interface CharacterDraft {
  name: string;
  gender: Gender;
  agency: AgencyId;
  uniformStyle: UniformStyle;
  hijab: boolean;
  origin: OriginType;
  originCity: string;
  housingId: string;
  bodySize: BodySize;
  skinTone: string;
  faceShape: FaceShape;
  hairStyle: HairStyle;
  hairColor: string;
  shirtColor: string;
  pantsColor: string;
}

interface CharacterCreatorProps {
  mode: 'create' | 'edit';
  initialProfile?: CharacterProfile | null;
  saving: boolean;
  error: string | null;
  onSave: (draft: CharacterDraft) => Promise<void>;
  onCancel?: () => void;
}

export function CharacterCreator({
  mode,
  initialProfile,
  saving,
  error,
  onSave,
  onCancel,
}: CharacterCreatorProps) {
  const initialAgency: AgencyId = initialProfile?.agency || 'pemda';
  const initialAgencyUniform = AGENCY_UNIFORMS[initialAgency] || AGENCY_UNIFORMS.pemda;
  const initialStyle: UniformStyle =
    initialProfile?.uniformStyle && isMallOutfit(initialProfile.uniformStyle)
      ? initialProfile.uniformStyle
      : initialAgencyUniform.defaultUniformStyle;
  const initialStyleMeta = UNIFORM_MAP[initialStyle] || UNIFORM_MAP.khaki;

  const [activeTab, setActiveTab] = useState<CreatorTab>('badan');
  const [name, setName] = useState(initialProfile?.name || '');
  const [gender, setGender] = useState<Gender>(initialProfile?.gender || 'male');
  const [agency, setAgency] = useState<AgencyId>(initialAgency);
  const [uniformStyle, setUniformStyle] = useState<UniformStyle>(initialStyle);
  const [hijab, setHijab] = useState<boolean>(initialProfile?.hijab || false);
  const [bodySize, setBodySize] = useState<BodySize>(initialProfile?.bodySize || 'normal');
  const [skinTone, setSkinTone] = useState<string>(initialProfile?.skinTone || '#e6b89c');
  const [faceShape, setFaceShape] = useState<FaceShape>(initialProfile?.faceShape || 'oval');
  const [hairStyle, setHairStyle] = useState<HairStyle>(
    initialProfile?.hairStyle || (initialProfile?.gender === 'female' ? 'kuncir' : 'belah_tengah')
  );
  const [hairColor, setHairColor] = useState<string>(
    initialProfile?.hairColor || (initialProfile?.gender === 'female' ? '#3f2a1d' : '#1a1d24')
  );
  const [shirtColor, setShirtColor] = useState<string>(
    isMallOutfit(initialStyle) ? initialStyleMeta.shirt : initialAgencyUniform.shirt
  );
  const [pantsColor, setPantsColor] = useState<string>(
    isMallOutfit(initialStyle) ? initialStyleMeta.pants : initialAgencyUniform.pants
  );
  const [origin, setOrigin] = useState<OriginType>(initialProfile?.origin || 'indramayu');
  const [originCity, setOriginCity] = useState<string>(
    initialProfile?.origin === 'luar_kota' ? initialProfile.originCity : 'Cirebon'
  );
  const [housingId, setHousingId] = useState<string>(
    initialProfile?.housingId || 'kost_kipas'
  );
  const [refImgFailed, setRefImgFailed] = useState<Record<string, boolean>>({});
  const [localError, setLocalError] = useState<string | null>(null);

  const kostOptions = HOUSING_OPTIONS.filter((h) => h.kind === 'kost');
  const ownedOutfits = initialProfile?.ownedOutfits || [
    'khaki',
    'korpri',
    'putih_hitam',
    'batik',
  ];
  const selectedAgency = AGENCY_MAP[agency];
  const selectedUniformSpec = AGENCY_UNIFORMS[agency] || AGENCY_UNIFORMS.pemda;
  const wearingMallOutfit = isMallOutfit(uniformStyle);

  // Live 3D studio refs
  const mountRef = useRef<HTMLDivElement | null>(null);
  const yawRef = useRef(0.28);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);
  const characterContainerRef = useRef<THREE.Group | null>(null);
  const rigRef = useRef<ReturnType<typeof createLowPolyCharacterRig> | null>(null);
  const renderOnceRef = useRef<(() => void) | null>(null);
  const isSoftRef = useRef(false);

  const resolved = useMemo(
    () =>
      resolveAppearance({
        gender,
        agency,
        uniformStyle,
        hijab: gender === 'female' ? hijab : false,
        bodySize,
        skinTone,
        faceShape,
        hairStyle,
        hairColor,
        shirtColor,
        pantsColor,
      }),
    [
      gender,
      agency,
      uniformStyle,
      hijab,
      bodySize,
      skinTone,
      faceShape,
      hairStyle,
      hairColor,
      shirtColor,
      pantsColor,
    ]
  );

  // Initialize Three.js interactive 3D studio viewport (once)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      console.warn('3D preview unavailable on this device:', err);
      return;
    }
    const isSoftwareGl = (() => {
      try {
        const gl = renderer.getContext();
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();
    isSoftRef.current = isSoftwareGl;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#7dd3fc');
    scene.fog = new THREE.Fog('#bae6fd', 14, 34);

    const w = Math.max(240, container.clientWidth);
    const h = Math.max(280, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(34, w / h, 0.2, 60);
    camera.position.set(0, 1.85, 6.2);
    camera.lookAt(0, 1.2, 0);

    // Soft cinematic studio lighting showcasing PBR skin, hair sheen & woven fabric
    const hemi = new THREE.HemisphereLight('#f1f5f9', '#94a3b8', 1.25);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff8ef', 1.85);
    keyLight.position.set(4.5, 7.5, 6.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 25;
    keyLight.shadow.camera.left = -3;
    keyLight.shadow.camera.right = 3;
    keyLight.shadow.camera.top = 4;
    keyLight.shadow.camera.bottom = -1;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#cbd5e1', 0.9);
    rimLight.position.set(-5, 4.5, -4.5);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight('#e2e8f0', 0.55);
    fillLight.position.set(-4, 2.2, 5);
    scene.add(fillLight);

    // Studio floor grass disc + raised pedestal
    const grassFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(14, 14, 0.3, 24),
      new THREE.MeshToonMaterial({ color: '#66cc6e' })
    );
    grassFloor.position.y = -0.35;
    grassFloor.receiveShadow = !isSoftwareGl;
    scene.add(grassFloor);

    const pedBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.48, 1.65, 0.22, 16),
      new THREE.MeshToonMaterial({ color: '#f8fafc' })
    );
    pedBase.position.y = -0.11;
    pedBase.receiveShadow = !isSoftwareGl;
    scene.add(pedBase);

    const pedRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.06, 8, 24),
      new THREE.MeshBasicMaterial({ color: '#fbbf24' })
    );
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.y = 0.01;
    scene.add(pedRing);

    // Cute background low-poly clouds & trees for bright cartoon framing
    const cloudMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    [
      [-3.8, 3.6, -7.5, 1.0],
      [4.2, 4.1, -8.5, 1.15],
      [0.4, 4.5, -10.0, 0.9],
    ].forEach(([cx, cy, cz, s]) => {
      const cg = new THREE.Group();
      const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65, 0), cloudMat);
      const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 0), cloudMat);
      b2.position.set(-0.55, -0.1, 0);
      const b3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.52, 0), cloudMat);
      b3.position.set(0.55, -0.08, 0);
      cg.add(b1, b2, b3);
      cg.position.set(cx, cy, cz);
      cg.scale.setScalar(s);
      scene.add(cg);
    });

    const treeTrunkMat = new THREE.MeshToonMaterial({ color: '#8d5b3c' });
    const treeLeafMat = new THREE.MeshToonMaterial({ color: '#34b357' });
    [
      [-3.6, -4.6, 0.95],
      [3.8, -5.2, 1.1],
    ].forEach(([tx, tz, sc]) => {
      const tg = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.1, 6), treeTrunkMat);
      trunk.position.y = 0.55;
      const top = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 0), treeLeafMat);
      top.position.y = 1.65;
      tg.add(trunk, top);
      tg.position.set(tx, -0.2, tz);
      tg.scale.setScalar(sc);
      scene.add(tg);
    });

    const charPivot = new THREE.Group();
    scene.add(charPivot);
    characterContainerRef.current = charPivot;

    const resize = () => {
      const rw = Math.max(240, container.clientWidth);
      const rh = Math.max(280, container.clientHeight);
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    // Drag / swipe to rotate 3D character
    const onPointerDown = (e: PointerEvent) => {
      draggingRef.current = true;
      lastXRef.current = e.clientX;
      renderer.domElement.style.cursor = 'grabbing';
      renderer.domElement.setPointerCapture?.(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!draggingRef.current) return;
      const dx = e.clientX - lastXRef.current;
      lastXRef.current = e.clientX;
      yawRef.current += dx * 0.014;
      if (isSoftwareGl) renderOnce();
    };
    const onPointerUp = (e: PointerEvent) => {
      draggingRef.current = false;
      renderer.domElement.style.cursor = 'grab';
      try {
        renderer.domElement.releasePointerCapture?.(e.pointerId);
      } catch {
        // ignore if not captured
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    let raf = 0;
    let disposed = false;
    let elapsed = 0;
    let lastTs = performance.now();

    const renderOnce = () => {
      if (disposed) return;
      charPivot.rotation.y = yawRef.current;
      renderer.render(scene, camera);
    };
    renderOnceRef.current = renderOnce;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      elapsed += dt;

      // Subtle idle breathing & friendly sway on active character
      const rig = rigRef.current;
      if (rig) {
        const breathe = Math.sin(elapsed * 2.6) * 0.035;
        rig.leftArm.rotation.z = breathe;
        rig.rightArm.rotation.z = -breathe;
        rig.leftArm.rotation.x = Math.sin(elapsed * 1.3) * 0.06;
        rig.rightArm.rotation.x = -Math.sin(elapsed * 1.3) * 0.06;
        rig.head.rotation.y = Math.sin(elapsed * 1.1) * 0.1;
      }

      charPivot.rotation.y = yawRef.current;
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        raf = window.setTimeout(tick, 180);
      } else {
        raf = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      renderOnce();
      raf = window.setTimeout(tick, 180);
    } else {
      raf = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      clearTimeout(raf);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          const mat = m.material;
          if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
          else mat?.dispose();
        }
      });
      renderer.dispose();
    };
  }, []);

  // Rebuild 3D character mesh whenever any customization option changes
  useEffect(() => {
    const pivot = characterContainerRef.current;
    if (!pivot) return;
    if (rigRef.current) {
      pivot.remove(rigRef.current.group);
      rigRef.current.group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          const mat = m.material;
          if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
          else mat?.dispose();
        }
      });
      rigRef.current = null;
    }

    const nextRig = createLowPolyCharacterRig(resolved, {
      isSoftwareGl: isSoftRef.current,
      includeShadowDisc: true,
      faceFrontZ: true,
      isOfficialAsn: true,
      uniformNameText: name.trim() || selectedUniformSpec.nameTagDefault,
    });
    nextRig.group.scale.setScalar(1.06);
    pivot.add(nextRig.group);
    rigRef.current = nextRig;
    renderOnceRef.current?.();
  }, [resolved, name, selectedUniformSpec.nameTagDefault]);

  const handleSelectAgency = (nextAgency: AgencyId) => {
    setAgency(nextAgency);
    const spec = AGENCY_UNIFORMS[nextAgency] || AGENCY_UNIFORMS.pemda;
    if (!isMallOutfit(uniformStyle)) {
      setUniformStyle(spec.defaultUniformStyle);
      setShirtColor(spec.shirt);
      setPantsColor(spec.pants);
    }
  };

  const handleEquipOfficialUniform = () => {
    setUniformStyle(selectedUniformSpec.defaultUniformStyle);
    setShirtColor(selectedUniformSpec.shirt);
    setPantsColor(selectedUniformSpec.pants);
  };

  const handleSelectMallOutfit = (uId: UniformStyle) => {
    setUniformStyle(uId);
    const meta = UNIFORM_MAP[uId];
    if (meta) {
      setShirtColor(meta.shirt);
      setPantsColor(meta.pants);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const vErr = validateCharacterDraft(name);
    if (vErr) {
      setLocalError(vErr);
      setActiveTab('badan');
      return;
    }
    setLocalError(null);
    const finalMall = isMallOutfit(uniformStyle);
    const finalShirt = finalMall ? (UNIFORM_MAP[uniformStyle]?.shirt || shirtColor) : selectedUniformSpec.shirt;
    const finalPants = finalMall ? (UNIFORM_MAP[uniformStyle]?.pants || pantsColor) : selectedUniformSpec.pants;
    await onSave({
      name: name.trim(),
      gender,
      agency,
      uniformStyle: finalMall ? uniformStyle : selectedUniformSpec.defaultUniformStyle,
      hijab: gender === 'female' ? hijab : false,
      origin,
      originCity: origin === 'indramayu' ? 'Indramayu' : originCity.trim() || 'Bandung',
      housingId: origin === 'indramayu' ? 'rumah_indramayu' : housingId,
      bodySize,
      skinTone,
      faceShape,
      hairStyle,
      hairColor,
      shirtColor: finalShirt,
      pantsColor: finalPants,
    });
  };

  const displayError = localError || error;
  const activeSkinLabel =
    SKIN_TONES.find((s) => s.hex.toLowerCase() === skinTone.toLowerCase())?.label || 'Kustom';

  return (
    <div className="fixed inset-0 mobile-scroll bg-gradient-to-br from-sky-400 via-sky-200 to-emerald-100">
      <div className="relative z-10 min-h-dvh flex items-start lg:items-center justify-center p-2.5 sm:p-5 safe-top safe-bottom">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-6xl bg-white/95 border-2 border-white rounded-3xl overflow-hidden shadow-2xl flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-gradient-to-r from-sky-500 to-blue-600 text-white">
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-wide leading-tight">
                {mode === 'create' ? 'Buat Karakter ASN 3D' : 'Ubah Karakter 3D'}
              </h1>
              <p className="text-[11px] sm:text-xs text-sky-100">
                Sesuaikan badan, wajah, rambut, dan pakaian sebelum turun ke Kota Indramayu.
              </p>
            </div>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                aria-label="Tutup"
                className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Two-column body: LEFT = interactive 3D rotatable preview, RIGHT = tabbed customization */}
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* LEFT: 3D Preview Viewport */}
            <div className="lg:col-span-5 relative flex flex-col bg-sky-300 border-b lg:border-b-0 lg:border-r border-slate-200">
              <div className="relative w-full h-[300px] sm:h-[360px] lg:h-[520px]">
                <div ref={mountRef} className="w-full h-full" />

                {/* Floating rotate hint & reset button */}
                <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-full bg-slate-900/65 text-white text-[11px] font-semibold">
                  Geser kiri/kanan untuk putar 3D
                </div>
                <button
                  type="button"
                  onClick={() => {
                    yawRef.current = 0.28;
                    renderOnceRef.current?.();
                  }}
                  title="Reset Posisi Kamera"
                  className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/90 hover:bg-white text-slate-800 text-[11px] font-bold shadow-md transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>

                {/* Live character badge overlay */}
                <div className="pointer-events-none absolute bottom-3 inset-x-3 flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-white/90 border border-white shadow-lg">
                  <div className="min-w-0">
                    <div className="font-display text-base sm:text-lg font-extrabold text-slate-900 truncate leading-tight">
                      {name.trim() || 'Nama ASN'}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-600 flex items-center gap-1.5 truncate">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: selectedAgency.color }}
                      />
                      <span>{selectedAgency.shortName}</span>
                      <span>·</span>
                      <span>{gender === 'male' ? 'Laki-laki' : 'Perempuan'}</span>
                      <span>·</span>
                      <span>{BODY_SIZES.find((b) => b.id === bodySize)?.label}</span>
                    </div>
                  </div>
                  <div className="text-[10px] font-semibold text-slate-500 flex items-center gap-1 shrink-0 max-w-[140px] truncate">
                    <MapPin className="w-3 h-3 text-amber-500 shrink-0" />
                    <span className="truncate">{selectedAgency.district}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT: Tabbed Customization Panel */}
            <div className="lg:col-span-7 flex flex-col bg-slate-50">
              {/* 3 Main Tabs */}
              <div className="grid grid-cols-3 gap-1 p-2 bg-white border-b border-slate-200">
                {(
                  [
                    { id: 'badan', label: 'Badan', icon: User },
                    { id: 'wajah', label: 'Wajah / Rambut', icon: Smile },
                    { id: 'pakaian', label: 'Pakaian', icon: Shirt },
                  ] as Array<{ id: CreatorTab; label: string; icon: typeof User }>
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`inline-flex items-center justify-center gap-1.5 px-2 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                        active
                          ? 'bg-sky-500 text-white shadow-sm'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Tab Content */}
              <div className="p-4 sm:p-5 space-y-4 lg:h-[456px] lg:overflow-y-auto">
                {activeTab === 'badan' && (
                  <>
                    {/* Nama Karakter */}
                    <div className="space-y-1.5">
                      <label htmlFor="asn-name" className="block text-xs font-extrabold text-slate-700">
                        Nama Karakter
                      </label>
                      <input
                        id="asn-name"
                        type="text"
                        maxLength={DISPLAY_NAME_MAX}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Contoh: Budi Santoso"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-slate-200 focus:border-sky-500 focus:outline-none text-sm font-semibold text-slate-900 placeholder:text-slate-400"
                      />
                    </div>

                    {/* Gender */}
                    <div className="space-y-1.5">
                      <div className="text-xs font-extrabold text-slate-700">Gender</div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setGender('male')}
                          className={`py-2.5 px-3 rounded-xl text-sm font-bold border-2 transition-colors ${
                            gender === 'male'
                              ? 'bg-amber-400 text-slate-950 border-amber-500 shadow-sm'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          Laki-laki
                        </button>
                        <button
                          type="button"
                          onClick={() => setGender('female')}
                          className={`py-2.5 px-3 rounded-xl text-sm font-bold border-2 transition-colors ${
                            gender === 'female'
                              ? 'bg-amber-400 text-slate-950 border-amber-500 shadow-sm'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          Perempuan
                        </button>
                      </div>
                    </div>

                    {/* Ukuran Badan */}
                    <div className="space-y-1.5">
                      <div className="text-xs font-extrabold text-slate-700">Ukuran Badan</div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {BODY_SIZES.map((b) => {
                          const active = bodySize === b.id;
                          return (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => setBodySize(b.id)}
                              className={`p-2.5 rounded-xl border-2 text-center transition-all ${
                                active
                                  ? 'bg-sky-500 border-sky-600 text-white shadow-sm'
                                  : 'bg-white border-slate-200 text-slate-700 hover:border-sky-300'
                              }`}
                            >
                              <div className="text-xs font-extrabold">{b.label}</div>
                              <div
                                className={`text-[10px] mt-0.5 ${active ? 'text-sky-100' : 'text-slate-400'}`}
                              >
                                {b.desc}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 10 Warna Kulit */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-slate-700">
                          Warna Kulit (10 pilihan)
                        </span>
                        <span className="text-[11px] font-semibold text-sky-700">
                          {activeSkinLabel}
                        </span>
                      </div>
                      <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                        {SKIN_TONES.map((st) => {
                          const active = skinTone.toLowerCase() === st.hex.toLowerCase();
                          return (
                            <button
                              key={st.id}
                              type="button"
                              title={st.label}
                              aria-label={st.label}
                              onClick={() => setSkinTone(st.hex)}
                              style={{ backgroundColor: st.hex }}
                              className={`aspect-square rounded-full border-2 flex items-center justify-center transition-transform ${
                                active
                                  ? 'border-sky-600 scale-110 ring-2 ring-sky-300 shadow-md'
                                  : 'border-black/15 hover:scale-105'
                              }`}
                            >
                              {active && <Check className="w-3.5 h-3.5 text-white drop-shadow" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Instansi ASN */}
                    <div className="space-y-1.5 pt-2 border-t border-slate-200">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-extrabold text-slate-700">
                          Instansi Indramayu
                        </span>
                        <span className="text-[10px] font-semibold text-slate-500">
                          Titik awal &amp; misi khusus
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {AGENCIES.map((ag) => {
                          const active = agency === ag.id;
                          const spec = AGENCY_UNIFORMS[ag.id];
                          return (
                            <button
                              key={ag.id}
                              type="button"
                              onClick={() => handleSelectAgency(ag.id)}
                              className={`text-left px-3 py-2 rounded-xl border-2 transition-all ${
                                active
                                  ? 'bg-sky-50 border-sky-500 shadow-sm'
                                  : 'bg-white border-slate-200 hover:border-slate-300'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-900 truncate">
                                  {ag.name}
                                </span>
                                <div className="flex items-center gap-0.5 shrink-0">
                                  <span
                                    className="w-2.5 h-2.5 rounded-sm border border-black/20"
                                    style={{ backgroundColor: spec.shirt }}
                                  />
                                  <span
                                    className="w-2.5 h-2.5 rounded-sm border border-black/20"
                                    style={{ backgroundColor: spec.pants }}
                                  />
                                </div>
                              </div>
                              <div className="text-[10px] text-slate-500 truncate mt-0.5">
                                {spec.label}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Asal Daerah & Tempat Tinggal */}
                    <div className="space-y-2 pt-2 border-t border-slate-200">
                      <div className="text-xs font-extrabold text-slate-700">
                        Asal Daerah &amp; Tempat Tinggal
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setOrigin('indramayu')}
                          className={`p-2.5 rounded-xl border-2 text-left transition-colors ${
                            origin === 'indramayu'
                              ? 'bg-sky-50 border-sky-500'
                              : 'bg-white border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                            <Home className="w-3.5 h-3.5 text-sky-600" />
                            <span>Asli Indramayu</span>
                          </div>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            Rumah Pribadi (Gratis)
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setOrigin('luar_kota')}
                          className={`p-2.5 rounded-xl border-2 text-left transition-colors ${
                            origin === 'luar_kota'
                              ? 'bg-amber-50 border-amber-500'
                              : 'bg-white border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                            <Building className="w-3.5 h-3.5 text-amber-600" />
                            <span>Luar Kota</span>
                          </div>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            Pilih Tempat Kost
                          </div>
                        </button>
                      </div>

                      {origin === 'luar_kota' && (
                        <div className="space-y-2 p-3 rounded-xl bg-white border border-slate-200">
                          <div className="flex flex-wrap gap-1.5">
                            {POPULAR_CITIES.map((city) => (
                              <button
                                key={city}
                                type="button"
                                onClick={() => setOriginCity(city)}
                                className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${
                                  originCity === city
                                    ? 'bg-amber-400 text-slate-950 border-amber-500'
                                    : 'bg-slate-100 text-slate-600 border-slate-200'
                                }`}
                              >
                                {city}
                              </button>
                            ))}
                          </div>
                          <input
                            type="text"
                            maxLength={32}
                            value={originCity}
                            onChange={(e) => setOriginCity(e.target.value)}
                            placeholder="Kota asal..."
                            className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:border-sky-500 focus:outline-none"
                          />
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                            {kostOptions.map((k) => {
                              const active = housingId === k.id;
                              return (
                                <button
                                  key={k.id}
                                  type="button"
                                  onClick={() => setHousingId(k.id)}
                                  className={`p-2 rounded-lg border-2 text-left ${
                                    active
                                      ? 'bg-amber-50 border-amber-500'
                                      : 'bg-slate-50 border-slate-200'
                                  }`}
                                >
                                  <div className="text-[11px] font-bold text-slate-900 truncate">
                                    {k.name}
                                  </div>
                                  <div className="text-[10px] font-mono font-bold text-amber-700">
                                    {formatRupiah(k.monthlyRent)}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}

                {activeTab === 'wajah' && (
                  <>
                    {/* Bentuk Wajah */}
                    <div className="space-y-2">
                      <div className="text-xs font-extrabold text-slate-700">Bentuk Wajah</div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {FACE_SHAPES.map((fs) => {
                          const active = faceShape === fs.id;
                          return (
                            <button
                              key={fs.id}
                              type="button"
                              onClick={() => setFaceShape(fs.id)}
                              className={`p-3 rounded-xl border-2 text-xs font-bold transition-all ${
                                active
                                  ? 'bg-sky-500 border-sky-600 text-white shadow-sm'
                                  : 'bg-white border-slate-200 text-slate-700 hover:border-sky-300'
                              }`}
                            >
                              {fs.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Hijab Toggle (Female) */}
                    {gender === 'female' && (
                      <div className="space-y-1">
                        <button
                          type="button"
                          onClick={() => setHijab((v) => !v)}
                          className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border-2 text-sm font-bold transition-colors ${
                            hijab
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                              : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <span>Gunakan Hijab Dinas</span>
                          <span
                            className={`w-6 h-6 rounded-lg flex items-center justify-center border-2 ${
                              hijab
                                ? 'bg-emerald-500 border-emerald-600 text-white'
                                : 'border-slate-300 text-transparent'
                            }`}
                          >
                            <Check className="w-4 h-4" />
                          </span>
                        </button>
                        {selectedUniformSpec.hatStyle !== 'none' && (
                          <div className="text-[11px] text-slate-500 px-1">
                            {hijab
                              ? `${selectedUniformSpec.hatLabel} disembunyikan otomatis saat berhijab.`
                              : `Memakai hijab akan menyembunyikan ${selectedUniformSpec.hatLabel?.toLowerCase()}.`}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Gaya Rambut */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-700">
                          Gaya Rambut ({HAIR_STYLES.length} pilihan)
                        </span>
                        {gender === 'female' && hijab && (
                          <span className="text-[10px] font-semibold text-emerald-700">
                            Tertutup hijab
                          </span>
                        )}
                      </div>
                      <div
                        className={`grid grid-cols-2 sm:grid-cols-4 gap-2 ${
                          gender === 'female' && hijab ? 'opacity-50' : ''
                        }`}
                      >
                        {HAIR_STYLES.map((hs) => {
                          const active = hairStyle === hs.id;
                          return (
                            <button
                              key={hs.id}
                              type="button"
                              onClick={() => {
                                setHairStyle(hs.id);
                                if (gender === 'female' && hijab) setHijab(false);
                              }}
                              className={`py-2.5 px-2 rounded-xl border-2 text-xs font-bold transition-all ${
                                active
                                  ? 'bg-amber-400 border-amber-500 text-slate-950 shadow-sm'
                                  : 'bg-white border-slate-200 text-slate-700 hover:border-amber-300'
                              }`}
                            >
                              {hs.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Referensi Model Karakter 3D (Male & Female Turnaround) */}
                    <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/90 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                        <span>Referensi Model 3D Karakter</span>
                        <span className="text-[10px] font-semibold text-slate-500">
                          {gender === 'female' ? 'Ponytail & Denim' : 'Belah Tengah & Cargo'}
                        </span>
                      </div>
                      <img
                        src="/assets/aistudio/3D_Character_Turnaround_Showcase__1__7db98191.png"
                        alt="Referensi Karakter 3D Pria dan Wanita"
                        className="w-full h-32 object-cover rounded-lg border border-slate-200 bg-slate-800"
                        loading="lazy"
                      />
                    </div>

                    {/* Warna Rambut */}
                    <div className="space-y-2">
                      <div className="text-xs font-extrabold text-slate-700">Warna Rambut</div>
                      <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                        {HAIR_COLORS.map((hc) => {
                          const active = hairColor.toLowerCase() === hc.hex.toLowerCase();
                          return (
                            <button
                              key={hc.hex}
                              type="button"
                              title={hc.label}
                              aria-label={hc.label}
                              onClick={() => setHairColor(hc.hex)}
                              style={{ backgroundColor: hc.hex }}
                              className={`aspect-square rounded-xl border-2 flex items-center justify-center transition-transform ${
                                active
                                  ? 'border-sky-500 scale-110 ring-2 ring-sky-200 shadow-md'
                                  : 'border-black/15 hover:scale-105'
                              }`}
                            >
                              {active && <Check className="w-4 h-4 text-white drop-shadow" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}

                {activeTab === 'pakaian' && (
                  <>
                    {/* Kartu Referensi Seragam Resmi Instansi (Terkunci) */}
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-xs font-extrabold text-slate-700">
                          Seragam Resmi {selectedAgency.shortName}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                          <Lock className="w-3 h-3" />
                          Terkunci sesuai instansi
                        </span>
                      </div>

                      <div
                        className={`p-3 rounded-2xl border-2 bg-white flex flex-col sm:flex-row gap-3.5 items-stretch transition-colors ${
                          !wearingMallOutfit ? 'border-sky-500 shadow-sm' : 'border-slate-200'
                        }`}
                      >
                        {/* Thumbnail / Reference Uniform Card */}
                        <div className="w-full sm:w-32 h-40 sm:h-40 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                          {selectedUniformSpec.referenceImage && !refImgFailed[selectedUniformSpec.agency] ? (
                            <img
                              src={selectedUniformSpec.referenceImage}
                              alt={`Referensi ${selectedUniformSpec.label}`}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setRefImgFailed((prev) => ({
                                  ...prev,
                                  [selectedUniformSpec.agency]: true,
                                }))
                              }
                              className="w-full h-full object-contain p-1"
                            />
                          ) : (
                            <div className="flex flex-col items-center justify-center text-center p-2 gap-1.5">
                              {/* Crisp inline uniform graphic fallback (especially for Kemenag white-black) */}
                              <svg viewBox="0 0 64 72" className="w-14 h-16" aria-hidden="true">
                                <path
                                  d="M18 10 L26 6 L32 14 L38 6 L46 10 L58 20 L52 30 L46 25 L46 42 L18 42 L18 25 L12 30 L6 20 Z"
                                  fill={selectedUniformSpec.shirt}
                                  stroke="#334155"
                                  strokeWidth="2"
                                />
                                <rect x="18" y="42" width="28" height="4" fill={selectedUniformSpec.belt} />
                                <rect x="28" y="41.5" width="8" height="5" fill={selectedUniformSpec.buckle} />
                                <path
                                  d="M18 46 L46 46 L44 68 L34 68 L32 54 L30 68 L20 68 Z"
                                  fill={selectedUniformSpec.pants}
                                  stroke="#334155"
                                  strokeWidth="2"
                                />
                              </svg>
                              <span className="text-[10px] font-bold text-slate-600 leading-tight">
                                {selectedAgency.shortName} Resmi
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Uniform details & swatches */}
                        <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                          <div className="space-y-1">
                            <div className="font-display text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                              {selectedUniformSpec.label}
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              {selectedUniformSpec.summary}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] font-semibold text-slate-700">
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className="w-3.5 h-3.5 rounded-sm border border-black/25"
                                style={{ backgroundColor: selectedUniformSpec.shirt }}
                              />
                              Atasan
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className="w-3.5 h-3.5 rounded-sm border border-black/25"
                                style={{ backgroundColor: selectedUniformSpec.pants }}
                              />
                              Celana
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className="w-3.5 h-3.5 rounded-sm border border-black/25"
                                style={{ backgroundColor: selectedUniformSpec.belt }}
                              />
                              Sabuk
                            </span>
                          </div>

                          <div className="text-[11px] text-slate-500">
                            Penutup kepala:{' '}
                            <strong className="text-slate-700">
                              {selectedUniformSpec.hatStyle === 'none'
                                ? 'Tanpa topi'
                                : gender === 'female' && hijab
                                  ? `${selectedUniformSpec.hatLabel} (tersembunyi karena hijab)`
                                  : selectedUniformSpec.hatLabel}
                            </strong>
                          </div>

                          <div className="flex items-center gap-2 pt-0.5">
                            {wearingMallOutfit ? (
                              <button
                                type="button"
                                onClick={handleEquipOfficialUniform}
                                className="px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold transition-colors whitespace-nowrap"
                              >
                                Kembali ke Seragam Resmi
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                                <Check className="w-4 h-4" />
                                Sedang dipakai
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Pakaian Khusus Mall Indramayu */}
                    <div className="space-y-2 pt-3 border-t border-slate-200">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="text-xs font-extrabold text-slate-700">
                          Outfit Mall Indramayu
                        </span>
                        <span className="text-[11px] font-medium text-slate-500">
                          Satu-satunya pakaian yang bisa mengganti seragam dinas
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {MALL_OUTFIT_IDS.map((mId) => {
                          const u = UNIFORM_MAP[mId];
                          const unlocked = ownedOutfits.includes(u.id);
                          const active = uniformStyle === u.id;
                          return (
                            <button
                              key={u.id}
                              type="button"
                              disabled={!unlocked}
                              onClick={() => unlocked && handleSelectMallOutfit(u.id)}
                              className={`p-2.5 rounded-xl border-2 text-left transition-all ${
                                !unlocked
                                  ? 'bg-slate-100 border-slate-200 opacity-65 cursor-not-allowed'
                                  : active
                                    ? 'bg-sky-50 border-sky-500 shadow-sm'
                                    : 'bg-white border-slate-200 hover:border-sky-300'
                              }`}
                            >
                              <div className="flex items-center justify-between mb-1.5">
                                <div className="flex items-center gap-1">
                                  <span
                                    className="w-3.5 h-3.5 rounded-sm border border-black/20"
                                    style={{ backgroundColor: u.shirt }}
                                  />
                                  <span
                                    className="w-3.5 h-3.5 rounded-sm border border-black/20"
                                    style={{ backgroundColor: u.pants }}
                                  />
                                </div>
                                {!unlocked ? (
                                  <Lock className="w-3 h-3 text-slate-400" />
                                ) : active ? (
                                  <Check className="w-3.5 h-3.5 text-sky-600" />
                                ) : null}
                              </div>
                              <div className="text-[11px] font-bold text-slate-800 truncate">
                                {u.label}
                              </div>
                              {!unlocked && u.price && (
                                <div className="text-[10px] font-mono tabular-nums font-bold text-amber-700 mt-0.5">
                                  {formatRupiah(u.price)}
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Ringkasan Galeri 7 Seragam Instansi */}
                    <div className="space-y-1.5 pt-3 border-t border-slate-200">
                      <div className="text-xs font-extrabold text-slate-700">
                        Galeri Referensi Instansi (klik untuk ganti)
                      </div>
                      <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                        {AGENCIES.map((ag) => {
                          const spec = AGENCY_UNIFORMS[ag.id];
                          const active = agency === ag.id;
                          return (
                            <button
                              key={ag.id}
                              type="button"
                              onClick={() => handleSelectAgency(ag.id)}
                              title={spec.label}
                              className={`p-1.5 rounded-xl border-2 flex flex-col items-center gap-1 transition-all ${
                                active
                                  ? 'bg-sky-50 border-sky-500 shadow-sm'
                                  : 'bg-white border-slate-200 hover:border-slate-300'
                              }`}
                            >
                              <div className="w-full h-11 rounded-md bg-slate-50 flex items-center justify-center overflow-hidden">
                                {spec.referenceImage && !refImgFailed[ag.id] ? (
                                  <img
                                    src={spec.referenceImage}
                                    alt={ag.shortName}
                                    referrerPolicy="no-referrer"
                                    onError={() =>
                                      setRefImgFailed((prev) => ({ ...prev, [ag.id]: true }))
                                    }
                                    className="w-full h-full object-contain"
                                  />
                                ) : (
                                  <div className="flex flex-col items-center justify-center gap-0.5">
                                    <span
                                      className="w-5 h-3 rounded-t-sm border border-black/25"
                                      style={{ backgroundColor: spec.shirt }}
                                    />
                                    <span
                                      className="w-4 h-3.5 rounded-b-sm border border-black/25"
                                      style={{ backgroundColor: spec.pants }}
                                    />
                                  </div>
                                )}
                              </div>
                              <span className="text-[9px] font-bold text-slate-700 truncate w-full text-center">
                                {ag.shortName}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Sticky footer */}
          <div className="sticky bottom-0 z-20 px-4 sm:px-6 py-3 bg-white border-t border-slate-200 space-y-2 safe-bottom">
            {displayError && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-red-50 border border-red-300 text-red-700 text-xs font-semibold">
                <ShieldAlert className="w-4 h-4 shrink-0 text-red-500" />
                <span>{displayError}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-xs text-slate-500 hidden sm:block truncate">
                {selectedAgency.description}
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-amber-300/60 text-slate-950 font-extrabold text-sm shadow-md transition-colors whitespace-nowrap shrink-0 sm:ml-auto"
              >
                {saving
                  ? 'Menyimpan...'
                  : mode === 'create'
                    ? 'Simpan & Masuk Kota'
                    : 'Simpan Perubahan'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
