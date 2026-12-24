# Graphics

## From Blender to the screen

1. Python scripts in `tools/assets/blender` build every shape from numbers. Published sizes (length, width, wheelbase, bore, stroke, wheel sizes) are used exactly. Everything else is an original, simplified shape.
2. `tools/assets/src/build.mjs` checks scale, direction, names and triangle count, compresses the result and gives each file a name with a hash of its content.
3. `packages/content/src/generated/manifest.json` lists every object with its box and package. The website reads this list before it has loaded any 3D file.

## Few draw calls

A car of 270 objects would normally need hundreds of draw calls. Here, all objects of a package are merged into at most four meshes, one per kind of surface: technical, paint, carbon, glass. Every vertex stores the number of its object.

Position, rotation, fading, tint and glow of each object live in one small texture (`StyleTable` in `materials.ts`). The vertex shader looks up its row. Moving 300 parts means writing one texture.

## Fading without sorting

Solid objects fade with a fixed noise pattern: a pixel is either drawn or not. Nothing needs sorting, and depth stays correct. X-ray objects are drawn in two steps, first depth only and then a rim of light, so that inner surfaces do not add up to fog.

## Cutting

Pixels on the wrong side of the plane are thrown away. Where the camera then sees the inside of a wall, the shader draws a flat hatch. This makes a hollow shell look like a solid cut without building new geometry. Pistons, rods, valves and the crankshaft stay whole, so that you can watch them.

## Finding what you point at

The scene is drawn again into a tiny image around the pointer, with object numbers in place of colours. A finger gets 29 x 29 pixels, so small parts are easy to hit. If several parts are close, a short list appears.

## Quality levels

| Level | Sharpness limit | Reflection | Contact shading | Glow |
|---|---|---|---|---|
| Low | 1x | off | off | off |
| Medium | 1.25x | 35% size | off | off |
| High | 1.75x | 50% size | yes | yes |
| Ultra | 2x | full size | yes | yes |
| Still | pictures only, no 3D | | | |

"Automatic" starts at Medium, times nine complete frames with nothing else in between, and chooses. three.js draws its passes once per screen refresh, so the timer waits for a new refresh each time. If frames get slow later, the sharpness goes down first.

## No waiting for shaders

A browser builds a shader when it is used for the first time, and that can stop the page for a moment. One triangle per material is therefore drawn while the still picture is showing (`buildPrimer` in `model.ts`). Cutting has materials of its own, because changing one builds it again.

## Staying quiet

Nothing is drawn while nothing moves. A hidden tab draws nothing. When the graphics driver resets, the page says so and offers to start again.
