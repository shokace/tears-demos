# Skybreak

Fly a twin-engine interceptor through a sunset city. Slip between towers, climb over rooftops and dodge rockets as the city speeds past. Your score is the distance you survive.

![Skybreak gameplay showing the jet, an approaching rocket and the red lock sight](skybreak.png)

## Play

Run `./Skybreak` from this directory on Linux x86-64. The 1600 × 900 window needs an X11 or XWayland display, `libX11.so.6` and glibc 2.34 or compatible. The executable contains the game and its artwork. It runs on its own without the map, the Sweat editor, Python or a network connection.

| Key | Action |
| --- | --- |
| Space | Launch or retry |
| WASD or arrow keys | Steer left, right, up and down |
| Space during flight | Barrel roll through danger when the blue bar is full |
| Enter | Pause or resume |
| Esc | Quit |

**Watch the red corners.** A rocket locks onto the place you were when they appeared. Move out of the box or time a roll to dodge it. A roll lasts 0.6 seconds and recharges in 2.8 seconds at 60 frames per second. You have three hull points. The best distance lasts until you close the window.

## The Sweat pair

[Skybreak](Skybreak) is the native executable. [Skybreak.swt](Skybreak.swt) describes the game for inspection and editing with [Sweat](https://sweat-lang.org/). The map covers the full application region, including the input logic, 3D meshes, projection, collision tests, software rasterizer and embedded artwork. Its three recorded checks pin the opening animation at frames 1, 96 and 210.

With Sweat installed, try `sweat verify Skybreak.swt` and `sweat context Skybreak.swt missiles --depth 1`. Other starting points include `controls`, `airframe`, `data.course` and `renderer`.

The game logic and renderer were authored directly as native bytes through Sweat 0.9.1. The original jet and missile meshes use indexed faces. OpenAI ImageGen provided the sunset artwork. The wordmark and instrument lettering are embedded as pixels.

The executable includes the Linux canvas host from [Sweat 0.9.1](https://github.com/shokace/sweat/tree/22578519375cbc73a0fc871d0a62c44a12c1b7d1). See the host [license](notices/Sweat-LICENSE.txt) and [notice](notices/Sweat-NOTICE.txt).
