# Credits

3D models in `models/` come from **Polyfork** (https://polyfork.dev), licensed under
**Creative Commons Attribution 4.0 (CC BY 4.0)**: https://creativecommons.org/licenses/by/4.0/
Models are used with colour/material changes (weathering shader, tinting, black-and-white recolour of the dog).

| File | Model |
|---|---|
| dog-base.glb | Dog |
| cat-option-b-base.glb | Cat |
| pigeon-base.glb | Pigeon |
| rat-base.glb | Rat |
| construction-dumpster-2de7ae.glb | Construction Dumpster |
| wooden-crate-b9c96a.glb, timber-crate-ba0739.glb | Crates |
| fire-hydrant-b68b17.glb | Fire Hydrant |
| hot-dog-cart-115192.glb | Hot Dog Cart |
| city-taxi-eefa91.glb, delivery-van-84f155.glb, boxy-delivery-van-a3ceae.glb | Vehicles |
| roll-out-wheelie-bin-3b540e.glb, street-bin-770173.glb | Bins |
| newspaper-box-3f2c0e.glb, park-bench-3059dc.glb | Street furniture |

`js/vendor/GLTFLoader.js` and `js/vendor/SkeletonUtils.js` are from three.js r128 (MIT).

## Hero dog
`models/dog-collie-pup.glb` is original work made for this project: a procedurally modelled border-collie puppy,
skinned to the skeleton and Idle/Walk/Run clips of the Polyfork "dog-base" rig (CC BY 4.0, see above).
The generator is `tools/gen_dog.py` (Python + numpy). Run: `python tools/gen_dog.py tools/dog-base-rig.glb models/dog-collie-pup.glb`
where `tools/dog-base-rig.glb` is the original Polyfork dog-base.glb (kept for this purpose).
