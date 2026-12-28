# Skybreak

## Play

**[Play Skybreak in your browser](https://shokace.github.io/sweat-demos/skybreak/)** with a keyboard or touchscreen. No installation required.

The [browser player](https://github.com/shokace/sweat-demos/tree/gh-pages/player) reads the same executable available below. It interprets the game’s flight and control logic and accelerates drawing in JavaScript.

## Linux

[Download Skybreak for Linux x86-64](https://raw.githubusercontent.com/shokace/sweat-demos/main/skybreak/Skybreak) or use the executable in this folder. Open a terminal in the game’s folder and run these commands.

```sh
chmod +x Skybreak
./Skybreak
```

The game needs an X11 or XWayland display, `libX11.so.6` and glibc 2.34 or compatible. The executable includes all artwork and runs without the Sweat editor or the [optional map](Skybreak.swt).

## Controls

| Key | Action |
| --- | --- |
| WASD or arrow keys | Steer |
| Space | Launch, roll during flight or retry after a crash |
| Enter | Pause or resume |
| Esc | Quit |

On a touchscreen, tap **Launch**, drag to steer and tap **Roll** to dodge. Turn your phone sideways for a wider view.

Red corners mark where a rocket will hit. Fly out of the box or roll through the impact when the blue bar is full.

## Edit with Sweat

Keep `Skybreak` and `Skybreak.swt` together. With [Sweat](https://sweat-lang.org/) installed, run `sweat verify Skybreak.swt` to check the pair or `sweat context Skybreak.swt missiles --depth 1` to explore the rocket logic.

The game uses the [Sweat 0.9.1](https://github.com/shokace/sweat/tree/22578519375cbc73a0fc871d0a62c44a12c1b7d1) Linux canvas host ([license](../notices/Sweat-LICENSE.txt), [notice](../notices/Sweat-NOTICE.txt)). The sunset artwork was created with OpenAI ImageGen.
