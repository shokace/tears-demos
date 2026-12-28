# Skybreak

## Play

**[Play Skybreak in your browser](https://shokace.github.io/tears-demos/skybreak/)** with a keyboard or touchscreen. No installation required.

The [browser player](https://github.com/shokace/tears-demos/tree/gh-pages/player) reads the same executable available below. It interprets the game’s flight and control logic and accelerates drawing in JavaScript.

## Linux

[Download Skybreak for Linux x86-64](https://raw.githubusercontent.com/shokace/tears-demos/main/skybreak/Skybreak) or use the executable in this folder. Open a terminal in the game’s folder and run these commands.

```sh
chmod +x Skybreak
./Skybreak
```

The game needs an X11 or XWayland display, `libX11.so.6` and glibc 2.34 or compatible. The executable includes all artwork and runs without the Tears editor or the [optional map](Skybreak.trs).

## Controls

| Key | Action |
| --- | --- |
| WASD or arrow keys | Steer |
| Space | Launch, roll during flight or retry after a crash |
| Enter | Pause or resume |
| Esc | Quit |

On a touchscreen, tap **Launch**, drag to steer and tap **Roll** to dodge. Turn your phone sideways for a wider view.

Red corners mark where a rocket will hit. Fly out of the box or roll through the impact when the blue bar is full.

## Edit with Tears

Keep `Skybreak` and `Skybreak.trs` together. With the [Tears](https://tears-lang.org/) developer kit (0.9.3 or later) installed, run `tears verify Skybreak.trs` to check the pair or `tears context Skybreak.trs missiles --depth 1` to explore the rocket logic.

If you have an older two-file editor, rename just the map to `Skybreak.swt` and use that name in the commands above. Keep one map beside the executable. The game and map contents are unchanged.

The game uses the [Tears 0.9.2](https://github.com/shokace/tears/tree/v0.9.2) Linux canvas host ([license](../notices/Tears-LICENSE.txt), [notice](../notices/Tears-NOTICE.txt)). The sunset artwork was created with OpenAI ImageGen.
