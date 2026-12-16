# Rain on Anything

A small playable watershed by Nate Koechley and his intelligent collaborators, including OpenAI Codex.

## Hosting

Copy the contents of `site/` to any static host. All paths are relative. Serve .mjs as JavaScript and .wasm as application/wasm. Camera capture and device orientation require browser support and a secure context. No API keys, package installation or build step required. For local use from the project root, run `python3 -m http.server 3000 --directory site` and open http://localhost:3000/.

The single-file edition, Rain-on-Anything.html, can be saved and opened directly in a modern browser. It includes the entire depth model. Use the smaller, progressively loaded site directory for web deployment.

## Play

Drag to rain. A tap makes a short downpour. Build a dam at a narrow part of the river, watch a reservoir fill, then dig a notch. Drain water locally or clear it all in settings. The round tilt control steers gravity and recenters on tap. Pinch or use the wheel to zoom and pan with two fingers or Shift-drag. Pick a different surface in the lower left or bring in a photo. Turn on contours to see the relative elevation the model estimated. The camera icon in the top bar exports the view without the controls.

Focus the landscape to use arrows and Space. 1 through 4 switch tools, Z undoes the last stroke, D reads a water summary, P toggles pause, plus and minus zoom, and 0 resets the view. Focus the tilt dial and use arrows to adjust it or Enter to center it. Reduced motion uses the device preference. Sound starts off.

## Inside the toy

- **Terrain.** The alpine relief combines warped ridged noise, branching cuts, particle erosion and forest stamps. The other examples use creases and waves. Each surface has independent albedo and height data. The river starts from a simulated water field, then responds to every edit.
- **Water.** The CPU updates a grid of water columns and signed face discharges. Pressure differences and friction drive flow. A donor limit prevents negative water. Evaporation and open boundaries remove water. The slider changes vertical exaggeration and the level adds a directional force. This is an exploratory simulation, unsuitable for predicting real floods.
- **Rendering.** WebGL 2 shades the water using its thickness, velocity, edge gradient and procedural ripples. Canvas adds moving current tracers and droplets. The renderer reduces resolution when frames take too long and includes a simpler 2D fallback. A fixed timestep decouples flow from rendering. Hidden tabs pause.
- **Photo mapping.** Only a visitor-selected image or camera still triggers model loading. A worker uses a small quantized depth network, with inputs rounded to multiples of 14. Near objects rise. Rescaled depth is smoothed before entering the simulation. Unfamiliar objects, flat scenes, transparent surfaces and reflections can produce odd results. If inference fails, a labeled brightness-based relief keeps the image playable.
- **Privacy.** Image data, camera frames and orientation signals stay on device. The site has no analytics or upload endpoint. It uses no local storage. The browser may cache static assets. The camera stops after a still, on cancellation or when hidden. Images are only written to a file by the export control.

## Reproducing and checking the build

The following developer commands run from the project root. The prebuilt site includes all assets.

- `node tools/flow.mjs` exercises conservation, gravity, damming, breaching, clearing and stability.
- `python3 tools/pack.py` writes the offline HTML one directory above the project.
- To regenerate the procedural surfaces, use Python with NumPy, SciPy and Pillow. Run `g++ -O3 -ffast-math -shared -fPIC tools/erode.cpp -o /tmp/erosion.so`, then `python3 tools/landscape.py`, `python3 tools/materials.py` and `python3 tools/headwater.py`. The last command also requires Node.
- Browser checks use Python Playwright and /usr/bin/chromium. Serve the project at http://localhost:3000/rain/ for these scripts. Run `python3 tools/test.py` for controls, photo processing, export, mobile and the 2D fallback. `tools/performance.py` uses network emulation and a synthetic camera. `tools/offline.py` loads the packed document with networking disabled. Browser captures go to /tmp. Physical phone performance, motion sensors and iOS file handling need real-device testing.

## Third-party components

- [Depth Anything V2 Small, ONNX Community export](https://huggingface.co/onnx-community/depth-anything-v2-small) under Apache 2.0, based on Depth Anything V2 by Lihe Yang et al. Bundled as four consecutive ai/depth.part files from onnx/model_quantized.onnx. Their concatenated SHA-256 is fcf51f1b230362b28690bb9d1809bf0431f29cad20534e3f589bd7285547f20d.
- [ONNX Runtime Web 1.22.0](https://github.com/microsoft/onnxruntime) under MIT. License files and third-party notices in site/ai/.
- DM Sans and Source Serif 4 from Fontsource. Open Font Licenses in site/assets/.
